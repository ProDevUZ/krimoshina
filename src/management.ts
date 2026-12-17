import { transitions } from './orderFlow.ts'
import type { Banner, Catalog, Order, OrderEvent, StoreSettings } from './types'
import { check } from '../server/errors.mjs'
import { defaults } from './display.ts'

export type ProductAction = 'publish' | 'hide' | 'restock' | 'soldOut' | 'move' | 'remove'
export type CatalogChange =
  | { action: ProductAction; ids: string[]; categoryId?: string }
  | { action: 'banners'; banners: Banner[] }
  | { action: 'price'; ids: string[]; price: number }
  | { action: 'removeCategory'; id: string }
  | { action: 'settings'; settings: StoreSettings }

function clean(value: unknown, max: number) {
  check(typeof value === 'string' && value.length <= max && !/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(value),
    '문자와 길이를 확인해 주세요.')
  return value.trim()
}

function validIds(value: unknown, allowed: Set<string>, max: number): string[] {
  check(Array.isArray(value) && value.length <= max && new Set(value).size === value.length,
    '선택한 항목을 확인해 주세요.')
  check(value.every((id) => allowed.has(id)), '목록이 변경되었습니다. 새로고침해 주세요.', 409)
  return value
}

// Validate the complete change before writing any rows, on every storage backend.
export function changeCatalog(catalog: Catalog, body: Record<string, unknown>, offline = false): Catalog {
  const { products, categories, settings } = catalog
  const action = body.action
  if (action === 'removeCategory') {
    check(categories.some((c) => c.id === body.id), '카테고리를 찾을 수 없습니다.', 404)
    check(categories.length > 1 && !products.some((p) => p.categoryId === body.id),
      '비어 있는 카테고리만 삭제할 수 있으며 하나 이상 남겨야 합니다.', 409)
    return { ...catalog, categories: categories.filter((c) => c.id !== body.id) }
  }
  const all = new Set(products.map((p) => p.id))
  if (action === 'banners') {
    check(Array.isArray(body.banners) && body.banners.length <= 12, '배너는 최대 12개까지 등록할 수 있습니다.')
    function image(src: unknown) {
      if (src === undefined || src === '') return undefined
      check(typeof src === 'string' && (/^\/uploads\/[a-f0-9-]{36,64}\.(png|jpg|webp)$/.test(src) ||
        (offline && /^data:image\/(jpeg|png|webp);base64,[a-z0-9+/]+=*$/i.test(src))), '배너 이미지를 확인해 주세요.')
      return src
    }
    const banners: Banner[] = body.banners.map((b) => {
      check(b && typeof b === 'object' && typeof b.enabled === 'boolean' && all.delete(b.productId),
        '상품은 배너에 한 번씩만 등록할 수 있습니다.', 409)
      const title = clean(b.title, 45)
      check(title, '배너 제목을 입력해 주세요.')
      return { productId: b.productId, enabled: b.enabled, title, tag: clean(b.tag, 35),
        image: image(b.image), mobile: image(b.mobile) }
    })
    return { ...catalog, settings: { ...(settings ?? defaults), banners,
      bannerIds: banners.filter((b) => b.enabled).map((b) => b.productId) } }
  }
  if (action === 'settings') {
    const data = body.settings as Record<string, unknown>
    check(data && typeof data === 'object', '스토어 설정을 확인해 주세요.')
    const delivery = clean(data.delivery, 240)
    check(delivery, '배송 안내를 입력해 주세요.')
    return { ...catalog, settings: {
      notice: clean(data.notice, 120),
      delivery,
      ...(settings?.banners && { banners: settings.banners }),
      bannerIds: settings?.banners ? settings.bannerIds : validIds(data.bannerIds, new Set(defaults.bannerIds), defaults.bannerIds.length),
      featuredIds: validIds(data.featuredIds, all, 10),
    } }
  }
  const ids = new Set(validIds(body.ids, all, 100))
  check(ids.size, '상품을 선택해 주세요.')
  if (action === 'remove') {
    check(ids.size === 1, '상품은 한 번에 하나씩 삭제해 주세요.')
    return {
      ...catalog,
      products: products.filter((p) => !ids.has(p.id)),
      ...(settings && { settings: { ...settings,
        ...(settings.banners && { banners: settings.banners.filter((b) => !ids.has(b.productId)) }),
        bannerIds: settings.bannerIds.filter((id) => !ids.has(id)), featuredIds: settings.featuredIds.filter((id) => !ids.has(id)) } }),
    }
  }
  if (action === 'price') {
    const price = body.price
    check(typeof price === 'number' && Number.isSafeInteger(price) && price > 0 && price <= 999999999, '가격을 확인해 주세요.')
    return { ...catalog, products: products.map((p) => ids.has(p.id) ? { ...p, price } : p) }
  }
  const category = categories.find((c) => c.id === body.categoryId)
  if (action === 'move') check(category, '카테고리를 다시 선택해 주세요.', 409)
  check(['publish', 'hide', 'restock', 'soldOut', 'move'].some((key) => key === action), '처리 방법을 확인해 주세요.')
  const updated = products.map((p) => {
    if (!ids.has(p.id)) return p
    if (action === 'move' && category) return { ...p, categoryId: category.id }
    if (action === 'publish' || action === 'hide') return { ...p, visible: action === 'publish' }
    return { ...p, available: action === 'restock' }
  })
  return { ...catalog, products: updated }
}

export function orderMetadata(body: Record<string, unknown>) {
  return {
    ...(body.memo !== undefined && { memo: clean(body.memo, 1000) }),
    ...(body.carrier !== undefined && { carrier: clean(body.carrier, 60) }),
    ...(body.tracking !== undefined && { tracking: clean(body.tracking, 80) }),
  }
}

// Persist the audit trail with the order snapshot. Never accept client-supplied history or timestamps.
export function reviseOrder(order: Order, body: Record<string, unknown>) {
  const status = body.status as Order['status']
  check(['new', 'confirmed', 'completed', 'cancelled'].includes(status), '주문 처리 상태를 확인해 주세요.')
  const history = order.history ?? []
  check(body.expectedVersion === undefined || body.expectedVersion === history.length,
    '다른 곳에서 주문 정보가 변경되었습니다. 새로고침해 주세요.', 409)
  check(transitions[order.status].includes(status), '주문 확인 후 처리할 수 있습니다.', 409)
  const meta = orderMetadata(body)
  const fields = (Object.keys(meta) as OrderEvent['fields']).filter((key) => meta[key] !== (order[key] ?? ''))
  if (order.status === status && !fields.length) return order
  const event = { at: new Date().toISOString(), from: order.status, status, fields }
  return { ...order, ...meta, status, history: [...history, event] }
}
