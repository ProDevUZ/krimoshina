import { test } from 'node:test'
import assert from 'node:assert/strict'
import { csv, customerHistory, recentDays, totals } from '../src/admin/reports.ts'
import { shelf } from '../src/display.ts'

test('customer history groups guest orders by digits and counts only completed items and amounts', () => {
  const order = { phone: '010-0000-0000', status: 'completed', total: 30,
    items: [{ productId: 'p', quantity: 3, price: 10 }] }
  const orders = [order, { ...order, phone: '01000000000' }, { ...order, status: 'cancelled' },
    { ...order, phone: '010-1111-1111', status: 'new' }]
  assert.deepEqual(customerHistory(orders).map((group) => group.length), [3, 1])
  const report = totals(orders)
  assert.deepEqual([report.count, report.cancelled, report.sum, report.products[0].count], [2, 1, 60, 6])
  assert.deepEqual(recentDays(2, Date.parse('2026-12-31T15:00Z')), ['2026-12-31', '2027-01-01'])
})

test('spreadsheet output escapes quotes, delimiters and formula prefixes', () => {
  assert.equal(csv([['a,"b"', ' =1+2', '@name', 20]]), '\ufeff"a,""b""","\' =1+2","\'@name","20"')
})

test('New Drops honors the pinned order and fills gaps with remaining visible items', () => {
  const products = ['a', 'b', 'c', 'd'].map((id) => ({ id, visible: id !== 'b' }))
  assert.deepEqual(shelf(products, ['d', 'b', 'a']).map((p) => p.id), ['d', 'a', 'c'])
})

test('KST periods compare equal intervals and separate cancelled orders from revenue and repeat buyers', async () => {
  const { salesPeriod, breakdown } = await import('../src/admin/reports.ts')
  const line = { productId: '1', price: 25, quantity: 2, artist: 'LUNÉA', name: 'LP', option: 'Blue' }
  const first = { createdAt: '2026-12-31T15:00:00Z', total: 50, status: 'completed', phone: '010-0000-0000', items: [line] }
  const all = [first, { ...first, createdAt: '2026-12-31T14:59:59Z' }, { ...first, createdAt: '2027-01-02T00:00Z' },
    { ...first, status: 'cancelled' }, { ...first, status: 'confirmed' }]
  const report = salesPeriod(all, '2027-01-01', '2027-01-02')
  assert.equal(report.current.sum, 100)
  assert.equal(report.current.received, 4)
  assert.equal(report.current.average, 50)
  assert.equal(report.current.units, 4)
  assert.equal(report.current.repeat, 1)
  assert.equal(report.current.cancelled, 1)
  assert.equal(report.previous.sum, 50)
  assert.deepEqual(report.rows.map((r) => r.received), [3, 1])
  assert.deepEqual(breakdown(report.period, 'option', new Map()), [{ name: 'LP · Blue', amount: 100, count: 4 }])
  assert.equal(salesPeriod([], '2027-01-01', '2026-12-31'), null)
  assert.equal(salesPeriod([], '2025-01-01', '2027-01-01'), null)
})
