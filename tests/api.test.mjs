import assert from 'node:assert/strict'
import { request } from 'node:http'
import { duplexPair } from 'node:stream'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { randomUUID } from 'node:crypto'
import { createStoreServer } from '../server/index.mjs'

const album = {
  id: 'blue',
  name: 'Blue Hour 미니 3집',
  artist: 'LUNÉA',
  description: '미니 앨범',
  options: ['하늘 버전', '구름 버전'],
  price: 22800,
  images: ['/media/blue.webp'],
  visible: true,
  available: true,
  categoryId: 'music',
}
const seedData = {
  categories: [
    { id: 'music', name: '앨범' },
    { id: 'goods', name: '굿즈' },
  ],
  products: [
    album,
    { ...album, id: 'sold', available: false },
    { ...album, id: 'hidden', visible: false },
    { ...album, id: 'single', name: 'VOLT', options: [], price: 25900 },
  ],
}
const line = { productId: album.id, price: album.price, quantity: 2, option: album.options[1] }
const draft = {
  name: '테스트 고객',
  phone: '010-0000-0000',
  address: '가상시 테스트로 000',
  note: '테스트 요청 사항',
  items: [line],
  requestId: randomUUID(),
}
const login = '/api/admin/login'
const orders = '/api/admin/orders'
const products = '/api/admin/products'
const categories = '/api/admin/categories'
const images = '/api/admin/images'
const guest = '/api/orders'
const creds = { username: 'operator', password: randomUUID() }

async function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'onbeat-api-'))
  const seed = join(directory, 'test.json')
  const dist = join(directory, 'dist')
  mkdirSync(dist)
  mkdirSync(join(dist, 'server'))
  mkdirSync(join(dist, '.openai'))
  writeFileSync(join(dist, 'server/index.js'), 'worker')
  writeFileSync(join(dist, '.openai/hosting.json'), '{}')
  writeFileSync(seed, JSON.stringify(seedData))
  writeFileSync(join(dist, 'index.html'), '<html lang="ko">ONBEAT</html>')
  let server,
    cookie = ''
  async function start() {
    server = createStoreServer({ directory, seed, dist, ...creds })
  }
  async function close() {
    if (server) await new Promise((done) => server.close(() => done()))
  }
  t.after(async () => {
    await close()
    rmSync(directory, { recursive: true, force: true })
  })
  await start()
  // Use Node's real HTTP parser over connected in-memory streams. Tests can
  // exercise the server, cookies and body limits without opening a TCP port.
  const raw = (path, { method = 'GET', headers, body } = {}) =>
    new Promise((done, fail) => {
      const [client, peer] = duplexPair()
      server.emit('connection', peer)
      const req = request(
        {
          hostname: '127.0.0.1',
          path,
          method,
          createConnection: () => client,
          headers: { Connection: 'close', ...(cookie ? { cookie } : {}), ...headers },
        },
        (res) => {
          const parts = []
          res.on('error', fail)
          res.on('data', (chunk) => parts.push(chunk))
          res.on('end', () =>
            done(new Response(Buffer.concat(parts), { status: res.statusCode, headers: res.headers })),
          )
        },
      )
      req.on('error', fail)
      req.end(body)
    })
  const call = async (path, method = 'GET', body, status = 200) => {
    const response = await raw(path, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    const data = await response.json()
    assert.equal(response.status, status, path + ' ' + JSON.stringify(data))
    assert.equal(response.headers.get('cache-control'), 'no-store')
    if (status >= 400) assert.match(data.error, /[가-힣]/)
    if (path === login && status === 200) {
      const session = response.headers.get('set-cookie')
      assert.match(session, /HttpOnly; SameSite=Strict/)
      cookie = session.split(';')[0]
    }
    return data
  }
  return {
    raw,
    call,
    auth: () => call(login, 'POST', creds),
    restart: async () => {
      await close()
      await start()
    },
  }
}

test('public catalog excludes hidden products, keeps sold-out items, and serves SPA deep links', async (t) => {
  const { call, raw } = await fixture(t)
  const catalog = await call('/api/catalog')
  assert.deepEqual(
    catalog.products,
    seedData.products.filter((p) => p.visible),
  )
  assert.deepEqual(catalog.categories, seedData.categories)
  const page = await raw('/product/blue')
  assert.match(await page.text(), /ONBEAT/)
  await call('/assets/missing.js', 'GET', undefined, 404)
  await call('/test.json', 'GET', undefined, 404)
  await call('/api/unknown', 'GET', undefined, 404)
})

test('local static server never returns the hosting bundle or deployment metadata', async (t) => {
  const { call } = await fixture(t)
  for (const path of ['/server/index.js', '/.openai/hosting.json', '/%73erver/index.js']) {
    await call(path, 'GET', undefined, 404)
  }
})

test('administrator session is required for private routes and revoked on logout', async (t) => {
  const { call, auth, raw } = await fixture(t)
  await call(orders, 'GET', undefined, 401)
  await call(products, 'POST', album, 401)
  await call(images, 'POST', {}, 401)
  await call(login, 'POST', { ...creds, password: 'incorrect' }, 401)
  await auth()
  assert.deepEqual(await call('/api/admin/catalog'), seedData)
  const crossOrigin = await raw(guest, {
    method: 'POST',
    headers: { origin: 'https://elsewhere.example', 'Content-Type': 'application/json' },
    body: JSON.stringify(draft),
  })
  assert.equal(crossOrigin.status, 403)
  await call('/api/admin/logout', 'POST')
  await call(orders, 'GET', undefined, 401)
})

test('same guest submission under concurrent retries produces one order and no exposed customer data', async (t) => {
  const { call, auth } = await fixture(t)
  const receipts = await Promise.all(Array.from({ length: 8 }, () => call(guest, 'POST', draft, 201)))
  const receipt = receipts[0]
  assert.match(receipt.id, /^OB-[0-9A-F]{12}$/)
  for (const r of receipts) assert.deepEqual(r, { id: receipt.id, total: 45600 })
  await call(guest, 'POST', { ...draft, address: '다른 주소' }, 409)
  await auth()
  const list = await call(orders)
  assert.equal(list.orders.length, 1)
  assert.equal(list.orders[0].status, 'new')
  assert.equal(list.orders[0].address, draft.address)
  assert.deepEqual(list.orders[0].items[0], {
    ...line,
    artist: album.artist,
    image: album.images[0],
    name: album.name,
  })
})

test('invalid checkout fields, hidden items, altered prices and invalid options never enter the queue', async (t) => {
  const { call, auth } = await fixture(t)
  for (const fields of [
    { name: '  ' },
    { phone: 'invalid' },
    { note: 'X'.repeat(1001) },
    { address: '' },
    { items: [] },
    { items: [null] },
    { items: [{ ...line, quantity: 1.5 }] },
    { items: [{ ...line, quantity: 98 }, line] },
    { requestId: '' },
  ]) {
    await call(guest, 'POST', { ...draft, ...fields }, 400)
  }
  for (const change of [
    { price: 1 },
    { option: 'invalid' },
    { productId: 'hidden' },
    { productId: 'sold' },
    { productId: 'missing' },
  ]) {
    await call(guest, 'POST', { ...draft, items: [{ ...line, ...change }] }, 409)
  }
  await auth()
  assert.deepEqual((await call(orders)).orders, [])
})

test('separate variants, duplicate lines and products without options are priced server side', async (t) => {
  const { call, auth } = await fixture(t)
  const items = [
    line,
    line,
    { ...line, option: album.options[0] },
    { productId: 'single', option: '', price: 25900, quantity: 1 },
  ]
  const receipt = await call(guest, 'POST', { ...draft, items, total: 1 }, 201)
  assert.equal(receipt.total, 6 * album.price + 25900)
  await auth()
  const [order] = (await call(orders)).orders
  assert.deepEqual(
    order.items.map((item) => item.quantity),
    [4, 2, 1],
  )
})

test('edition covers follow options across gallery edits and are frozen on each order line', async (t) => {
  const { call, auth } = await fixture(t)
  await auth()
  const path = products + '/' + album.id
  const cloud = '/media/cloud.webp'
  const options = { [album.options[0]]: 0, [album.options[1]]: 1 }
  await call(path, 'PUT', { ...album, images: [...album.images, cloud], optionCoverIndexes: options })
  const reordered = await call(path, 'PUT', { ...album, images: [cloud, ...album.images] })
  assert.deepEqual(reordered.optionCoverIndexes, { [album.options[0]]: 1, [album.options[1]]: 0 })
  await call(guest, 'POST', draft, 201)
  await call(path, 'PUT', { ...album, optionCoverIndexes: {} })
  const [order] = (await call(orders)).orders
  assert.equal(order.items[0].image, cloud)
})

test('stored receipt survives subsequent price change, status edit and server restart', async (t) => {
  const { call, auth, restart } = await fixture(t)
  const receipt = await call(guest, 'POST', draft, 201)
  await auth()
  await call(products + '/blue', 'PUT', { ...album, price: 30000, name: 'New album' })
  const path = orders + '/' + receipt.id
  await call(path, 'PATCH', { status: 'invalid' }, 400)
  const updated = await call(path, 'PATCH', { status: 'confirmed' })
  assert.equal(updated.status, 'confirmed')
  await restart()
  assert.deepEqual(await call(guest, 'POST', draft, 201), receipt)
  await call(guest, 'POST', { ...draft, requestId: randomUUID() }, 409)
  await call(orders, 'GET', undefined, 401)
  await auth()
  const [order] = (await call(orders)).orders
  assert.equal(order.status, 'confirmed')
  assert.equal(order.items[0].name, album.name)
  assert.equal(order.items[0].price, album.price)
  assert.equal((await call('/api/catalog')).products[0].price, 30000)
})

test('category add, reorder and rename are atomic, with unique names and stable IDs', async (t) => {
  const { auth, call } = await fixture(t)
  await auth()
  const added = await call(categories, 'POST', { name: '잡지' }, 201)
  await call(categories, 'POST', { name: ' 잡지 ' }, 409)
  const list = (await call('/api/catalog')).categories
  assert.deepEqual(list[0], added)
  await call(categories, 'PUT', { categories: list.slice(1) }, 409)
  await call(categories, 'PUT', { categories: [list[1], list[1], list[2]] }, 409)
  assert.deepEqual((await call('/api/catalog')).categories, list)
  const reordered = { categories: [list[2], list[1], { ...added, name: '매거진' }] }
  assert.deepEqual(await call(categories, 'PUT', reordered), reordered)
  assert.deepEqual((await call('/api/catalog')).categories, reordered.categories)
})

test('admin image upload and catalog editing persist, invalid media is rejected', async (t) => {
  const { auth, call, raw, restart } = await fixture(t)
  await auth()
  const upload = (body) => raw(images, { method: 'POST', headers: { 'Content-Type': 'image/png' }, body })
  assert.equal((await upload('<svg></svg>')).status, 415)
  assert.equal((await upload(Buffer.alloc(5 * 1024 * 1024 + 1))).status, 413)
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a77sAAAAASUVORK5CYII=',
    'base64',
  )
  const response = await upload(png)
  assert.equal(response.status, 201)
  const { url } = await response.json()
  assert.match(url, /^\/uploads\/[a-f0-9]+\.png$/)
  await call(products, 'POST', { ...album, images: ['https://elsewhere.example/x.png'] }, 400)
  await call(products, 'POST', { ...album, images: Array(7).fill(url) }, 400)
  const created = await call(products, 'POST', { ...album, images: [url] }, 201)
  assert.notEqual(created.id, album.id)
  await restart()
  assert.deepEqual((await call('/api/catalog')).products[0], created)
  const download = await raw(url)
  assert.equal(download.headers.get('content-type'), 'image/png')
  assert.deepEqual(Buffer.from(await download.arrayBuffer()), png)
  await auth()
  await call(products + '/' + created.id, 'PUT', { ...created, visible: false })
  assert.ok(!(await call('/api/catalog')).products.some((p) => p.id === created.id))
})

test('malformed bodies are rejected without mutating orders and login attempts are bounded', async (t) => {
  const { call, raw, auth } = await fixture(t)
  const invalid = await raw(guest, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: '{',
  })
  assert.equal(invalid.status, 400)
  assert.equal((await raw(guest, { method: 'POST', body: 'text' })).status, 415)
  await auth()
  assert.deepEqual((await call(orders)).orders, [])
  await call('/api/admin/logout', 'POST')
  for (let attempt = 0; attempt < 12; ++attempt) {
    await call(login, 'POST', { username: 'operator', password: null }, 401)
  }
  await call(login, 'POST', creds, 429)
})

test('admin catalog changes are authenticated, atomic and persist without leaking hidden products', async (t) => {
  const { call, auth, restart } = await fixture(t)
  const path = '/api/admin/catalog'
  const patch = (data, status) => call(path, 'PATCH', data, status)
  const hide = { action: 'hide', ids: ['blue', 'single'] }
  await patch(hide, 401)
  await auth()
  await patch({ ...hide, ids: ['blue', 'missing'] }, 409)
  await patch({ ...hide, ids: ['blue', 'blue'] }, 400)
  await patch({ action: 'remove', ids: hide.ids }, 400)
  await patch({ action: 'removeCategory', id: 'music' }, 409)
  assert.equal((await call('/api/catalog')).products.length, 3)
  const settings = { delivery: '안내', notice: '공지', bannerIds: [], featuredIds: ['blue', 'hidden'] }
  await patch({ action: 'settings', settings: { ...settings, bannerIds: ['unknown'] } }, 409)
  await patch({ action: 'settings', settings: { ...settings, delivery: '  ' } }, 400)
  await patch({ action: 'settings', settings })
  assert.deepEqual((await call('/api/catalog')).settings.featuredIds, ['blue'])
  await patch(hide)
  assert.equal((await call('/api/catalog')).products.length, 1)
  await patch({ ...hide, action: 'move', categoryId: 'goods' })
  await patch({ action: 'removeCategory', id: 'goods' }, 409)
  await patch({ ...hide, action: 'move', categoryId: 'music' })
  await patch({ action: 'removeCategory', id: 'goods' })
  await patch({ ...hide, action: 'publish' })
  await patch({ ...hide, action: 'soldOut' })
  await restart()
  await auth()
  const saved = await call(path)
  assert.deepEqual(saved.settings, settings)
  assert.equal(saved.categories.length, 1)
  assert.ok(saved.products.filter((p) => hide.ids.includes(p.id)).every((p) => !p.available && p.visible))
  const updated = await patch({ action: 'remove', ids: ['blue'] })
  assert.deepEqual(updated.settings.featuredIds, ['hidden'])
  assert.deepEqual((await call('/api/catalog')).settings.featuredIds, [])
})

test('order memo and tracking stay private, preserve the order and survive catalog changes', async (t) => {
  const { call, auth, restart } = await fixture(t)
  const receipt = await call(guest, 'POST', draft, 201)
  const path = orders + '/' + receipt.id
  await auth()
  const update = { status: 'confirmed', memo: '내부 메모', carrier: '택배', tracking: '001-23' }
  await call(path, 'PATCH', { ...update, memo: 'a'.repeat(1001) }, 400)
  const changed = await call(path, 'PATCH', { ...update, total: 0 })
  assert.equal(changed.total, receipt.total)
  assert.equal(changed.tracking, update.tracking)
  await call(path, 'PATCH', { status: 'completed' })
  await call('/api/admin/catalog', 'PATCH', { action: 'remove', ids: ['blue'] })
  await restart()
  await auth()
  const [saved] = (await call(orders)).orders
  const event = saved.history.at(-1)
  assert.ok(Number.isFinite(Date.parse(event.at)))
  assert.deepEqual(event, { at: event.at, from: 'confirmed', status: 'completed', fields: [] })
  assert.deepEqual(saved, { ...changed, status: 'completed', history: [...changed.history, event] })
  assert.deepEqual(await call(guest, 'POST', draft, 201), receipt)
})

test('tracked stock, private order history, and bulk prices survive restarts without repricing orders', async (t) => {
  const { call, auth, restart } = await fixture(t)
  await auth()
  const product = products + '/' + album.id
  await call(product, 'PUT', { ...album, stock: -1 }, 400)
  await call(product, 'PUT', { ...album, stock: 1.5 }, 400)
  await call(product, 'PUT', { ...album, stock: 2 })
  await call(guest, 'POST', { ...draft, items: [line, { ...line, option: album.options[0] }] }, 409)
  const receipt = await call(guest, 'POST', draft, 201)
  assert.equal((await call('/api/catalog')).products[0].available, false)
  const route = orders + '/' + receipt.id
  await call(route, 'PATCH', { status: 'confirmed', memo: 'test', expectedVersion: 0 })
  await call(route, 'PATCH', { status: 'completed', expectedVersion: 0 }, 409)
  await call(route, 'PATCH', { status: 'cancelled', expectedVersion: 1 })
  const price = { action: 'price', ids: [album.id, 'single'], price: 5000 }
  await call('/api/admin/catalog', 'PATCH', { ...price, price: 0 }, 400)
  await call('/api/admin/catalog', 'PATCH', price)
  await restart()
  await auth()
  const list = (await call('/api/catalog')).products
  assert.equal(list[0].stock, 2)
  assert.ok(list.filter((p) => price.ids.includes(p.id)).every((p) => p.price === price.price))
  const [saved] = (await call(orders)).orders
  assert.equal(saved.total, receipt.total)
  assert.deepEqual(saved.history.map((e) => [e.status, e.fields]), [['confirmed', ['memo']], ['cancelled', []]])
  assert.deepEqual(await call(guest, 'POST', draft, 201), receipt)
})
