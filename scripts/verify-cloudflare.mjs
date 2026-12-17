import { canUpgrade } from '../server/catalog-upgrade.mjs'
import seed from '../server/seed.json' with { type: 'json' }
import assert from 'node:assert/strict'
import { setTimeout as wait } from 'node:timers/promises'

const origin = 'https://onbeat.oybekbakhodirov4.workers.dev'
const sha = process.env.GITHUB_SHA
assert.match(sha, /^[0-9a-f]{40}$/)

function request(path, method = 'GET') {
  return fetch(origin + path, { method, redirect: 'error', signal: AbortSignal.timeout(10_000) })
}

// Allow for propagation before checking the public API on the new release.
for (let attempt = 1; attempt <= 12; attempt++) {
  const home = await request('/?deploy=' + sha, 'HEAD')
  if (home.ok && home.headers.get('x-onbeat-commit') === sha) break
  if (attempt === 12) throw new Error('Live homepage does not match ' + sha)
  await wait(5000)
}

const catalog = await request('/api/catalog')
assert.equal(catalog.status, 200)
const live = await catalog.json()
const { products, categories } = live
assert(!canUpgrade({ categories, products, settings: live.settings }, seed), 'Untouched demo catalog still active')

assert.ok(Array.isArray(products) && Array.isArray(categories))
const categoryIds = new Set(categories.map(c => c.id))
assert.equal(new Set(products.map(p => p.id)).size, products.length)
for (const p of products) {
  assert(categoryIds.has(p.categoryId) && p.visible && p.images.length && p.price > 0)
}
const sample = products.find(p => p.images[0].startsWith('/media/releases/'))
if (sample) {
  const asset = await request(sample.images[0], 'HEAD')
  assert.equal(asset.status, 200)
  assert.match(asset.headers.get('content-type'), /^image\//)
}
const orders = await request('/api/admin/orders')
assert.equal(orders.status, 401)
console.log('Live commit %s, %d products, %d categories, anonymous orders access denied', sha, products.length, categories.length)
