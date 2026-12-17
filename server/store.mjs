import { canUpgrade } from './catalog-upgrade.mjs'
import { createHash, randomBytes, randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { checkStock, inventoryChange, reserve } from '../src/inventory.ts'
import { changeCatalog, reviseOrder } from '../src/management.ts'
import { publicCatalog } from '../src/display.ts'
import { inheritCovers, upgradeSeedCovers, variantCover } from '../src/variantCover.ts'
import { check } from './http.mjs'
import { categoryName, imageExtension, orderInput, productInput } from './validation.mjs'

const hash = (value) => createHash('sha256').update(value).digest('hex')
const unpackOrder = (row) => ({ ...JSON.parse(row.snapshot), status: row.status })

function transaction(db, run) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const result = run()
    db.exec('COMMIT')
    return result
  } catch (error) {
    db.exec('ROLLBACK')
    throw error
  }
}

export function openStore(directory, seedPath) {
  mkdirSync(directory, { recursive: true, mode: 0o700 })
  const db = new DatabaseSync(join(directory, 'store.sqlite'))
  db.exec(`
    PRAGMA journal_mode=WAL;
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=3000;
    CREATE TABLE IF NOT EXISTS store_settings (
      id INTEGER PRIMARY KEY CHECK(id=1), body TEXT NOT NULL CHECK(json_valid(body))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY, name TEXT NOT NULL, position INTEGER NOT NULL
    ) STRICT;
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY, body TEXT NOT NULL CHECK(json_valid(body)),
      category TEXT GENERATED ALWAYS AS (json_extract(body, '$.categoryId')) REFERENCES categories(id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY, request_key TEXT UNIQUE NOT NULL, fingerprint TEXT NOT NULL,
      snapshot TEXT NOT NULL CHECK(json_valid(snapshot)),
      status TEXT NOT NULL DEFAULT 'new' CHECK(status IN ('new', 'confirmed', 'completed', 'cancelled'))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS uploads (
      url TEXT PRIMARY KEY, content_type TEXT NOT NULL, data BLOB NOT NULL
    ) STRICT;
  `)
  transaction(db, () => {
    const seed = JSON.parse(readFileSync(seedPath, 'utf8'))
    const existing = db.prepare('SELECT id, name FROM categories ORDER BY position').all()
    if (existing.length && seed.products.length === 400 && !db.prepare('SELECT id FROM store_settings').get()) {
      const products = db.prepare('SELECT body FROM products ORDER BY rowid DESC').all().map(r => JSON.parse(r.body))
      if (canUpgrade({ categories: existing, products }, seed)) {
        db.exec('CREATE TABLE IF NOT EXISTS demo_backup_20261218 AS SELECT * FROM products ORDER BY rowid')
        db.exec('DELETE FROM products')
        const insert = db.prepare('INSERT INTO products(id,body) VALUES (?,?)')
        for (const p of seed.products.toReversed()) insert.run(p.id, JSON.stringify(p))
        if (seed.settings) db.prepare('INSERT INTO store_settings(id,body) VALUES(1,?)').run(JSON.stringify(seed.settings))
        return
      }
    }
    if (existing.length) {
      const select = db.prepare('SELECT body FROM products WHERE id = ?')
      const update = db.prepare('UPDATE products SET body = ? WHERE id = ?')
      for (const source of seed.products.filter((p) => p.optionCoverIndexes)) {
        const row = select.get(source.id)
        if (!row) continue
        const current = JSON.parse(row.body)
        const upgraded = upgradeSeedCovers(current, source)
        if (upgraded !== current) update.run(JSON.stringify(upgraded), current.id)
      }
      return
    }
    const category = db.prepare('INSERT INTO categories(id, name, position) VALUES (?,?,?)')
    const product = db.prepare('INSERT INTO products(id, body) VALUES (?,?)')
    if (seed.settings) db.prepare('INSERT INTO store_settings(id,body) VALUES(1,?)').run(JSON.stringify(seed.settings))
    seed.categories.forEach(({ id, name }, i) => category.run(id, name, i))
    seed.products.reverse().forEach((p) => product.run(p.id, JSON.stringify(p)))
  })

  const categories = () => db.prepare('SELECT id, name FROM categories ORDER BY position').all()
  const getProduct = (id) => {
    const row = db.prepare('SELECT body FROM products WHERE id = ?').get(id)
    return row && JSON.parse(row.body)
  }
  const saveStock = (changes) => {
    const write = db.prepare('UPDATE products SET body=? WHERE id=?')
    for (const p of changes) write.run(JSON.stringify(p), p.id)
  }
  const uniqueNames = (list) => {
    const names = list.map((c) => c.name.normalize('NFKC').toLowerCase())
    check(new Set(names).size === names.length, '이미 등록된 카테고리 이름입니다.', 409)
  }

  return {
    close() {
      db.close()
    },
    catalog(admin = false) {
      const products = db
        .prepare('SELECT body FROM products ORDER BY rowid DESC')
        .all()
        .map((row) => JSON.parse(row.body))
      const row = db.prepare('SELECT body FROM store_settings WHERE id=1').get()
      const catalog = { categories: categories(), products, ...(row && { settings: JSON.parse(row.body) }) }
      return admin ? catalog : publicCatalog(catalog)
    },
    editCatalog(body) {
      return transaction(db, () => {
        const current = this.catalog(true)
        const next = changeCatalog(current, body)
        if (body.action === 'banners') {
          const exists = db.prepare('SELECT 1 FROM uploads WHERE url=?')
          for (const { image, mobile } of next.settings.banners)
            for (const src of [image, mobile]) if (src) check(exists.get(src), '등록되지 않은 이미지입니다.')
        }
        if (body.action === 'removeCategory') {
          db.prepare('DELETE FROM categories WHERE id=?').run(body.id)
        } else if (body.action === 'remove') {
          db.prepare('DELETE FROM products WHERE id=?').run(body.ids[0])
        } else if (next.products !== current.products) {
          const update = db.prepare('UPDATE products SET body=? WHERE id=?')
          next.products.forEach((p, i) => {
            if (p !== current.products[i]) update.run(JSON.stringify(p), p.id)
          })
        }
        if (next.settings !== current.settings) {
          db.prepare('INSERT OR REPLACE INTO store_settings(id, body) VALUES(1,?)').run(JSON.stringify(next.settings))
        }
        return next
      })
    },
    addCategory(body) {
      const category = { id: randomUUID(), name: categoryName(body.name) }
      uniqueNames([...categories(), category])
      db.prepare(
        'INSERT INTO categories(id, name, position) SELECT ?, ?, COALESCE(MIN(position),0)-1 FROM categories',
      ).run(category.id, category.name)
      return category
    },
    changeCategories(body) {
      return transaction(db, () => {
        const ids = new Set(categories().map((c) => c.id))
        const entries = body.categories
        check(
          Array.isArray(entries) && entries.length === ids.size,
          '카테고리 목록을 새로고침해 주세요.',
          409,
        )
        const list = entries.map((c) => {
          check(ids.delete(c?.id), '카테고리 구성을 확인해 주세요.', 409)
          return { id: c.id, name: categoryName(c.name) }
        })
        uniqueNames(list)
        const update = db.prepare('UPDATE categories SET name = ?, position = ? WHERE id = ?')
        list.forEach((c, i) => update.run(c.name, i, c.id))
        return { categories: list }
      })
    },
    saveProduct(body, id) {
      if (id) checkStock(body, getProduct(id))
      const product = inheritCovers(productInput(body, id ?? randomUUID()), id && getProduct(id))
      check(
        categories().some((c) => c.id === product.categoryId),
        '카테고리를 다시 선택해 주세요.',
        409,
      )
      const exists = db.prepare('SELECT 1 FROM uploads WHERE url = ?')
      for (const src of product.images) {
        if (src.startsWith('/uploads/')) check(exists.get(src), '등록되지 않은 이미지입니다.')
      }
      const data = JSON.stringify(product)
      if (id) {
        const result = db.prepare('UPDATE products SET body = ? WHERE id = ?').run(data, id)
        check(result.changes, '상품을 찾을 수 없습니다.', 404)
      } else {
        db.prepare('INSERT INTO products(id, body) VALUES (?,?)').run(product.id, data)
      }
      return product
    },
    saveImage(data, type) {
      const extension = imageExtension(data, type)
      const url = '/uploads/' + hash(data) + '.' + extension
      db.prepare('INSERT OR IGNORE INTO uploads(url, content_type, data) VALUES (?,?,?)').run(url, type, data)
      return { url }
    },
    image(url) {
      const file = db.prepare('SELECT content_type, data FROM uploads WHERE url = ?').get(url)
      check(file, '이미지를 찾을 수 없습니다.', 404)
      return file
    },
    createOrder(body) {
      const input = orderInput(body)
      const key = hash(body.requestId)
      const fingerprint = hash(JSON.stringify(input))
      // One transaction covers the replay check, catalog snapshot and insert.
      return transaction(db, () => {
        const previous = db.prepare('SELECT fingerprint, snapshot FROM orders WHERE request_key = ?').get(key)
        if (previous) {
          check(previous.fingerprint === fingerprint, '주문 내용이 변경되었습니다. 새로 주문해 주세요.', 409)
          const { id, total } = JSON.parse(previous.snapshot)
          return { id, total }
        }
        const items = input.items.map((line) => {
          const p = getProduct(line.productId)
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
        const total = items.reduce((sum, item) => sum + item.price * item.quantity, 0)
        const id = 'OB-' + randomBytes(6).toString('hex').toUpperCase()
        const changes = reserve(this.catalog(true).products, items)
        saveStock(changes)
        const snapshot = { ...input, items, total, id, createdAt: new Date().toISOString(),
          reserved: changes.map((p) => p.id) }
        db.prepare('INSERT INTO orders(id, request_key, fingerprint, snapshot) VALUES (?,?,?,?)').run(
          id,
          key,
          fingerprint,
          JSON.stringify(snapshot),
        )
        return { id, total }
      })
    },
    listOrders() {
      return {
        orders: db.prepare('SELECT snapshot, status FROM orders ORDER BY rowid DESC').all().map(unpackOrder),
      }
    },
    updateOrder(id, body) {
      return transaction(db, () => {
        const row = db.prepare('SELECT snapshot,status FROM orders WHERE id=?').get(id)
        check(row, '주문을 찾을 수 없습니다.', 404)
        const order = unpackOrder(row)
        const next = reviseOrder(order, body)
        if (next === order) return order
        const changes = inventoryChange(this.catalog(true).products, order, next.status)
        if (order.status === 'cancelled') next.reserved = changes.map((p) => p.id)
        saveStock(changes)
        db.prepare('UPDATE orders SET status=?,snapshot=? WHERE id=?').run(next.status, JSON.stringify(next), id)
        return next
      })
    },
  }
}
