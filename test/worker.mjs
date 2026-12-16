import { test, after } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { deflateSync, crc32 } from 'node:zlib'
import worker from '../dist/server/index.js'
const sqlite = new DatabaseSync(':memory:')
sqlite.exec(readFileSync('drizzle/0000_onbeat.sql', 'utf8'))
after(() => sqlite.close())
const objects = new Map()
const env = {
  DB: {
    prepare(sql) {
      const stmt = sqlite.prepare(sql)
      let args = []
      return {
        bind(...values) {
          args = values
          return this
        },
        async run() {
          return { meta: stmt.run(...args) }
        },
        async all() {
          return { results: stmt.all(...args) }
        },
        async first() {
          return stmt.get(...args)
        },
      }
    },
  },
  BUCKET: {
    async put(k, v) {
      objects.set(k, v)
    },
    async head(k) {
      return objects.has(k)
    },
    async get(k) {
      return objects.has(k) ? { body: objects.get(k) } : null
    },
  },
  ONBEAT_ADMIN_PASSWORD: randomUUID(),
}
const host = 'https://onbeat.example'
function api(path, method = 'GET', data, identity = 'tester') {
  const headers = {
    origin: host,
    'content-type': Buffer.isBuffer(data) ? 'image/png' : 'application/json',
  }
  if (identity) headers['oai-authenticated-user-id'] = identity
  return worker.fetch(
    new Request(host + path, {
      headers,
      method,
      body: Buffer.isBuffer(data) ? data : JSON.stringify(data),
    }),
    env
  )
}
async function get(path) {
  const r = await api(path)
  assert.equal(r.status, 200)
  return r.json()
}
const submit = {
  token: randomUUID(),
  name: '테스트',
  address: '테스트 주소 001',
  phone: '010-0000-0000',
  items: [
    { id: 1, option: '구름 버전', qty: 2, price: 1 },
    { id: 3, qty: 1 },
  ],
}
const order = () => api('/api/orders', 'POST', submit)
test('site pages, scripts and all seeded media can load', async () => {
  const c = await get('/api/catalog')
  assert.equal(c.products.length, 8)
  assert.equal(c.categories.length, 4)
  for (const p of [
    '/',
    '/checkout',
    '/product/3',
    '/catalog',
    '/cart',
    '/received',
    '/wishlist',
    '/login',
    '/vendor/react.js',
    '/js/shop.js',
    '/vendor/pretendard.woff2',
    ...c.products.flatMap((x) => x.images),
  ]) {
    const r = await api(p)
    assert.equal(r.status, 200, p)
    assert.ok((await r.arrayBuffer()).byteLength > 100)
  }
})
test('signed out and incorrect admin logins do not authorize requests', async () => {
  assert.equal((await api('/admin')).status, 303)
  assert.equal((await api('/api/admin/orders')).status, 401)
  assert.equal(
    (await api('/api/login', 'POST', { username: 'admin', password: env.ONBEAT_ADMIN_PASSWORD }, ''))
      .status,
    401
  )
  assert.equal((await api('/api/login', 'POST', { username: 'admin', password: 'wrong' })).status, 401)
  assert.equal(
    (await api('/api/login', 'POST', { username: 'admin', password: env.ONBEAT_ADMIN_PASSWORD }))
      .status,
    200
  )
  assert.equal((await api('/api/admin/orders', 'GET', undefined, 'other-user')).status, 401)
  assert.equal((await api('/admin')).status, 200)
})
test('D1 order mutation is atomic, idempotent and uses actual catalog prices', async () => {
  const replies = await Promise.all(
    Array.from({ length: 12 }, async () => {
      const res = await order()
      assert.equal(res.status, 201)
      return res.json()
    })
  )
  assert.equal(new Set(replies.map((x) => x.ref)).size, 1)
  const data = await get('/api/admin/orders')
  assert.equal(data.length, 1)
  const [o] = data
  assert.equal(o.subtotal, 62100)
  assert.equal(o.items[0].price, 22800)
  assert.equal((await api('/api/orders/' + o.ref)).status, 404)
  assert.equal((await api('/api/orders', 'POST', { ...submit, phone: 'bad' })).status, 400)
  assert.equal((await api('/api/orders', 'POST', { ...submit, name: 'changed' })).status, 409)
  assert.equal((await api('/api/admin/orders/' + o.ref, 'PUT', { status: 'confirmed' })).status, 200)
  const cat = await get('/api/admin/catalog')
  assert.equal(
    (await api('/api/admin/products/1', 'PUT', { ...cat.products[0], price: 33000 })).status,
    200
  )
  assert.equal((await get('/api/catalog')).products[0].price, 33000)
  const [past] = await get('/api/admin/orders')
  assert.equal(past.status, 'confirmed')
  assert.equal(past.subtotal, 62100)
  assert.equal((await (await order()).json()).ref, o.ref)
})
test('category updates, R2 image validation and product lifecycle', async () => {
  assert.equal((await api('/api/admin/categories', 'POST', { name: '새 카테고리' })).status, 200)
  assert.equal((await api('/api/admin/categories/5', 'PUT', { name: '소품', position: 1 })).status, 200)
  assert.equal((await get('/api/catalog')).categories[0].name, '소품')
  assert.equal((await api('/api/admin/images', 'POST', Buffer.from('fake'))).status, 400)
  const chunk = (type, bytes) => {
    const out = Buffer.alloc(12 + bytes.length)
    out.writeUInt32BE(bytes.length)
    out.write(type, 4)
    bytes.copy(out, 8)
    out.writeUInt32BE(crc32(out.subarray(4, -4)), out.length - 4)
    return out
  }
  const image = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.from('00000001000000010806000000', 'hex')),
    chunk('IDAT', deflateSync(Buffer.from([0, 0, 20, 40, 255]))),
    chunk('IEND', Buffer.alloc(0)),
  ])
  const response = await api('/api/admin/images', 'POST', image)
  assert.equal(response.status, 201)
  const { url } = await response.json()
  assert.deepEqual(Buffer.from(await (await api(url)).arrayBuffer()), image)
  const p = { ...(await get('/api/catalog')).products[2], images: [url], category: 5 }
  assert.equal((await api('/api/admin/products', 'POST', p)).status, 200)
  assert.equal((await get('/api/catalog')).products[0].id, 9)
  assert.equal((await api('/api/admin/products/9', 'PUT', { ...p, enabled: false })).status, 200)
  assert.equal((await get('/api/catalog')).products.length, 8)
  assert.equal((await api('/api/admin/logout', 'POST', {})).status, 200)
  assert.equal((await api('/api/admin/orders')).status, 401)
})
