import assert from 'node:assert/strict'
import { test } from 'node:test'
import { readFileSync, existsSync } from 'node:fs'
import { build } from 'esbuild'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { mkdtempSync, rmSync } from 'node:fs'
import { after } from 'node:test'

const root = resolve(import.meta.dirname, '..')
const catalog = JSON.parse(readFileSync(resolve(root, 'server/seed.json'), 'utf8'))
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
const { render, admin, installDemo } = await import(pathToFileURL(outfile))
const line = { productId: '1', option: '구름 버전', price: 22800, quantity: 2 }
const order = {
  name: '테스트',
  phone: '010-0000-0000',
  address: '가상시 테스트로 000',
  note: '샘플',
  requestId: 'test-order-1',
  items: [line],
}

test('seed preserves original products, gallery and four categories; every image exists', () => {
  assert.equal(catalog.categories.length, 4)
  const prices = [22800, 25900, 16500, 42000, 12000, 18900, 14500, 32000]
  for (const [idx, amount] of prices.entries()) {
    const id = String(idx + 1),
      product = catalog.products.find((p) => p.id === id)
    assert.equal(product.price, amount)
    assert(product.images.includes('/media/p' + id + '.webp'))
    assert.equal(product.available, id !== '7')
  }
  for (const p of catalog.products)
    for (const img of p.images) assert(existsSync(root + '/public' + img), img)
})

test('cover has separate mobile art, accessible slide controls and matching collection', () => {
  const html = render(catalog, '/')
  assert.match(html, /rush-mobile.webp/)
  assert.match(html, /aria-label="Pink Rush"/)
  assert.match(html, /aria-label="다음 배너"/)
  assert.equal(html.match(/<article /g).length, 9)
  const older = { ...catalog, products: catalog.products.filter((p) => p.id !== '9') }
  assert.match(render(older, '/'), /aria-label="VOLT"/)
})

test('artist search ignores accents and filters by category', () => {
  const html = render(catalog, '/catalog?q=lunea&category=1')
  assert.equal(html.match(/<article /g).length, 2)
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
  const html = admin(orders)
  assert(html.includes(one.id))
  assert.match(html, /45,600원/)
  assert.match(html, /구름 버전/)
  const updated = await (await call('admin/orders/' + one.id, 'PATCH', { status: 'confirmed' })).json()
  assert.equal(updated.status, 'confirmed')
  await call('admin/logout', 'POST')
  assert.equal((await call('admin/orders')).status, 401)
})
