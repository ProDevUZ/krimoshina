import type { Order } from '../types'

export function koreaDay(value: string | number) {
  return new Date(new Date(value).getTime() + 9 * 3600000).toISOString().slice(0, 10)
}

export function recentDays(count: number, now = Date.now()) {
  return Array.from({ length: count }, (_, i) => koreaDay(now - (count - 1 - i) * 86400000))
}

export function totals(orders: Order[]) {
  const completed = orders.filter((o) => o.status === 'completed')
  const sum = completed.reduce((n, o) => n + o.total, 0)
  const ranked = new Map<string, { name: string; artist: string; image: string; count: number; amount: number }>()
  for (const order of completed) {
    for (const item of order.items) {
      const row = ranked.get(item.productId) ?? { ...item, count: 0, amount: 0 }
      row.count += item.quantity
      row.amount += item.quantity * item.price
      ranked.set(item.productId, row)
    }
  }
  return {
    count: completed.length, sum,
    cancelled: orders.filter((o) => o.status === 'cancelled').length,
    products: [...ranked.values()].sort((a, b) => b.count - a.count || b.amount - a.amount),
  }
}

export function customerHistory(orders: Order[]) {
  const groups = new Map<string, Order[]>()
  for (const order of orders) {
    const key = order.phone.replace(/\D/g, '') || order.id
    const history = groups.get(key) ?? []
    history.push(order)
    groups.set(key, history)
  }
  return [...groups.values()]
}

type Cell = string | number
export function csv(rows: Cell[][]) {
  return '\ufeff' + rows.map((row) => row.map((value) => {
    const text = String(value)
    const safe = /^[\s\uFEFF]*[=+@\-\uFF1D\uFF0B\uFF0D\uFF20]/.test(text) ? "'" + text : text
    return '"' + safe.replaceAll('"', '""') + '"'
  }).join(',')).join('\r\n')
}

export function downloadCsv(name: string, rows: Cell[][]) {
  const url = URL.createObjectURL(new Blob([csv(rows)], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = 'ONBEAT-' + name + '-' + koreaDay(Date.now()) + '.csv'
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
