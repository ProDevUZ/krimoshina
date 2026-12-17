import type { Catalog, StoreSettings } from './types'
import { check } from '../server/errors.mjs'
import { defaults } from './display.ts'

export type ProductAction = 'publish' | 'hide' | 'restock' | 'soldOut' | 'move' | 'remove'
export type CatalogChange =
  | { action: ProductAction; ids: string[]; categoryId?: string }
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
export function changeCatalog(catalog: Catalog, body: Record<string, unknown>): Catalog {
  const { products, categories, settings } = catalog
  const action = body.action
  if (action === 'removeCategory') {
    check(categories.some((c) => c.id === body.id), '카테고리를 찾을 수 없습니다.', 404)
    check(categories.length > 1 && !products.some((p) => p.categoryId === body.id),
      '비어 있는 카테고리만 삭제할 수 있으며 하나 이상 남겨야 합니다.', 409)
    return { ...catalog, categories: categories.filter((c) => c.id !== body.id) }
  }
  const all = new Set(products.map((p) => p.id))
  if (action === 'settings') {
    const data = body.settings as Record<string, unknown>
    check(data && typeof data === 'object', '스토어 설정을 확인해 주세요.')
    const delivery = clean(data.delivery, 240)
    check(delivery, '배송 안내를 입력해 주세요.')
    return { ...catalog, settings: {
      notice: clean(data.notice, 120),
      delivery,
      bannerIds: validIds(data.bannerIds, new Set(defaults.bannerIds), defaults.bannerIds.length),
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
      ...(settings && { settings: { ...settings, featuredIds: settings.featuredIds.filter((id) => !ids.has(id)) } }),
    }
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
