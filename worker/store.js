import { canUpgrade } from '../server/catalog-upgrade.mjs'
import { inheritCovers, upgradeSeedCovers, variantCover } from '../src/variantCover.ts'
import { check } from '../server/errors.mjs'
import { applyStock, checkStock, inventoryChange, reserve } from '../src/inventory.ts'
import { changeCatalog, reviseOrder } from '../src/management.ts'
import { categoryName, orderInput, productInput } from '../server/validation.mjs'
import { hash } from './http.js'

// Keep the original Sites schema, preserve owner edits and handle first-generation D1 rows.
function normalize(data, seed) {
  const originals = new Map(seed.products.map((p) => [p.id, p]))
  const categories = data.categories.map((c) => ({ id: String(c.id), name: c.name }))
  const products = data.products.map((p) => {
    if (typeof p.id === 'string' && p.categoryId != null) return upgradeSeedCovers(p, originals.get(p.id))
    const { id, category, title, enabled, ...rest } = p
    const product = { ...rest, id: String(id), categoryId: String(category), name: title, visible: enabled }
    return upgradeSeedCovers(product, originals.get(product.id))
  })
  return { categories, products, ...(data.settings && { settings: data.settings }) }
}

export async function load(db, seed) {
  const select = () => db.prepare('SELECT revision, payload FROM catalog WHERE id=1').first()
  let row = await select()
  if (!row) {
    await db
      .prepare('INSERT OR IGNORE INTO catalog(id,revision,payload) VALUES(1,1,?)')
      .bind(JSON.stringify(seed))
      .run()
    row = await select()
  }
  const catalog = normalize(JSON.parse(row.payload), seed)
  if (!canUpgrade(catalog, seed)) return { revision: row.revision, catalog }

  // Keep an exact D1 backup under a reserved ID. The compare-and-swap and
  // backup commit together, so concurrent first requests cannot lose edits.
  await db.batch([
    db.prepare(`INSERT INTO catalog(id,revision,payload)
      SELECT -20261218,revision,payload FROM catalog WHERE id=1 AND revision=?
      ON CONFLICT(id) DO NOTHING`).bind(row.revision),
    db.prepare(`UPDATE catalog SET payload=?, revision=revision+1 WHERE id=1 AND revision=?
      AND EXISTS (SELECT 1 FROM catalog b WHERE b.id=-20261218 AND b.payload=catalog.payload)`)
      .bind(JSON.stringify(seed), row.revision),
  ])
  row = await select()
  return { revision: row.revision, catalog: normalize(JSON.parse(row.payload), seed) }
}

export const uploadedPath = /^\/uploads\/[a-f0-9-]{36}\.(png|jpg|webp)$/

export async function edit(env, seed, assets, route, id, body) {
  const { catalog, revision } = await load(env.DB, seed)
  const { categories, products } = catalog
  let result
  if (route === 'catalog') {
    result = changeCatalog(catalog, body)
    if (body.action === 'banners') {
      const paths = new Set(result.settings.banners.flatMap((b) => [b.image, b.mobile]).filter(Boolean))
      for (const src of paths)
        check(uploadedPath.test(src) && await env.BUCKET.head(src.slice(9)), '등록되지 않은 이미지입니다.')
    }
  } else if (route === 'products') {
    const index = products.findIndex((p) => p.id === id)
    check(!id || index !== -1, '상품을 찾을 수 없습니다.', 404)
    if (id) checkStock(body, products[index])
    const p = inheritCovers(productInput(body, id || crypto.randomUUID()), products[index])
    check(
      categories.some((c) => c.id === p.categoryId),
      '카테고리를 다시 선택해 주세요.',
      409,
    )
    for (const src of p.images) {
      if (src.startsWith('/media/') && Object.hasOwn(assets, src)) continue
      check(uploadedPath.test(src) && (await env.BUCKET.head(src.slice(9))), '등록되지 않은 이미지입니다.')
    }
    if (id) products[index] = p
    else products.unshift(p)
    result = p
  } else {
    if (route === 'add') {
      result = { id: crypto.randomUUID(), name: categoryName(body.name) }
      categories.unshift(result)
    } else {
      const ids = new Set(categories.map((c) => c.id))
      check(
        Array.isArray(body.categories) && body.categories.length === ids.size,
        '카테고리 목록을 새로고침해 주세요.',
        409,
      )
      catalog.categories = body.categories.map((c) => {
        check(ids.delete(c?.id), '카테고리 구성을 확인해 주세요.', 409)
        return { id: c.id, name: categoryName(c.name) }
      })
      result = { categories: catalog.categories }
    }
    const names = catalog.categories.map((c) => c.name.normalize('NFKC').toLowerCase())
    check(new Set(names).size === names.length, '이미 등록된 카테고리 이름입니다.', 409)
  }
  const saved = await env.DB.prepare(
    'UPDATE catalog SET payload=?, revision=revision+1 WHERE id=1 AND revision=?',
  )
    .bind(JSON.stringify(route === 'catalog' ? result : catalog), revision)
    .run()
  check(saved.meta.changes === 1, '카탈로그가 변경되었습니다. 새로고침해 주세요.', 409)
  return result
}

export function unpack({ ref, created, status, snapshot }) {
  const o = JSON.parse(snapshot)
  const items = o.items.map((line) =>
    line.productId
      ? line
      : {
          productId: String(line.id),
          quantity: line.qty,
          name: line.title,
          artist: line.artist,
          price: line.price,
          image: line.image,
          option: line.option || '',
        },
  )
  return {
    id: ref,
    createdAt: new Date(created).toISOString(),
    status,
    name: o.name,
    phone: o.phone,
    address: o.address,
    note: o.note ?? o.comment ?? '',
    history: o.history,
    reserved: o.reserved,
    memo: o.memo,
    carrier: o.carrier,
    tracking: o.tracking,
    total: o.total ?? o.subtotal,
    items,
  }
}

export async function createOrder(db, seed, body) {
  const input = orderInput(body)
  const key = await hash(body.requestId)
  const fingerprint = await hash(JSON.stringify(input))
  const lookup = () =>
    db.prepare('SELECT ref, fingerprint, snapshot FROM orders WHERE token=?').bind(key).first()
  const receipt = (row) => {
    check(row, '상품 정보가 변경되었습니다. 장바구니를 확인해 주세요.', 409)
    check(row.fingerprint === fingerprint, '주문 내용이 변경되었습니다. 새로 주문해 주세요.', 409)
    const saved = JSON.parse(row.snapshot)
    return { id: row.ref, total: saved.total ?? saved.subtotal }
  }
  const prior = await lookup()
  if (prior) return receipt(prior)
  const { catalog, revision } = await load(db, seed)
  const items = input.items.map((line) => {
    const p = catalog.products.find((p) => p.id === line.productId)
    check(p?.visible && p.available, '판매가 종료된 상품이 있습니다. 장바구니를 확인해 주세요.', 409)
    check(p.price === line.price, '상품 가격이 변경되었습니다. 장바구니를 확인해 주세요.', 409)
    check(
      p.options.length ? p.options.includes(line.option) : !line.option,
      '상품 옵션을 다시 선택해 주세요.',
      409,
    )
    const image = variantCover(p, line.option) ?? p.images[0]
    return { ...line, price: p.price, name: p.name, artist: p.artist, image }
  })
  const total = items.reduce((sum, line) => sum + line.price * line.quantity, 0)
  const ref = 'OB-' + crypto.randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()
  const changes = reserve(catalog.products, items)
  const snapshot = JSON.stringify({ ...input, items, total, reserved: changes.map((p) => p.id) })
  const insert = db.prepare(
    `INSERT INTO orders(ref,token,fingerprint,created,snapshot)
    SELECT ?,?,?,?,? FROM catalog WHERE id=1 AND revision=? ON CONFLICT(token) DO NOTHING`,
  ).bind(ref, key, fingerprint, Date.now(), snapshot, revision)
  if (changes.length) {
    await db.batch([insert, stockStatement(db, catalog, revision, changes, ref, snapshot)])
  } else await insert.run()
  return receipt(await lookup())
}

// D1 batches commit together. A failed conditional write or a duplicate token must not move stock.
function stockStatement(db, catalog, revision, changes, ref, snapshot) {
  const next = { ...catalog, products: applyStock(catalog.products, changes) }
  return db.prepare(`UPDATE catalog SET payload=?, revision=revision+1
    WHERE id=1 AND revision=? AND EXISTS (SELECT 1 FROM orders WHERE ref=? AND snapshot=?)`)
    .bind(JSON.stringify(next), revision, ref, snapshot)
}

export async function updateOrder(db, seed, ref, body) {
  const row = await db.prepare('SELECT ref,created,status,snapshot FROM orders WHERE ref=?').bind(ref).first()
  check(row, '주문을 찾을 수 없습니다.', 404)
  const order = unpack(row)
  const next = reviseOrder(order, body)
  if (next === order) return order
  const { catalog, revision } = await load(db, seed)
  const changes = inventoryChange(catalog.products, order, next.status)
  if (order.status === 'cancelled') next.reserved = changes.map((p) => p.id)
  // The unique write ID prevents a concurrent identical edit from applying the stock change twice.
  const snapshot = JSON.stringify({ ...next, writeId: crypto.randomUUID() })
  const update = db.prepare(`UPDATE orders SET status=?,snapshot=? WHERE ref=? AND status=? AND snapshot=?
    AND EXISTS (SELECT 1 FROM catalog WHERE id=1 AND revision=?)`)
    .bind(next.status, snapshot, ref, row.status, row.snapshot, revision)
  const result = changes.length
    ? (await db.batch([update, stockStatement(db, catalog, revision, changes, ref, snapshot)]))[0]
    : await update.run()
  check(result.meta.changes === 1, '주문 또는 재고가 변경되었습니다. 새로고침해 주세요.', 409)
  return next
}
