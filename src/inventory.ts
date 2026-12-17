import { check } from '../server/errors.mjs'
import type { CartLine, Order, Product } from './types'

export function stockField(value: unknown) {
  if (value == null) return {}
  check(typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= 999999999,
    '재고는 0 이상의 정수로 입력해 주세요.')
  return { stock: value }
}

export function checkStock(body: Record<string, unknown>, current?: Product) {
  if (body.expectedStock !== undefined)
    check(body.expectedStock === (current?.stock ?? null), '재고가 변경되었습니다. 새로고침한 뒤 다시 시도해 주세요.', 409)
}

export function selling(p: Product) {
  return p.available && p.stock !== 0
}

// Stock is shared by all versions of one product. Record only the IDs actually debited.
export function reserve(products: Product[], items: CartLine[], restore?: string[]) {
  const deltas = new Map<string, number>()
  for (const { productId, quantity } of items) {
    if (restore && !restore.includes(productId)) continue
    deltas.set(productId, (deltas.get(productId) ?? 0) + quantity)
  }
  const changed: Product[] = []
  for (const product of products) {
    const quantity = deltas.get(product.id)
    if (!quantity || product.stock === undefined) continue
    const stock = product.stock + (restore ? quantity : -quantity)
    check(stock <= 999999999, '최대 재고 수량을 초과합니다.', 409)
    check(stock >= 0, product.name + ' 재고가 부족합니다. 수량을 확인해 주세요.', 409)
    changed.push({ ...product, stock })
  }
  return changed
}

export function inventoryChange(products: Product[], order: Order, status: Order['status']) {
  if (status === 'cancelled' && order.status !== 'cancelled')
    return reserve(products, order.items, order.reserved ?? [])
  if (status !== 'cancelled' && order.status === 'cancelled') {
    check(order.items.every((item) => products.some((p) =>
      p.id === item.productId && p.visible && selling(p) &&
      (p.options.length ? p.options.includes(item.option) : !item.option))),
      '판매가 종료된 상품은 주문을 복원할 수 없습니다.', 409)
    return reserve(products, order.items)
  }
  return []
}

export function applyStock(products: Product[], changes: Product[]) {
  const byId = new Map(changes.map((p) => [p.id, p]))
  return products.map((p) => byId.get(p.id) ?? p)
}
