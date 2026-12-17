import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'
import { cpSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createWorker } from '../worker/index.js'
import cloudflare from '../worker/cloudflare.js'
import { hash } from '../worker/http.js'
import { buildWorker } from '../scripts/build-worker.mjs'

const seed = JSON.parse(readFileSync(new URL('../server/seed.json', import.meta.url)))
const sql = readFileSync(new URL('../drizzle/0000_onbeat.sql', import.meta.url), 'utf8')
const origin = 'https://onbeat.example'
const album = seed.products.find((p) => p.id === '1')
const order = {
  name: '테스트 고객',
  phone: '010-0000-0000',
  address: '가상시 테스트로 000',
  note: '테스트 요청 사항',
  requestId: randomUUID(),
  items: [{ productId: album.id, option: album.options[1], quantity: 2, price: album.price }],
}
const orders = '/api/admin/orders'
const products = '/api/admin/products'
const categories = '/api/admin/categories'
const login = '/api/admin/login'
const images = '/api/admin/images'

function setup(
  t,
  worker = createWorker(
    Object.fromEntries(seed.products.flatMap((p) => p.images.map((src) => [src, '']))),
    seed,
  ),
) {
  const sqlite = new DatabaseSync(':memory:')
  sqlite.exec(sql)
  t.after(() => sqlite.close())
  const objects = new Map()
  const env = {
    DB: {
      prepare(query) {
        const stmt = sqlite.prepare(query)
        let args = []
        return {
          bind(...values) {
            args = values
            return this
          },
          async first() {
            return stmt.get(...args)
          },
          async all() {
            return { results: stmt.all(...args) }
          },
          async run() {
            return { meta: stmt.run(...args) }
          },
        }
      },
    },
    BUCKET: {
      async put(key, data) {
        objects.set(key, data)
      },
      async head(key) {
        return objects.has(key)
      },
      async get(key) {
        return objects.has(key) ? { body: objects.get(key) } : null
      },
    },
    ONBEAT_ADMIN_PASSWORD: randomUUID(),
  }
  const raw = (path, method = 'GET', data, user = 'tester', extra = {}) => {
    const headers = {
      origin,
      'Content-Type': Buffer.isBuffer(data) ? 'image/png' : 'application/json',
      ...extra,
    }
    if (user) headers['oai-authenticated-user-id'] = user
    return worker.fetch(
      new Request(origin + path, {
        method,
        headers,
        body: Buffer.isBuffer(data) ? data : JSON.stringify(data),
      }),
      env,
    )
  }
  const api = async (path, method, data, status = 200, user) => {
    const res = await raw(path, method, data, user)
    const payload = await res.json()
    assert.equal(res.status, status, path + ' ' + JSON.stringify(payload))
    assert.equal(res.headers.get('cache-control'), 'no-store')
    if (status >= 400) assert.match(payload.error, /[가-힣]/)
    return payload
  }
  const credentials = { username: 'admin', password: env.ONBEAT_ADMIN_PASSWORD }
  return { env, sqlite, raw, api, credentials, auth: () => api(login, 'POST', credentials) }
}

test('Worker packaging serves real media and SPA deep links, excludes server sources and manifest', async (t) => {
  const temp = mkdtempSync(join(tmpdir(), 'onbeat-worker-'))
  t.after(() => rmSync(temp, { recursive: true, force: true }))
  cpSync(new URL('../public/media', import.meta.url), join(temp, 'media'), { recursive: true })
  writeFileSync(join(temp, 'index.html'), '<html lang="ko">ONBEAT</html>')
  const info = await buildWorker(temp)
  const module = join(temp, 'server/worker.mjs')
  renameSync(info.output, module)
  const { default: worker } = await import(pathToFileURL(module))
  const { raw, api } = setup(t, worker)
  const catalog = await api('/api/catalog')
  assert.deepEqual(catalog, seed)
  for (const path of ['/product/9', '/catalog', '/checkout', '/admin']) {
    assert.match(await (await raw(path)).text(), /ONBEAT/)
  }
  for (const src of new Set(catalog.products.flatMap((p) => p.images))) {
    const response = await raw(src)
    assert.equal(response.status, 200)
    assert.deepEqual(
      Buffer.from(await response.arrayBuffer()),
      readFileSync(new URL('../public' + src, import.meta.url)),
    )
  }
  await api('/.openai/hosting.json', 'GET', undefined, 404)
  await api('/server/index.js', 'GET', undefined, 404)
})

test('Worker requires platform identity and a secret, scopes grants, and revokes on logout or rotation', async (t) => {
  const { api, raw, auth, credentials, env } = setup(t)
  const redirect = await raw('/admin', 'GET', undefined, '')
  assert.equal(redirect.status, 303)
  assert.equal(redirect.headers.get('location'), origin + '/signin-with-chatgpt?return_to=%2Fadmin')
  await api(login, 'POST', credentials, 401, '')
  await api(login, 'POST', { ...credentials, password: 'wrong' }, 401)
  await api(orders, 'GET', undefined, 401)
  await auth()
  await api(orders, 'GET', undefined, 401, 'other-user')
  assert.deepEqual(await api(orders), { orders: [] })
  await api('/api/admin/logout', 'POST')
  await api(orders, 'GET', undefined, 401)
  await auth()
  env.ONBEAT_ADMIN_PASSWORD = randomUUID()
  await api(orders, 'GET', undefined, 401)
  delete env.ONBEAT_ADMIN_PASSWORD
  await api(login, 'POST', credentials, 503)
  assert.equal(
    (await raw('/api/orders', 'POST', order, '', { origin: 'https://elsewhere.example' })).status,
    403,
  )
})

test('D1 conditional insert deduplicates guest orders, validates pricing, and preserves saved snapshots', async (t) => {
  const { api, auth } = setup(t)
  const submit = (data) => api('/api/orders', 'POST', data, 201, '')
  const receipts = await Promise.all(Array.from({ length: 12 }, () => submit(order)))
  assert.equal(new Set(receipts.map((o) => o.id)).size, 1)
  const [receipt] = receipts
  assert.equal(receipt.total, 45600)
  await api('/api/orders', 'POST', { ...order, note: '수정' }, 409)
  await api(
    '/api/orders',
    'POST',
    { ...order, requestId: randomUUID(), items: [{ ...order.items[0], price: 1 }] },
    409,
  )
  await auth()
  assert.equal((await api(orders)).orders.length, 1)
  const row = await api(orders + '/' + receipt.id, 'PATCH', { status: 'confirmed' })
  assert.equal(row.status, 'confirmed')
  assert.equal(row.items[0].price, album.price)
  assert.equal(row.items[0].image, album.images[album.optionCoverIndexes[order.items[0].option]])
  await api(products + '/' + album.id, 'PUT', { ...album, price: 30000 })
  assert.deepEqual(await submit(order), receipt)
  await api('/api/orders', 'POST', { ...order, requestId: randomUUID() }, 409)
  assert.deepEqual((await api(orders)).orders[0], row)
})

test('R2 draft images stay private until publication, hidden products and stale categories are rejected', async (t) => {
  const { api, auth, raw } = setup(t)
  await auth()
  const category = await api(categories, 'POST', { name: '소품' }, 201)
  await api(categories, 'PUT', { categories: seed.categories }, 409)
  const changed = [...seed.categories, { ...category, name: '소품류' }]
  assert.deepEqual(await api(categories, 'PUT', { categories: changed }), { categories: changed })
  await api(images, 'POST', Buffer.from('not a PNG'), 415)
  const webp = readFileSync(new URL('../public/media/p1.webp', import.meta.url))
  const upload = await raw(images, 'POST', webp, 'tester', { 'Content-Type': 'image/webp' })
  assert.equal(upload.status, 201)
  const { url } = await upload.json()
  await api(url, 'GET', undefined, 401, '')
  assert.deepEqual(Buffer.from(await (await raw(url)).arrayBuffer()), webp)
  const replacement = { ...album, categoryId: category.id, images: [url] }
  await api(products, 'POST', replacement, 400) // The second option would point outside this gallery.
  const created = await api(products, 'POST', { ...replacement, optionCoverIndexes: {} }, 201)
  assert.equal((await raw(url, 'GET', undefined, '')).status, 200)
  await api(products + '/' + created.id, 'PUT', { ...created, visible: false })
  await api(url, 'GET', undefined, 401, '')
  assert.ok(!(await api('/api/catalog')).products.some((p) => p.id === created.id))
  await api('/api/orders', 'POST', { ...order, items: [{ ...order.items[0], productId: created.id }] }, 409)
})

test('legacy D1 catalog and order formats remain readable without overwriting stored data', async (t) => {
  const { sqlite, api, auth } = setup(t)
  const payload = {
    categories: [{ id: 1, name: '앨범', position: 1 }],
    products: [
      {
        id: 1,
        category: 1,
        title: 'Legacy',
        enabled: true,
        available: true,
        price: 12300,
        description: '',
        artist: 'Artist',
        images: ['/media/p1.webp'],
        options: [],
      },
    ],
  }
  sqlite.prepare('INSERT INTO catalog(id,revision,payload) VALUES (1,8,?)').run(JSON.stringify(payload))
  sqlite.prepare('INSERT INTO orders(ref,token,fingerprint,created,snapshot) VALUES (?,?,?,?,?)').run(
    'OB-ABCDEF000000',
    randomUUID(),
    'legacy',
    Date.now(),
    JSON.stringify({
      comment: '이전 요청',
      subtotal: 12300,
      items: [{ id: 1, qty: 1, price: 12300, title: 'Legacy' }],
    }),
  )
  const [product] = (await api('/api/catalog')).products
  assert.equal(product.id, '1')
  assert.equal(product.name, 'Legacy')
  await auth()
  const [old] = (await api(orders)).orders
  assert.equal(old.items[0].quantity, 1)
  assert.equal(old.note, '이전 요청')
  assert.equal(old.total, 12300)
  assert.equal(sqlite.prepare('SELECT revision FROM catalog').get().revision, 8)
})

test('D1 refuses an order whose catalog revision changed during submission', async (t) => {
  const { api, env, sqlite } = setup(t)
  await api('/api/catalog')
  const prepare = env.DB.prepare
  let changed = false
  env.DB.prepare = (query) => {
    if (query.startsWith('INSERT INTO orders') && !changed) {
      changed = true
      sqlite.prepare('UPDATE catalog SET revision = revision + 1 WHERE id = 1').run()
    }
    return prepare(query)
  }
  await api('/api/orders', 'POST', order, 409)
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM orders').get().n, 0)
  await api('/api/orders', 'POST', order, 201)
})

test('Worker auth rejects expired grants and limits incorrect attempts per identity', async (t) => {
  const { api, auth, credentials, sqlite } = setup(t)
  await auth()
  sqlite.prepare('UPDATE admin_grants SET expires = 1').run()
  await api(orders, 'GET', undefined, 401)
  for (let i = 0; i < 6; i++) await api(login, 'POST', { ...credentials, password: 'incorrect' }, 401)
  await api(login, 'POST', credentials, 429)
  await api(login, 'POST', credentials, 200, 'second-user')
  await api(orders, 'GET', undefined, 200, 'second-user')
})

test('D1 keeps curated display, bulk product status and private order tracking', async (t) => {
  const { api, auth } = setup(t)
  const path = '/api/admin/catalog'
  const receipt = await api('/api/orders', 'POST', order, 201)
  await auth()
  const settings = { notice: '공지', delivery: '안내', featuredIds: ['1', '2'], bannerIds: ['9', '1'] }
  await api(path, 'PATCH', { action: 'settings', settings })
  await api(path, 'PATCH', { action: 'hide', ids: ['1', '9'] })
  assert.deepEqual((await api(path)).settings, settings)
  assert.deepEqual((await api('/api/catalog')).settings, { ...settings, featuredIds: ['2'], bannerIds: [] })
  const detail = { status: 'completed', tracking: '1234', carrier: 'test', memo: '비공개' }
  await api(orders + '/' + receipt.id, 'PATCH', detail)
  assert.equal((await api(orders)).orders[0].memo, detail.memo)
  assert.deepEqual(await api('/api/orders', 'POST', order, 201), receipt)
})

test('Cloudflare uses its own secure, revocable session for admin and private R2 access', async (t) => {
  const { raw, env, credentials, sqlite } = setup(t, cloudflare)
  env.REQUEST_LIMIT = { limit: async () => ({ success: true }) }
  env.ASSETS = { fetch: async () => new Response('ONBEAT SPA') }
  const read = (path, extra = {}) => raw(path, 'GET', undefined, 'untrusted', extra)
  assert.equal(await (await read('/admin/products')).text(), 'ONBEAT SPA')
  assert.equal((await raw(login, 'POST', credentials)).status, 503)
  env.ONBEAT_ADMIN_HASH = await hash(credentials.password)
  assert.equal((await raw(login, 'POST', credentials, '', { origin: 'https://example.net' })).status, 403)
  assert.equal((await raw(login, 'POST', { username: 'admin', password: 'wrong' })).status, 401)
  const result = await raw(login, 'POST', credentials, '')
  const header = result.headers.get('set-cookie')
  assert.match(header, /^__Host-onbeat=[0-9a-f]{64}; Path=\/; Secure; HttpOnly; SameSite=Strict; Max-Age=28800$/)
  const session = { cookie: header.split(';')[0] }
  assert.equal((await read(orders)).status, 401)
  assert.equal((await read(orders, session)).status, 200)
  assert.equal((await read('/api/catalog')).status, 200)
  const webp = readFileSync(new URL('../public/media/p1.webp', import.meta.url))
  const upload = await raw(images, 'POST', webp, '', { ...session, 'Content-Type': 'image/webp' })
  assert.equal(upload.status, 201)
  const { url } = await upload.json()
  assert.equal((await read(url)).status, 401)
  assert.deepEqual(Buffer.from(await (await read(url, session)).arrayBuffer()), webp)
  const savedHash = env.ONBEAT_ADMIN_HASH
  env.ONBEAT_ADMIN_HASH = await hash(randomUUID())
  assert.equal((await read(orders, session)).status, 401)
  env.ONBEAT_ADMIN_HASH = savedHash
  const logout = await raw('/api/admin/logout', 'POST', undefined, '', session)
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0$/)
  assert.equal((await read(orders, session)).status, 401)
  assert.equal(sqlite.prepare('SELECT COUNT(*) n FROM admin_grants').get().n, 0)
})

test('Cloudflare rate-limits sign-in and checkout independently and rejects expired sessions', async (t) => {
  const { raw, env, credentials, sqlite } = setup(t, cloudflare)
  env.ONBEAT_ADMIN_HASH = await hash(credentials.password)
  const used = new Set()
  env.REQUEST_LIMIT = { limit: async ({ key }) => {
    const success = !used.has(key)
    used.add(key)
    return { success }
  } }
  const loginResponse = await raw(login, 'POST', credentials)
  assert.equal(loginResponse.status, 200)
  const cookie = loginResponse.headers.get('set-cookie').split(';')[0]
  sqlite.exec('UPDATE admin_grants SET expires=0')
  assert.equal((await raw(orders, 'GET', undefined, '', { cookie })).status, 401)
  assert.equal((await raw(login, 'POST', credentials)).status, 429)
  assert.equal((await raw('/api/orders', 'POST', order)).status, 201)
  assert.equal((await raw('/api/orders', 'POST', order)).status, 429)
  assert.equal((await raw('/api/catalog')).status, 200)
})
