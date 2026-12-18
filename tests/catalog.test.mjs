import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import seed from '../server/seed.json' with { type: 'json' }
import demo from '../server/archive/demo-100.json' with { type: 'json' }
import sources from '../server/sources.json' with { type: 'json' }
import { openStore } from '../server/store.mjs'
import { productInput } from '../server/validation.mjs'
import { activeBanners, bannerView } from '../src/display.ts'
import { variantCover } from '../src/variantCover.ts'

test('each category has four times its legacy size, distinct products and traceable images/prices', () => {
  const { products, categories } = seed
  assert.deepEqual(categories, demo.categories)
  assert.equal(products.length, 400)
  for (const c of categories) {
    const count = (items) => items.filter((p) => p.categoryId === c.id).length
    assert.equal(count(products), 4 * count(demo.products))
  }
  assert.equal(new Set(products.map(p => p.artist + ' · ' + p.name)).size, products.length)
  assert.equal(new Set(products.map(p => p.id)).size, products.length)
  assert.equal(Object.keys(sources.products).length, products.length)
  const seen = new Set()
  for (const p of products) {
    assert.deepEqual(productInput(p, p.id), p)
    assert(p.visible && p.available && p.description.trim() && p.edition && p.releaseDate)
    assert(!demo.products.some(d => d.id === p.id))
    const listing = sources.products[p.id]
    const hashes = new Set()
    for (const item of listing) {
      assert.match(item.product, /^https:\/\/www\.kpopalbums\.com\/products\//)
      assert.match(item.image, /^https:\/\/cdn\.shopify\.com\//)
      const cents = Math.round(Number(item.usd) * 100)
      const won = cents * sources.krwPerUSD * (100 + sources.markupPercent) / 10000
      assert.equal(Math.ceil(won / sources.roundUpKRW) * sources.roundUpKRW, p.price)
      hashes.add(item.sha256)
    }
    assert.equal(hashes.size, p.images.length)
    for (const path of p.images) {
      const data = readFileSync(new URL('../public' + path, import.meta.url))
      const digest = createHash('sha256').update(data).digest('hex')
      assert(!seen.has(digest) && hashes.delete(digest), path)
      seen.add(digest)
    }
    if (p.optionCoverIndexes) p.options.forEach((o, i) => assert.equal(variantCover(p, o), p.images[i]))
  }
  assert(products.some(p => p.price >= 200000))
  assert(products.some(p => p.price < 10000))
  assert.throws(() => productInput({ ...products[0], releaseDate: '2026-02-29' }, 'id'))
})

test('artist banners use distinct local photo pairs and respect admin overrides and availability', () => {
  const banners = activeBanners(seed)
  assert.deepEqual(banners.map(b => b.artist), ['BLACKPINK', 'BTS', 'TWICE', 'Stray Kids', 'IVE', 'ENHYPEN'])
  assert.deepEqual(banners.map(b => b.id), seed.settings.bannerIds)
  const hashes = new Set()
  for (const b of banners) {
    assert.equal(b.art, 'artist-hero')
    assert.equal(b.useCover, false)
    assert.equal(b.compact, false)
    assert.equal(b.album, b.artist !== 'BLACKPINK')
    for (const path of [b.mobile, b.image]) {
      assert.match(path, /^\/media\/hero\/[a-z-]+\.jpg$/)
      const data = readFileSync(new URL('../public' + path, import.meta.url))
      assert.equal(data.readUInt16BE(0), 0xffd8)
      hashes.add(createHash('sha256').update(data).digest('hex'))
    }
  }
  assert.equal(hashes.size, 12)
  const [first] = seed.settings.banners
  const product = seed.products.find(p => p.id === first.productId)
  const customized = bannerView({ ...first, image: '/uploads/custom.jpg' }, product)
  assert.equal(customized.image, '/uploads/custom.jpg')
  assert.equal(customized.art, 'custom')
  assert.equal(customized.mobile, undefined)
  assert.equal(bannerView(first, { ...product, artist: 'Different group' }).useCover, true)
  const changed = structuredClone(seed)
  changed.settings.banners[0].enabled = false
  changed.products.find(p => p.artist === 'BTS' && p.id === banners[1].id).stock = 0
  assert.deepEqual(activeBanners(changed).map(b => b.id), seed.settings.bannerIds.slice(2))
})

test('SQLite upgrades untouched demo data, preserves order snapshots, respects edits and avoids reseeding', t => {
  const dir = mkdtempSync(join(tmpdir(), 'catalog-upgrade-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  function open(file, folder = dir) {
    return openStore(folder, fileURLToPath(new URL('../server/' + file, import.meta.url)))
  }
  const before = open('archive/demo-100.json')
  const p = demo.products[0]
  const request = { requestId: 'demo-checkout', name: 'Test', phone: '00000000', address: 'TEST ONLY',
    items: [{ productId: p.id, quantity: 1, price: p.price, option: p.options[0] }] }
  const receipt = before.createOrder(request)
  before.close()
  const current = open('seed.json')
  assert.deepEqual(JSON.parse(JSON.stringify(current.catalog(true))), seed)
  assert.deepEqual(current.createOrder(request), receipt)
  assert.equal(current.listOrders().orders[0].items[0].name, p.name)
  current.editCatalog({ action: 'hide', ids: [seed.products[0].id] })
  current.close()
  const next = open('seed.json')
  assert.equal(next.catalog().products.length, 399)
  next.close()
  const other = join(dir, 'custom')
  const edited = open('archive/demo-100.json', other)
  edited.editCatalog({ action: 'price', ids: [p.id], price: 85000 })
  edited.close()
  const preserved = open('seed.json', other)
  assert.equal(preserved.catalog().products[0].price, 85000)
  preserved.close()
})
