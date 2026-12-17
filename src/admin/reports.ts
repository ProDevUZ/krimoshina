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

const day = 86_400_000

export function salesPeriod(orders: Order[], from: string, until: string) {
  const start = Date.parse(from)
  const size = (Date.parse(until) - start) / day + 1
  if (!Number.isInteger(size) || size < 1 || size > 366) return null
  const dates = recentDays(size, Date.parse(until))
  const daily = new Map(dates.map((date) => [date, [] as Order[]]))
  const previousStart = koreaDay(start - size * day)
  const previous: Order[] = []
  for (const order of orders) {
    const date = koreaDay(order.createdAt)
    daily.get(date)?.push(order)
    if (date >= previousStart && date < from) previous.push(order)
  }
  const period = [...daily.values()].flat()
  function summary(list: Order[]) {
    const report = totals(list)
    const completed = list.filter((o) => o.status === 'completed')
    const buyers = customerHistory(completed)
    return {
      ...report, received: list.length, units: report.products.reduce((n, p) => n + p.count, 0),
      average: report.count ? Math.round(report.sum / report.count) : 0,
      buyers: buyers.length, repeat: buyers.filter((group) => group.length > 1).length,
      pending: list.filter((o) => o.status === 'new' || o.status === 'confirmed').length,
    }
  }
  const rows = dates.map((date) => ({ date, ...summary(daily.get(date)!) }))
  return { current: summary(period), previous: summary(previous), rows, period }
}

export function breakdown(orders: Order[], by: 'artist' | 'option' | 'category', categories: Map<string, string>) {
  const values = new Map<string, { name: string; count: number; amount: number }>()
  for (const order of orders) {
    if (order.status !== 'completed') continue
    for (const item of order.items) {
      const name = by === 'artist' ? item.artist : by === 'category' ? categories.get(item.productId) ?? 'Deleted products' :
        [item.name, item.option].filter(Boolean).join(' · ')
      const key = by === 'option' ? JSON.stringify([item.productId, item.option]) : name
      const row = values.get(key) ?? { name, amount: 0, count: 0 }
      row.count += item.quantity
      row.amount += item.quantity * item.price
      values.set(key, row)
    }
  }
  return [...values.values()].sort((a, b) => b.amount - a.amount)
}
