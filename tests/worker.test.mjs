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

const seed = JSON.parse(readFileSync(new URL('../server/archive/demo-100.json', import.meta.url)))
const production = JSON.parse(readFileSync(new URL('../server/seed.json', import.meta.url)))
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
      async batch(statements) {
        sqlite.exec('BEGIN IMMEDIATE')
        try {
          const result = statements.map((stmt) => stmt.execute())
          sqlite.exec('COMMIT')
          return result
        } catch (error) {
          sqlite.exec('ROLLBACK')
          throw error
        }
      },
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
          execute() {
            return { meta: stmt.run(...args) }
          },
          async run() {
            return this.execute()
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
  assert.deepEqual(catalog, production)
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
  await api(orders + '/' + receipt.id, 'PATCH', { status: 'confirmed' })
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
  const p = production.products[0]
  const checkout = { ...order, items: [{ productId: p.id, option: p.options[0] || '', price: p.price, quantity: 1 }] }
  assert.equal((await raw('/api/orders', 'POST', checkout)).status, 201)
  assert.equal((await raw('/api/orders', 'POST', order)).status, 429)
  assert.equal((await raw('/api/catalog')).status, 200)
})

test('D1 debits a shared stock count once on concurrent retries and restores it on cancellation', async (t) => {
  const { api, auth, sqlite } = setup(t)
  await auth()
  const path = products + '/' + album.id
  await api(path, 'PUT', { ...album, stock: 3 })
  const item = { ...order.items[0], quantity: 1, option: album.options[0] }
  const body = { ...order, items: [...order.items, item] }
  const receipts = await Promise.all(Array.from({ length: 5 }, () => api('/api/orders', 'POST', body, 201)))
  assert.equal(new Set(receipts.map((r) => r.id)).size, 1)
  const current = async () => (await api('/api/catalog')).products.find((p) => p.id === album.id)
  assert.equal((await current()).stock, 0)
  assert.equal((await current()).available, false)
  await api('/api/orders', 'POST', { ...body, requestId: randomUUID() }, 409)
  await api(path, 'PUT', { ...album, stock: 9, expectedStock: 3 }, 409)
  const route = orders + '/' + receipts[0].id
  const cancelled = await api(route, 'PATCH', { status: 'cancelled', expectedVersion: 0, history: ['bad'] })
  assert.equal(cancelled.history.length, 1)
  assert.equal(cancelled.history[0].from, 'new')
  assert.equal((await current()).stock, 3)
  await api(route, 'PATCH', { status: 'confirmed', expectedVersion: 0 }, 409)
  await api(route, 'PATCH', { status: 'cancelled', memo: '수정' })
  assert.equal((await current()).stock, 3)
  const reopened = await api(route, 'PATCH', { status: 'confirmed', expectedVersion: 2 })
  assert.equal(reopened.history.length, 3)
  assert.equal((await current()).stock, 0)
  assert.equal(sqlite.prepare('SELECT count(*) AS n FROM orders').get().n, 1)
  assert.deepEqual(await api('/api/orders', 'POST', body, 201), receipts[0])
})

test('D1 sold-out conflict leaves both orders and stock untouched after a revision race', async (t) => {
  const { api, auth, env, sqlite } = setup(t)
  await auth()
  await api(products + '/' + album.id, 'PUT', { ...album, stock: 4 })
  const original = env.DB.batch
  env.DB.batch = (statements) => {
    sqlite.prepare('UPDATE catalog SET revision = revision + 1 WHERE id=1').run()
    return original(statements)
  }
  await api('/api/orders', 'POST', order, 409)
  assert.equal((await api(orders)).orders.length, 0)
  assert.equal((await api('/api/catalog')).products.find((p) => p.id === album.id).stock, 4)
})

test('R2 banner assets become public only for published, available campaigns', async (t) => {
  const { api, raw, auth } = setup(t)
  await auth()
  const webp = readFileSync(new URL('../public/media/p1.webp', import.meta.url))
  const upload = async () => (await (await raw(images, 'POST', webp, 'tester', { 'Content-Type': 'image/webp' })).json()).url
  const image = await upload()
  const mobile = await upload()
  const route = '/api/admin/catalog'
  const entry = { productId: album.id, enabled: true, title: 'Summer edition', tag: 'LP', image, mobile }
  const save = (banners, status = 200) => api(route, 'PATCH', { action: 'banners', banners }, status)
  const access = async (url) => (await raw(url, 'GET', undefined, '')).status
  assert.equal(await access(image), 401)
  await save([{ ...entry, image: 'https://example.com/unsafe' }], 400)
  await save([{ ...entry, image: '/uploads/' + randomUUID() + '.webp' }], 400)
  await save([entry, entry], 409)
  await save([entry])
  assert.equal(await access(image), 200)
  assert.equal(await access(mobile), 200)
  const settings = (await api('/api/catalog')).settings
  assert.deepEqual(settings.banners, [entry])
  await api(route, 'PATCH', { action: 'settings', settings: { ...settings, notice: '공지' } })
  assert.deepEqual((await api('/api/catalog')).settings.banners, [entry])
  await save([{ ...entry, enabled: false }])
  assert.equal(await access(mobile), 401)
  assert.deepEqual((await api('/api/catalog')).settings.banners, [])
  await save([entry])
  await api(route, 'PATCH', { action: 'soldOut', ids: [album.id] })
  assert.equal(await access(image), 401)
  await api(route, 'PATCH', { action: 'remove', ids: [album.id] })
  assert.deepEqual((await api(route)).settings.banners, [])
})

test('D1 upgrades only the untouched demo once under concurrent traffic, including a recoverable backup', async t => {
  const { sqlite, api } = setup(t, cloudflare)
  const insert = sqlite.prepare('INSERT INTO catalog(id,revision,payload) VALUES(1,7,?)')
  const before = JSON.stringify(seed)
  insert.run(before)
  const reads = await Promise.all([api('/api/catalog'), api('/api/catalog')])
  for (const data of reads) assert.deepEqual(data, production)
  assert.equal(sqlite.prepare('SELECT payload FROM catalog WHERE id=-20261218').get().payload, before)
  assert.equal(sqlite.prepare('SELECT revision FROM catalog WHERE id=1').get().revision, 8)
  const edited = structuredClone(seed)
  edited.products[0].visible = false
  sqlite.prepare('UPDATE catalog SET payload=?,revision=9 WHERE id=1').run(JSON.stringify(edited))
  assert.equal((await api('/api/catalog')).products.length, 99)
  assert.equal(sqlite.prepare('SELECT revision FROM catalog WHERE id=1').get().revision, 9)
})

test('order flow requires confirmation, rejects stale edits and cannot restore invalid editions or hidden products', async t => {
  const { api, auth } = setup(t)
  await auth()
  const path = products + '/' + album.id
  await api(path, 'PUT', { ...album, stock: 3 })
  const receipt = await api('/api/orders', 'POST', order, 201)
  const route = orders + '/' + receipt.id
  const transition = (status, expectedVersion, code = 200) =>
    api(route, 'PATCH', { status, expectedVersion }, code)
  await transition('completed', 0, 409)
  await transition('confirmed', 0)
  await transition('completed', 0, 409)
  await transition('completed', 1)
  await transition('cancelled', 2)
  await transition('completed', 3, 409)
  await api('/api/admin/catalog', 'PATCH', { action: 'hide', ids: [album.id] })
  await transition('confirmed', 3, 409)
  await api(path, 'PUT', { ...album, stock: 3, options: ['changed'], optionCoverIndexes: {} })
  await transition('new', 3, 409)
  const saved = (await api(orders)).orders[0]
  assert.equal(saved.status, 'cancelled')
  assert.equal(saved.history.length, 3)
  assert.equal((await api('/api/admin/catalog')).products.find(p => p.id === album.id).stock, 3)
  await api(path, 'PUT', { ...album, stock: 3 })
  await transition('new', 3)
  assert.equal((await api('/api/admin/catalog')).products.find(p => p.id === album.id).stock, 1)
})
