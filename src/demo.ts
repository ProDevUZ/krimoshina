// Imported only by the standalone preview. Nothing here contacts the live store.
import { releaseFields } from './release'
import { inheritCovers, upgradeSeedCovers, validCoverIndexes, variantCover } from './variantCover'
import { HttpError } from '../server/errors.mjs'
import { applyStock, checkStock, inventoryChange, reserve, stockField } from './inventory'
import { changeCatalog, reviseOrder } from './management'
import { publicCatalog } from './display'
import type { CartLine, Catalog, Category, Order, Product } from './types'

interface Snapshot extends Catalog {
  orders: { requestId: string; order: Order }[]
}
type Operation = (data: Snapshot) => Response
const storageKey = 'onbeat.offline.v2'
const sessionKey = storageKey + '.session'
const quotaMessage = '저장 공간이 부족합니다. 이미지 크기를 줄이거나 브라우저 저장 공간을 확보해 주세요.'

function check(ok: unknown, message = '입력 내용을 확인해 주세요.', status = 400): asserts ok {
  if (!ok) throw Response.json({ error: message }, { status })
}

function field(value: unknown, limit: number, required = true) {
  check(typeof value === 'string' && !/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value))
  const result = value.trim()
  check((!required || result.length) && result.length <= limit)
  return result
}

function price(value: unknown): number {
  check(
    typeof value === 'number' && Number.isSafeInteger(value) && value > 0 && value <= 999999999,
    '상품 가격을 확인해 주세요.',
  )
  return value
}

function placeOrder(state: Snapshot, body: Record<string, unknown>) {
  const { requestId } = body
  check(typeof requestId === 'string' && /^[a-zA-Z0-9_.:-]{8,128}$/.test(requestId))
  const customer = {
    name: field(body.name, 60),
    phone: field(body.phone, 24),
    address: field(body.address, 300),
    note: field(body.note ?? '', 500, false),
  }
  check(customer.address.length >= 5, '상세 주소를 5자 이상 입력해 주세요.')
  check(
    /^\+?[\d ()-]+$/.test(customer.phone) && /^\d{8,15}$/.test(customer.phone.replace(/\D/g, '')),
    '올바른 연락처를 입력해 주세요.',
  )
  check(Array.isArray(body.items) && body.items.length && body.items.length <= 100)
  const lines = new Map<string, CartLine>()
  for (const item of body.items) {
    const productId = field(item?.productId, 128)
    const option = field(item.option, 100, false)
    const key = JSON.stringify([productId, option])
    const previous = lines.get(key)
    const amount = price(item.price)
    check(!previous || previous.price === amount, '상품 가격이 변경되었습니다.', 409)
    check(Number.isInteger(item.quantity) && item.quantity > 0)
    const quantity = (previous?.quantity ?? 0) + item.quantity
    check(quantity <= 99, '수량은 상품 옵션별로 1~99개까지 가능합니다.')
    lines.set(key, { productId, option, price: amount, quantity })
  }
  const items = [...lines.values()]
  const saved = state.orders.find((entry) => entry.requestId === requestId)?.order
  if (saved) {
    // Check the original snapshot, even if the product was edited after checkout.
    const previous = saved.items.map(({ productId, option, price, quantity }) => ({
      productId,
      option,
      price,
      quantity,
    }))
    check(
      saved.name === customer.name &&
        saved.phone === customer.phone &&
        saved.address === customer.address &&
        saved.note === customer.note &&
        JSON.stringify(previous) === JSON.stringify(items),
      '주문 내용이 변경되었습니다. 새로 주문해 주세요.',
      409,
    )
    return { id: saved.id, total: saved.total }
  }
  const snapshot = items.map((line) => {
    const p = state.products.find((p) => p.id === line.productId)
    check(p?.visible && p.available, '판매가 종료된 상품이 있습니다. 장바구니를 확인해 주세요.', 409)
    check(p.price === line.price, '상품 가격이 변경되었습니다. 장바구니를 확인해 주세요.', 409)
    check(
      p.options.length ? p.options.includes(line.option) : !line.option,
      '상품 옵션을 다시 선택해 주세요.',
      409,
    )
    const image = variantCover(p, line.option) ?? p.images[0]
    return { ...line, artist: p.artist, name: p.name, image }
  })
  const id = 'OB-' + crypto.randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()
  const total = snapshot.reduce((sum, item) => sum + item.quantity * item.price, 0)
  const changes = reserve(state.products, snapshot)
  state.products = applyStock(state.products, changes)
  const order: Order = {
    reserved: changes.map((p) => p.id),
    ...customer,
    id,
    total,
    items: snapshot,
    status: 'new',
    createdAt: new Date().toISOString(),
  }
  state.orders.unshift({ requestId, order })
  return { id, total }
}

function productInput(
  body: Record<string, unknown>,
  id: string,
  state: Snapshot,
  images: Map<string, string>,
): Product {
  const { visible, available, options } = body
  check(typeof visible === 'boolean' && typeof available === 'boolean')
  check(Array.isArray(options) && options.length <= 50)
  const names = options.map((name) => field(name, 100))
  check(names.length === new Set(names).size, '중복된 옵션을 삭제해 주세요.')
  const categoryId = field(body.categoryId, 128)
  check(
    state.categories.some((c) => c.id === categoryId),
    '카테고리를 다시 선택해 주세요.',
    409,
  )
  check(
    Array.isArray(body.images) && body.images.length && body.images.length <= 6,
    '이미지는 1~6장 등록해 주세요.',
  )
  const photos = body.images.map((src) => {
    check(
      typeof src === 'string' &&
        (images.has(src) || /^data:image\/(?:jpeg|png|webp);base64,[a-z0-9+/]+=*$/i.test(src)),
    )
    return images.get(src) ?? src
  })
  const covers = body.optionCoverIndexes
  check(covers === undefined || validCoverIndexes(covers, names, photos.length), '옵션별 표지 이미지를 확인해 주세요.')
  return {
    id,
    artist: field(body.artist, 80),
    name: field(body.name, 150),
    price: price(body.price),
    description: field(body.description ?? '', 4000, false),
    visible,
    available,
    ...stockField(body.stock),
    ...releaseFields(body),
    categoryId,
    options: names,
    ...(covers !== undefined && { optionCoverIndexes: covers }),
    images: photos,
  }
}

function categories(input: unknown, current: Category[]) {
  const ids = new Set(current.map((c) => c.id))
  check(Array.isArray(input) && input.length === ids.size, '카테고리 목록을 새로고침해 주세요.', 409)
  const list: Category[] = input.map((c) => {
    check(ids.delete(c?.id), '카테고리 구성을 확인해 주세요.', 409)
    return { id: c.id, name: field(c.name, 40) }
  })
  check(
    new Set(list.map((c) => c.name.normalize('NFKC').toLowerCase())).size === list.length,
    '이미 등록된 카테고리 이름입니다.',
    409,
  )
  return list
}

async function imageData(file: Blob) {
  check(file.size > 0 && file.size <= 5 * 1024 * 1024, '이미지는 5MB 이하로 등록해 주세요.', 413)
  const bytes = new Uint8Array(await file.arrayBuffer())
  const start = String.fromCharCode(...bytes.subarray(0, 12))
  check(
    (file.type === 'image/png' && start.startsWith('\x89PNG\r\n\x1a\n')) ||
      (file.type === 'image/jpeg' && start.startsWith('\xff\xd8\xff')) ||
      (file.type === 'image/webp' && start.startsWith('RIFF') && start.endsWith('WEBP')),
    '올바른 JPG, PNG, WebP 파일을 선택해 주세요.',
    415,
  )
  let binary = ''
  for (let i = 0; i < bytes.length; i += 16384) binary += String.fromCharCode(...bytes.subarray(i, i + 16384))
  return 'data:' + file.type + ';base64,' + btoa(binary)
}

// IndexedDB serializes read-modify-write across the customer and admin tabs.
// Some browsers deny storage on file URLs; keep the same behavior in memory.
function database(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(storageKey, 1)
      request.onupgradeneeded = () => request.result.createObjectStore('store')
      request.onsuccess = () => resolve(request.result)
      request.onerror = request.onblocked = () => resolve(null)
    } catch {
      resolve(null)
    }
  })
}

function repository(seed: Snapshot) {
  const opening = database()
  let memory = seed
  let ephemeral = false
  return async function transact(write: boolean, operate: Operation): Promise<Response> {
    const db = await opening
    if (!db) {
      if (!ephemeral) {
        try {
          const saved = localStorage.getItem(storageKey)
          if (saved) memory = JSON.parse(saved)
        } catch {
          ephemeral = true
        }
      }
      const next = write ? structuredClone(memory) : memory
      const result = operate(next)
      if (write) {
        if (!ephemeral) {
          try {
            localStorage.setItem(storageKey, JSON.stringify(next))
          } catch (error) {
            check(!(error instanceof DOMException && error.name === 'QuotaExceededError'), quotaMessage, 507)
            ephemeral = true
          }
        }
        memory = next
      }
      return result
    }
    return new Promise<Response>((resolve, reject) => {
      const tx = db.transaction('store', write ? 'readwrite' : 'readonly')
      const store = tx.objectStore('store')
      const read = store.get('snapshot')
      let result: Response
      tx.oncomplete = () => resolve(result)
      tx.onabort = () => reject(Response.json({ error: quotaMessage }, { status: 507 }))
      read.onsuccess = () => {
        try {
          const data: Snapshot = read.result ?? structuredClone(seed)
          result = operate(data)
          if (write) store.put(data, 'snapshot')
        } catch (error) {
          reject(error)
          tx.abort()
        }
      }
    })
  }
}

export function installDemo(catalog: Catalog): void {
  // Store only stable identifiers for images already bundled with the page.
  const files = new Map<string, string>()
  const refs = new Map<string, string>()
  const products = catalog.products.map((p) => ({
    ...p,
    images: p.images.map((src, index) => {
      const key = 'asset:' + p.id + ':' + index
      files.set(key, src)
      refs.set(src, key)
      return key
    }),
  }))
  const originals = new Map(products.map((p) => [p.id, p]))
  const transact = repository({ products, categories: catalog.categories, settings: catalog.settings, orders: [] })
  const image = (src: string) => files.get(src) ?? src
  const expandProduct = (p: Product) => ({ ...p, images: p.images.map(image) })
  const expandOrder = (o: Order) => ({
    ...o,
    items: o.items.map((item) => ({ ...item, image: image(item.image) })),
  })
  let expires = 0
  try {
    expires = Number(sessionStorage.getItem(sessionKey))
  } catch {
    /* tab only */
  }

  window.fetch = async (input, init) => {
    const request = input instanceof Request ? input : undefined
    const signal = init?.signal ?? request?.signal
    signal?.throwIfAborted()
    try {
      const target = request?.url ?? String(input)
      // Opaque HTML viewers cannot resolve relative URLs against their own location.
      const base = target.startsWith('/api/') ? new URL('https://offline.invalid/') : location
      const url = new URL(target, base.href)
      const path = url.pathname.replace(/^\/[A-Za-z]:\//, '/')
      check(url.origin === base.origin && path.startsWith('/api/'), '오프라인 미리보기입니다.', 404)
      const method = (init?.method ?? request?.method ?? 'GET').toUpperCase()
      const route = method + ' ' + path
      const admin = path.startsWith('/api/admin/')
      if (admin && route !== 'POST /api/admin/login' && route !== 'POST /api/admin/logout') {
        check(Date.now() < expires, '관리자 로그인이 필요합니다.', 401)
      }
      if (route === 'POST /api/admin/images') {
        const blob = init?.body instanceof Blob ? init.body : await request?.blob()
        check(blob)
        return Response.json({ url: await imageData(blob) }, { status: 201 })
      }
      const raw = init?.body ?? (await request?.text())
      const body = raw && typeof raw === 'string' ? JSON.parse(raw) : {}
      check(body && typeof body === 'object' && !Array.isArray(body))
      if (route === 'POST /api/admin/login' || route === 'POST /api/admin/logout') {
        const login = route.endsWith('/login')
        check(
          !login || (body.username === 'admin' && body.password === 'onbeat-demo'),
          '아이디 또는 비밀번호를 확인해 주세요.',
          401,
        )
        expires = login ? Date.now() + 8 * 3600000 : 0
        try {
          sessionStorage.setItem(sessionKey, String(expires))
        } catch {
          /* tab only */
        }
        return Response.json({ ok: true })
      }
      return await transact(method !== 'GET', (data) => {
        data.products = data.products.map((p) => upgradeSeedCovers(p, originals.get(p.id)))
        if (route === 'PATCH /api/admin/catalog') Object.assign(data, changeCatalog(data, body, true))
        if (route === 'GET /api/catalog' || route === 'GET /api/admin/catalog' || route === 'PATCH /api/admin/catalog') {
          const { categories, products, settings } = admin ? data : publicCatalog(data)
          return Response.json({ categories, products: products.map(expandProduct), settings })
        }
        if (route === 'POST /api/orders') return Response.json(placeOrder(data, body), { status: 201 })
        if (route === 'GET /api/admin/orders')
          return Response.json({ orders: data.orders.map((e) => expandOrder(e.order)) })
        const id = decodeURIComponent(path.split('/').pop() ?? '')
        if (/^PATCH \/api\/admin\/orders\/[^/]+$/.test(route)) {
          const order = data.orders.find((e) => e.order.id === id)?.order
          check(order, '주문을 찾을 수 없습니다.', 404)
          const next = reviseOrder(order, body)
          const changes = inventoryChange(data.products, order, next.status)
          if (order.status === 'cancelled' && next.status !== 'cancelled') next.reserved = changes.map((p) => p.id)
          data.products = applyStock(data.products, changes)
          Object.assign(order, next)
          return Response.json(expandOrder(order))
        }
        if (route === 'POST /api/admin/categories') {
          const category = { id: crypto.randomUUID(), name: field(body.name, 40) }
          const list = [category, ...data.categories]
          data.categories = categories(list, list)
          return Response.json(category, { status: 201 })
        }
        if (route === 'PUT /api/admin/categories') {
          data.categories = categories(body.categories, data.categories)
          return Response.json({ categories: data.categories })
        }
        if (route === 'POST /api/admin/products' || /^PUT \/api\/admin\/products\/[^/]+$/.test(route)) {
          const create = method === 'POST'
          if (!create) checkStock(body, data.products.find((p) => p.id === id))
          const product = inheritCovers(
            productInput(body, create ? crypto.randomUUID() : id, data, refs),
            data.products.find((p) => p.id === id),
          )
          if (create) data.products.unshift(product)
          else {
            const index = data.products.findIndex((p) => p.id === id)
            check(index >= 0, '상품을 찾을 수 없습니다.', 404)
            data.products[index] = product
          }
          return Response.json(expandProduct(product), { status: create ? 201 : 200 })
        }
        return Response.json({ error: '요청한 기능을 찾을 수 없습니다.' }, { status: 404 })
      })
    } catch (error) {
      if (error instanceof Response) return error
      if (error instanceof HttpError) return Response.json({ error: error.message }, { status: error.status })
      return Response.json(
        { error: '요청을 처리할 수 없습니다. 입력 내용을 확인해 주세요.' },
        { status: 400 },
      )
    }
  }
}
