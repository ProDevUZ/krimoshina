import { transitions } from '../orderFlow'
import { useEffect, useState } from 'react'
import { Check, ChevronRight, Download, History, Inbox, ListOrdered } from 'lucide-react'
import type { Order, OrderEvent, OrderStatus } from '../types'
import { type Controls, Empty, money, normalized, Pagination, request, SearchField, SelectField, Spinner } from './ui'
import { downloadCsv, koreaDay } from './reports'

const statuses: Record<OrderStatus, string> = {
  new: 'New',
  confirmed: 'Confirmed',
  completed: 'Completed',
  cancelled: 'Cancelled',
}
const statusKeys = Object.keys(statuses) as OrderStatus[]
const dateFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: 'short',
  day: '2-digit',
  hourCycle: 'h23',
  hour: '2-digit',
  minute: '2-digit',
})

export function Status({ value }: { value: OrderStatus }) {
  return <span className={'adm-chip adm-status-' + value}>{statuses[value]}</span>
}

export type Filters = {
  history?: boolean
  status: OrderStatus | 'all'
  text: string
  from?: string
  until?: string
  page?: number
  sort?: 'latest' | 'oldest' | 'highest'
  shipping?: 'all' | 'missing' | 'tracked'
}

function eventLabel(event: OrderEvent) {
  const changes = event.fields.map((key) => ({ memo: 'Admin note', carrier: 'Carrier', tracking: 'Tracking number' })[key])
  return changes.length ? changes.join(' · ') + ' updated' : ''
}

type ListProps = {
  orders: Order[]
  filters: Filters
  onFilter: (value: Filters) => void
  onOpen: (id: string) => void
}

function OrderHistory({ orders, filters, onFilter, onOpen }: ListProps) {
  const { text, from = '', until = '', status } = filters
  const query = normalized(text)
  const entries = orders.flatMap((order) => [
    { order, at: order.createdAt, status: 'new' as const, label: 'Order placed' },
    ...(order.history ?? []).map((event) => ({
      order, at: event.at, status: event.status,
      label: [event.from !== event.status && statuses[event.from] + ' → ' + statuses[event.status], eventLabel(event)]
        .filter(Boolean).join(' · '),
    })),
  ]).filter((e) =>
    (!from || koreaDay(e.at) >= from) && (!until || koreaDay(e.at) <= until) &&
    (status === 'all' || e.status === status) &&
    [e.order.id, e.order.name, e.order.phone, e.label].some((x) => normalized(x).includes(query)),
  ).sort((a, b) => b.at.localeCompare(a.at))
  const pages = Math.ceil(entries.length / 25)
  const page = Math.min(filters.page || 1, pages || 1)
  function filter(patch: Partial<Filters>) { onFilter({ ...filters, ...patch, page: 1 }) }
  return <>
    <div className="adm-toolbar">
      <h2>Order history <span>{entries.length}</span></h2>
      <SearchField value={text} onChange={(text) => filter({ text })} placeholder="Search orders, customers or changes" />
    </div>
    <div className="adm-batch adm-dates">
      <label>From<input type="date" value={from} max={until} onChange={(e) => filter({ from: e.target.value })} /></label>
      <label>To<input type="date" value={until} min={from} onChange={(e) => filter({ until: e.target.value })} /></label>
      <SelectField label="New status" value={status} onChange={(v) => filter({ status: v as Filters['status'] })}>
        <option value="all">All statuses</option>
        {statusKeys.map((key) => <option key={key} value={key}>{statuses[key]}</option>)}
      </SelectField>
      {(from || until || text || status !== 'all') && <button className="adm-link" onClick={() =>
        onFilter({ history: true, text: '', status: 'all' })}>Reset filters</button>}
      <button className="adm-download" disabled={!entries.length} onClick={() => downloadCsv('history', [
        ['Changed at (KST)', 'Order ID', 'Changes', 'New status'],
        ...entries.map((e) => [dateFormatter.format(new Date(e.at)), e.order.id, e.label, statuses[e.status]]),
      ])}><Download size={16} />CSV</button>
    </div>
    <div className="adm-list">
      {entries.slice((page - 1) * 25, page * 25).map(({ order, at, status, label }, i) =>
        <button key={i} className="audit-row" onClick={() => onOpen(order.id)}>
          <img src={order.items[0].image} alt="" />
          <span><b>{order.id}</b><small>{dateFormatter.format(new Date(at))} KST</small></span>
          <span>{label}</span><Status value={status} /><ChevronRight size={16} />
        </button>)}
      {!entries.length && <Empty><History />No order history to display.</Empty>}
    </div>
    <Pagination page={page} total={pages} onPage={(page) => onFilter({ ...filters, page })} />
  </>
}

export function Orders(props: ListProps) {
  const { filters, onFilter } = props
  return <>
    <div className="studio-switch order-views">
      <button aria-pressed={!filters.history} onClick={() => { if (filters.history) onFilter({ status: 'all', text: '', from: filters.from, until: filters.until }) }}>
        <ListOrdered size={17} />Order list
      </button>
      <button aria-pressed={!!filters.history} onClick={() => { if (!filters.history) onFilter({ status: 'all', text: '', history: true, from: filters.from, until: filters.until }) }}>
        <History size={17} />Order history
      </button>
    </div>
    {filters.history ? <OrderHistory {...props} /> : <OrderList {...props} />}
  </>
}

function OrderList({ orders, filters, onFilter, onOpen }: ListProps) {
  const { status, text, from = '', until = '' } = filters
  const query = normalized(text)
  const matches = orders.filter(
    (order) =>
      (filters.shipping !== 'tracked' || !!order.tracking) &&
      (filters.shipping !== 'missing' || (!order.tracking && order.status === 'confirmed')) &&
      (!from || koreaDay(order.createdAt) >= from) &&
      (!until || koreaDay(order.createdAt) <= until) &&
      [order.id, order.name, order.phone, order.tracking ?? '', ...order.items.flatMap((i) => [i.name, i.option, i.artist])]
        .some((value) => normalized(value).includes(query)),
  )
  const filtered = matches.filter((o) => status === 'all' || o.status === status)
  if (filters.sort === 'oldest') filtered.reverse()
  if (filters.sort === 'highest') filtered.sort((a, b) => b.total - a.total)
  const pages = Math.ceil(filtered.length / 20)
  const page = Math.min(filters.page || 1, pages || 1)
  const choices = ['all', ...statusKeys] as const
  return (
    <>
      <div className="adm-status-tabs" role="group" aria-label="Order status filter">
        {choices.map((key) => (
          <button
            key={key}
            aria-pressed={key === status}
            onClick={() => onFilter({ ...filters, status: key, page: 1 })}
          >
            <span>{key === 'all' ? 'All' : statuses[key]}</span>
            <strong>
              {key === 'all' ? matches.length : matches.filter((order) => order.status === key).length}
            </strong>
          </button>
        ))}
      </div>
      <div className="adm-toolbar">
        <h2>
          Order list <span>{filtered.length}</span>
        </h2>
        <SearchField
          value={text}
          placeholder="Search orders or tracking"
          onChange={(value) => onFilter({ ...filters, text: value, page: 1 })}
        />
      </div>
      <div className="adm-batch adm-dates">
        <label>From<input type="date" value={from} max={until} onChange={(e) => onFilter({ ...filters, from: e.target.value, page: 1 })} /></label>
        <label>To<input type="date" value={until} min={from} onChange={(e) => onFilter({ ...filters, until: e.target.value, page: 1 })} /></label>
        <SelectField label="Tracking status" value={filters.shipping ?? 'all'} onChange={(shipping) =>
          onFilter({ ...filters, shipping: shipping as Filters['shipping'], page: 1 })}>
          <option value="all">All shipments</option><option value="missing">No tracking</option><option value="tracked">With tracking</option>
        </SelectField>
        <SelectField label="Sort orders" value={filters.sort ?? 'latest'} onChange={(sort) =>
          onFilter({ ...filters, sort: sort as Filters['sort'], page: 1 })}>
          <option value="latest">Newest first</option><option value="oldest">Oldest first</option><option value="highest">Highest total</option>
        </SelectField>
        {(from || until || text || status !== 'all' || filters.shipping || filters.sort) && <button className="adm-link" onClick={() => onFilter({ status: 'all', text: '' })}>Reset filters</button>}
        <button className="adm-download" disabled={!filtered.length} onClick={() => downloadCsv('orders', [
          ['Order ID', 'Placed at (KST)', 'Status', 'Product', 'Total', 'Carrier', 'Tracking number'],
          ...filtered.map((o) => [o.id, dateFormatter.format(new Date(o.createdAt)), statuses[o.status],
            o.items.map((i) => [i.name, i.option, '×' + i.quantity].filter(Boolean).join(' ')).join(' / '),
            o.total, o.carrier ?? '', o.tracking ?? '']),
        ])}><Download size={16} /> CSV</button>
      </div>
      <div className="order-totals">
        <span>Orders <b>{filtered.length}</b></span>
        <span>Excl. cancelled <b>{money(filtered.reduce((sum, o) => o.status === 'cancelled' ? sum : sum + o.total, 0))}</b></span>
        <span>Completed <b>{money(filtered.reduce((sum, o) => o.status === 'completed' ? sum + o.total : sum, 0))}</b></span>
      </div>
      <div className="adm-list adm-orders">
        <div className="adm-list-label">
          <span>Order ID / Placed at (KST)</span>
          <span>Customer / Phone</span>
          <span>Subtotal</span>
          <span>Status</span>
        </div>
        {filtered.slice((page - 1) * 20, page * 20).map((order) => (
          <button key={order.id} className="adm-row" onClick={() => onOpen(order.id)}>
            <span className="adm-ident">
              <b>{order.id}</b>
              <small>{order.items[0].name}{order.items.length > 1 && ' + ' + (order.items.length - 1) + ' more'}</small>
              <small>{dateFormatter.format(new Date(order.createdAt))}</small>
            </span>
            <span className="adm-buyer">
              {order.name}
              <small>{order.phone}</small>
            </span>
            <b className="adm-value">{money(order.total)}</b>
            <Status value={order.status} />
            <ChevronRight className="adm-row-mark" size={18} aria-hidden="true" />
          </button>
        ))}
        {!filtered.length && (
          <Empty>
            <Inbox size={30} strokeWidth={1.5} aria-hidden="true" />
            {!orders.length ? 'No orders yet.' : 'No matching orders.'}
          </Empty>
        )}
      </div>
      <Pagination page={page} total={pages} onPage={(page) => onFilter({ ...filters, page })} />
    </>
  )
}

export function OrderDetail({
  order,
  onSave,
  controls,
}: {
  order: Order
  onSave: (order: Order) => Promise<void>
  controls: Controls
}) {
  const [status, setStatus] = useState(order.status)
  const [memo, setMemo] = useState(order.memo ?? '')
  const [carrier, setCarrier] = useState(order.carrier ?? '')
  const [tracking, setTracking] = useState(order.tracking ?? '')
  const { busy, run, dirty } = controls
  const changed = status !== order.status || memo !== (order.memo ?? '') ||
    carrier !== (order.carrier ?? '') || tracking !== (order.tracking ?? '')
  useEffect(() => dirty(changed), [changed, dirty])
  return (
    <>
      <div className="adm-heading adm-order-heading">
        <h1>{order.id}</h1>
        <Status value={order.status} />
      </div>
      <div className="adm-columns">
        <div className="adm-stack">
        <section className="adm-panel">
          <h2>Order items</h2>
          {order.items.map((item, index) => (
            <div className="adm-line" key={index}>
              <img alt="" src={item.image} />
              <div>
                <small>{item.artist}</small>
                <b>{item.name}</b>
                <small>
                  {item.option && item.option + ' · '}
                  {money(item.price)} × {item.quantity}
                </small>
              </div>
              <b>{money(item.price * item.quantity)}</b>
            </div>
          ))}
          <div className="adm-total">
            <b>Subtotal</b>
            <strong>{money(order.total)}</strong>
          </div>
        </section>
        <section className="adm-panel">
          <h2>Order history</h2>
          <ol className="order-trail">
            {[...(order.history ?? [])].reverse().map((event, index) =>
              <li key={index}>
                <strong>{event.from !== event.status ? statuses[event.from] + ' → ' + statuses[event.status] : 'Order details updated'}</strong>
                {!!event.fields.length && <span>{eventLabel(event)}</span>}
                <small>{dateFormatter.format(new Date(event.at))} KST</small>
              </li>)}
            <li><strong>Order placed</strong><small>{dateFormatter.format(new Date(order.createdAt))} KST</small></li>
          </ol>
        </section>
        </div>
        <div className="adm-stack">
          <section className="adm-panel">
            <h2>Manage order</h2>
            <p className="adm-sub">{dateFormatter.format(new Date(order.createdAt))} KST</p>
            {order.status === 'new' && <p className="adm-sub">Verify availability and delivery with the customer before confirming.</p>}
            <div className="adm-fields adm-shipment">
              <label>Carrier<input maxLength={60} value={carrier} disabled={busy} onChange={(e) => setCarrier(e.target.value)} /></label>
              <label>Tracking number<input maxLength={80} value={tracking} disabled={busy} onChange={(e) => setTracking(e.target.value)} /></label>
              <label>Admin note<textarea maxLength={1000} rows={3} value={memo} disabled={busy} onChange={(e) => setMemo(e.target.value)} /></label>
            </div>
            {status !== order.status && (order.status === 'cancelled' || status === 'cancelled') &&
              <p className="adm-sub">{status === 'cancelled' ? 'Saving will restore any reserved stock.' : 'Saving will check availability and reserve tracked stock.'}</p>}
            <div className="adm-actions">
              <SelectField
                label="Order status"
                value={status}
                disabled={busy}
                onChange={(next) => setStatus(next as OrderStatus)}
              >
                {transitions[order.status].map((key) => (
                  <option key={key} value={key}>
                    {statuses[key]}
                  </option>
                ))}
              </SelectField>
              <button
                className="adm-btn"
                disabled={busy || !changed}
                onClick={() =>
                  run(async () => {
                    const updated = await request<Order>('orders/' + encodeURIComponent(order.id), 'PATCH', {
                      status, memo, carrier, tracking, expectedVersion: order.history?.length ?? 0,
                    })
                    await onSave(updated)
                    setStatus(updated.status)
                    setMemo(updated.memo ?? '')
                    setCarrier(updated.carrier ?? '')
                    setTracking(updated.tracking ?? '')
                  }, 'Order saved.')
                }
              >
                {busy ? <Spinner /> : <Check size={16} />}Save
              </button>
            </div>
          </section>
          <section className="adm-panel">
            <h2>Shipping details</h2>
            <dl className="adm-info">
              <dt>Recipient</dt>
              <dd>{order.name}</dd>
              <dt>Phone</dt>
              <dd>
                <a href={'tel:' + order.phone}>{order.phone}</a>
              </dd>
              <dt>Address</dt>
              <dd>{order.address}</dd>
              <dt>Delivery notes</dt>
              <dd>{order.note || 'None'}</dd>
            </dl>
          </section>
        </div>
      </div>
    </>
  )
}
