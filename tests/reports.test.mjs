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
