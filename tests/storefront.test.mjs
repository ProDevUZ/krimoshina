import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync, existsSync } from 'node:fs'
import { build } from 'esbuild'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mkdtempSync, rmSync } from 'node:fs'
import { after } from 'node:test'

const root = resolve(import.meta.dirname, '..')
const catalog = JSON.parse(readFileSync(resolve(root, 'server/archive/demo-100.json'), 'utf8'))
const directory = mkdtempSync(resolve(root, 'node_modules/.onbeat-test-'))
after(() => rmSync(directory, { recursive: true, force: true }))
const outfile = resolve(directory, 'storefront.mjs')
await build({
  stdin: {
    loader: 'tsx',
    resolveDir: root,
    contents: `
    import {renderToStaticMarkup} from 'react-dom/server'
    import {StoreProvider} from './src/state'
    import {Shop} from './src/Shop'
    import {Orders,OrderDetail} from './src/admin/Orders'
    import {Reports} from './src/admin/Analytics'
    export {saveReportView} from './src/admin/Analytics'
    export {installDemo} from './src/demo'
    export function render(catalog,path){
      return renderToStaticMarkup(<StoreProvider catalog={catalog}><Shop page={new URL(path,'https://store.example/')}/></StoreProvider>)
    }
    export function admin(orders){
      return renderToStaticMarkup(<>
        <Orders orders={orders} filters={{status:'all',text:''}}/>
        <OrderDetail order={orders[0]} controls={{busy:false}}/>
      </>)
    }
    export function analytics(catalog,orders){
      return renderToStaticMarkup(<Reports catalog={catalog} orders={orders}/>)
    }
  `,
  },
  platform: 'node',
  bundle: true,
  format: 'esm',
  packages: 'external',
  jsx: 'automatic',
  loader: { '.css': 'empty' },
  outfile,
})
globalThis.document = { documentElement: { dataset: {} } }
const entries = new Map()
globalThis.localStorage = { getItem: (k) => entries.get(k) ?? null, setItem: (k, v) => entries.set(k, v) }
globalThis.window = {}
const { render, admin, installDemo, analytics, saveReportView } = await import(pathToFileURL(outfile))
const line = { productId: '1', option: '구름 버전', price: 22800, quantity: 2 }
const order = {
  name: '테스트',
  phone: '010-0000-0000',
  address: '가상시 테스트로 000',
  note: '샘플',
  requestId: 'test-order-1',
  items: [line],
}

test('catalog has 100 distinct products with photos, prices and descriptions in ten categories', () => {
  const { categories, products } = catalog
  assert.equal(products.length, 100)
  assert.equal(new Set(products.map((p) => p.id)).size, 100)
  assert.equal(new Set(products.map((p) => p.images[0])).size, 100)
  const counts = categories.map((c) => products.filter((p) => p.categoryId === c.id).length)
  assert.deepEqual(counts, [30, 15, 8, 10, 8, 8, 6, 5, 5, 5])
  for (const p of products) {
    assert(p.visible && p.name.trim() && p.artist.trim() && p.description.trim())
    assert(Number.isSafeInteger(p.price) && p.price > 0)
    assert(p.images.length > 0)
    for (const img of p.images) assert(existsSync(root + '/public' + img), img)
  }
  assert.equal(render(catalog, '/catalog').match(/<article /g).length, 100)
})

test('seed preserves original product galleries, prices and availability', () => {
  const prices = [22800, 25900, 16500, 42000, 12000, 18900, 14500, 32000]
  for (const [idx, amount] of prices.entries()) {
    const id = String(idx + 1),
      product = catalog.products.find((p) => p.id === id)
    assert.equal(product.price, amount)
    assert(product.images.includes('/media/p' + id + '.webp'))
    assert.equal(product.available, id !== '7')
  }
})

test('cover has separate mobile art, accessible slide controls and matching collection', () => {
  const html = render(catalog, '/')
  assert.match(html, /rush-mobile.webp/)
  assert.match(html, /aria-label="Pink Rush"/)
  assert.match(html, /aria-label="다음 배너"/)
  assert.equal(html.match(/<article /g).length, 10)
  const older = { ...catalog, products: catalog.products.filter((p) => p.id !== '9') }
  assert.match(render(older, '/'), /aria-label="VOLT"/)
})

test('homepage opens with BLACKPINK and each featured group links to its own product', () => {
  const store = JSON.parse(readFileSync(resolve(root, 'server/seed.json'), 'utf8'))
  for (const current of [...store.settings.banners]) {
    const hero = render(store, '/').split('</section>')[0]
    assert(hero.includes('aria-label="' + current.title + '"'))
    assert(hero.includes('href="/product/' + current.productId + '"'))
    assert.match(hero, /srcSet="\/media\/hero\/[a-z-]+-mobile\.jpg"/i)
    assert.match(hero, /aria-label="배너 자동 재생"/)
    assert.doesNotMatch(hero, /Inst\. Demo/)
    store.settings.banners.push(store.settings.banners.shift())
  }
})

test('artist search ignores accents and filters by category', () => {
  const html = render(catalog, '/catalog?q=lunea&category=1')
  assert.equal(html.match(/<article /g).length, 3)
  assert.match(html, /Prism 스페셜 EP/)
  assert.match(html, /Pink Rush 미니 4집/)
  assert.match(html, /Blue Hour 미니 3집/)
  assert.doesNotMatch(html, /Blue Hour 포토카드 세트/)
  assert.match(render(catalog, '/catalog?q=nonexistent'), /조건에 맞는 상품이 없어요/)
})

test('legacy cart and favorites still resolve in the new catalog', () => {
  entries.clear()
  entries.set('ONBEATcart', JSON.stringify([{ id: 1, qty: 2, option: line.option }]))
  entries.set('ONBEATlikes', '[1]')
  const html = render(catalog, '/cart')
  assert.match(html, /45,600원/)
  assert.match(html, /구름 버전/)
  assert.match(html, /src="\/media\/p1\.webp" alt="Blue Hour 미니 3집 · 구름 버전"/)
  const versionPath = '/product/1?' + new URLSearchParams({ version: line.option })
  assert(html.includes('href="' + versionPath + '"'))
  assert(render(catalog, versionPath).includes('alt="Blue Hour 미니 3집 · 구름 버전"'))
  assert.match(html, /href="\/checkout"/)
  assert.equal(render(catalog, '/wishlist').match(/<article /g).length, 1)
  entries.clear()
})

test('checkout requires confirmation of a price change and blocks sold-out stock', () => {
  entries.set('ONBEAT.v2.cart', JSON.stringify([{ ...line, price: 20000 }]))
  assert.match(render(catalog, '/cart'), /변경된 가격 적용/)
  assert.doesNotMatch(render(catalog, '/cart'), /href="\/checkout"/)
  entries.set('ONBEAT.v2.cart', JSON.stringify([{ ...line, productId: '7', price: 14500, option: '' }]))
  assert.match(render(catalog, '/checkout'), /현재 구매할 수 없습니다/)
  assert.match(render(catalog, '/product/7'), /<button class="btn" disabled="">.*?품절<\/button>/)
  entries.clear()
})

test('guest checkout collects only contact, address and an optional note', () => {
  entries.set('ONBEAT.v2.cart', JSON.stringify([line]))
  const html = render(catalog, '/checkout')
  for (const name of ['name', 'phone', 'address', 'note']) assert(html.includes('name="' + name + '"'))
  assert.doesNotMatch(html, /cc-number|cardNumber|password/)
  assert.match(html, /45,600원/)
  entries.clear()
})

test('Analytics restores its date range, metric, ranking and page from the original history entry', (t) => {
  const localHistory = { state: { adminPosition: 3 }, replaceState(state) { this.state = state } }
  globalThis.history = localHistory
  t.after(() => { delete globalThis.history })
  const orders = Array.from({ length: 11 }, (_, i) => ({
    createdAt: '2026-12-15T03:00:00Z', status: 'completed', total: 1000, phone: '010',
    items: [{ productId: String(i), artist: 'Artist ' + i, quantity: 1, price: 1000 }],
  }))
  const period = { range: 'custom', from: '2026-12-03', until: '2026-12-16' }
  saveReportView({ period })
  saveReportView({ metric: 'sum' })
  saveReportView({ group: 'artist', page: 2 })
  saveReportView({ scroll: 142 })
  const original = localHistory.state
  assert.equal(original.adminPosition, 3)
  assert.equal(original.report.scroll, 142)
  localHistory.state = { adminPosition: 4 }
  assert.match(analytics(catalog, orders), /selected="">Last 7 days/)
  localHistory.state = original
  const restored = analytics(catalog, orders)
  assert.match(restored, /selected="">Custom/)
  assert.match(restored, /value="2026-12-03"/)
  assert.match(restored, /value="2026-12-16"/)
  assert.match(restored, /aria-pressed="true">Revenue/)
  assert.match(restored, /View orders for 2026-12-15 · ₩11,000/)
  assert.match(restored, /selected="">By artist/)
  assert.match(restored, /aria-current="page">2/)
})

test('offline preview creates a single receipt that the authenticated admin can view and update', async () => {
  installDemo(catalog)
  const call = (path, method = 'GET', data) =>
    window.fetch('/api/' + path, { method, body: JSON.stringify(data) })
  assert.equal((await call('admin/orders')).status, 401)
  const one = await (await call('orders', 'POST', order)).json()
  const two = await (await call('orders', 'POST', order)).json()
  assert.equal(one.total, 45600)
  assert.deepEqual(one, two)
  assert.match(one.id, /^OB-[0-9A-F]{12}$/)
  await call('admin/login', 'POST', { username: 'admin', password: 'onbeat-demo' })
  const { orders } = await (await call('admin/orders')).json()
  assert.equal(orders.length, 1)
  assert.equal(orders[0].items[0].image, '/media/p1.webp')
  const html = admin(orders)
  assert(html.includes(one.id))
  assert.match(html, /₩45,600/)
  assert.match(html, /Order history/)
  assert.match(html, /Shipping details/)
  assert.match(html, /구름 버전/)
  const updated = await (await call('admin/orders/' + one.id, 'PATCH', { status: 'confirmed' })).json()
  assert.equal(updated.status, 'confirmed')
  await call('admin/logout', 'POST')
  assert.equal((await call('admin/orders')).status, 401)
})

test('offline admin curates the same storefront and keeps order history private', async () => {
  installDemo(catalog)
  const call = (path, method = 'GET', data) =>
    window.fetch('/api/' + path, { method, body: JSON.stringify(data) })
  const settings = { notice: '스토어 공지', delivery: '배송 안내', featuredIds: ['2'], bannerIds: ['2'] }
  const body = { action: 'settings', settings }
  assert.equal((await call('admin/catalog', 'PATCH', body)).status, 401)
  await call('admin/login', 'POST', { username: 'admin', password: 'onbeat-demo' })
  const updated = await (await call('admin/catalog', 'PATCH', body)).json()
  assert.deepEqual(updated.settings, settings)
  assert.ok(!('orders' in updated))
  const store = await (await call('catalog')).json()
  const page = render(store, '/')
  assert.match(page, /스토어 공지/)
  assert.match(page, /AXIS — VOLT/)
  assert.doesNotMatch(page, /Pink Rush 배너/)
  assert.match(render(store, '/product/1'), /배송 안내/)
  await call('admin/catalog', 'PATCH', { action: 'hide', ids: ['2'] })
  const filtered = await (await call('catalog')).json()
  assert.deepEqual(filtered.settings.featuredIds, [])
  assert.deepEqual(filtered.settings.bannerIds, [])
  assert.ok(!('orders' in filtered))
  await call('admin/logout', 'POST')
})

test('live collection shows source artwork, operator confirmation and edition-specific checkout', () => {
  const live = JSON.parse(readFileSync(resolve(root, 'server/seed.json'), 'utf8'))
  const p = live.products[0]
  const html = render(live, '/')
  assert.match(html, /MAXIDENT/)
  assert.doesNotMatch(html, /Pink Rush|Inst\. Demo/)
  assert.equal(render(live, '/catalog').match(/<article /g).length, 400)
  assert.equal(render(live, '/catalog?category=1').match(/<article /g).length, 120)
  const detail = render(live, '/product/' + p.id)
  assert.match(detail, /주문 후 재고 확인/)
  assert.match(detail, /T-CRUSH 버전/)
  entries.clear()
  entries.set('ONBEAT.v2.cart', JSON.stringify([{ productId: p.id, quantity: 2, price: p.price, option: p.options[1] }]))
  const checkout = render(live, '/checkout')
  assert(checkout.includes(p.images[1]) && checkout.includes(p.options[1]) && checkout.includes(live.settings.delivery))
  entries.clear()
})
