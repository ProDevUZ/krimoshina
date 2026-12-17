import { useState } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, ImagePlus, Inbox, Users } from 'lucide-react'
import type { Catalog, Order } from '../types'
import { categoryLabel } from './english'
import { Trend } from './Analytics'
import { BannerPreview } from './Banners'
import { selling as inStock } from '../inventory'
import { activeBanners, shelf } from '../display'
import { Status } from './Orders'
import { customerHistory, koreaDay, recentDays, salesPeriod, totals } from './reports'
import { Empty, MetricValue, money, normalized, Pagination, SearchField } from './ui'

type HistoryProps = { orders: Order[]; open: (id: string) => void }

function History({ orders, open }: HistoryProps) {
  return orders.map((order) => (
    <button key={order.id} className="adm-summary-row" onClick={() => open(order.id)}>
      <img src={order.items[0].image} alt="" />
      <span><b>{order.name}</b><small>{koreaDay(order.createdAt)} · {order.items[0].name}</small></span>
      <b>{money(order.total)}</b>
      <Status value={order.status} />
      <ChevronRight size={15} />
    </button>
  ))
}

export function Dashboard({ catalog, orders, open, seeProducts, seeOrders, edit, display, reports, banners, seeDay }: HistoryProps & {
  catalog: Catalog
  seeProducts: (filter: { category?: string; status?: string }) => void
  seeOrders: (onlyNew?: boolean) => void
  edit: (id: string) => void
  display: () => void
  reports: () => void
  banners: () => void
  seeDay: (date: string) => void
}) {
  const { categories, products, settings } = catalog
  const visible = products.filter((p) => p.visible)
  const selling = visible.filter(inStock).length
  const lineup = activeBanners(catalog)
  const [slide, setSlide] = useState(0)
  const position = slide % (lineup.length || 1)
  const days = recentDays(7)
  const weekly = salesPeriod(orders, days[0], days[6])!
  const low = products.filter((p) => p.stock && p.stock <= 5).length
  const drops = shelf(products, settings?.featuredIds ?? []).slice(0, 5)
  const categoriesBySize = categories.map((c) => ({
    ...c, count: products.filter((p) => p.categoryId === c.id).length,
  })).sort((a, b) => b.count - a.count)
  const stats = [
    { label: 'New orders', value: orders.filter((o) => o.status === 'new').length, action: () => seeOrders(true) },
    { label: '7-day revenue', value: money(weekly.current.sum), action: reports },
    { label: 'On sale', value: selling, action: () => seeProducts({ status: 'selling' }) },
    { label: 'Sold out', value: visible.length - selling, action: () => seeProducts({ status: 'soldOut' }) },
  ]
  return (
    <>
      <div className="adm-metrics">
        {stats.map((s) => <button key={s.label} onClick={s.action}>
          <span>{s.label} <ArrowUpRight size={15} /></span><MetricValue value={s.value} />
        </button>)}
      </div>
      <div className="studio-split home-feature">
        <section className="studio-panel">
          <div className="adm-section-title">
            <h2>Store banners</h2>
            <button className="adm-more" onClick={banners}>Banners<ChevronRight size={15} /></button>
          </div>
          {lineup.length ? <>
            <button className="campaign-link" onClick={banners}><BannerPreview view={lineup[position]} /></button>
            <div className="campaign-nav">
              <button aria-label="Previous banner" disabled={lineup.length < 2} onClick={() => setSlide(position + lineup.length - 1)}><ChevronLeft size={18} /></button>
              {lineup.map((b, i) => <button key={b.id} title={b.name} aria-label={b.name} aria-current={i === position}
                onClick={() => setSlide(i)}><img src={b.cover} alt="" /></button>)}
              <button aria-label="Next banner" disabled={lineup.length < 2} onClick={() => setSlide(position + 1)}><ChevronRight size={18} /></button>
            </div>
          </> : <button className="adm-empty" onClick={banners}><ImagePlus />Add banner</button>}
        </section>
        <section className="studio-panel inventory-panel">
          <div className="adm-section-title"><h2>Inventory</h2>
            <button className="adm-more" onClick={() => seeProducts({})}>Products<ChevronRight size={15} /></button>
          </div>
          <button className="studio-disc" aria-label={products.length + ' products'} onClick={() => seeProducts({})}
            style={{ background: 'conic-gradient(#6755cf ' + selling / (products.length || 1) * 100 + '%, #ef4084 0 ' +
              visible.length / (products.length || 1) * 100 + '%, #dfdce8 0)' }}>
            <span><b>{products.length}</b>All products</span>
          </button>
          <div className="stock-links">
            {[['On sale', 'selling', selling], ['Sold out', 'soldOut', visible.length - selling], ['Hidden', 'hidden', products.length - visible.length]].map(([name, status, count]) =>
              <button key={status} onClick={() => seeProducts({ status: String(status) })}>{name}<b>{count}</b></button>)}
          </div>
          {!!low && <button className="adm-more" onClick={() => seeProducts({ status: 'low' })}>Low stock · {low}<ChevronRight size={16} /></button>}
        </section>
      </div>
      <div className="adm-overview">
        <section className="studio-panel week-summary">
          <div className="adm-section-title"><h2>Last 7 days</h2>
            <button className="adm-more" onClick={reports}>Analytics<ChevronRight size={15} /></button>
          </div>
          <Trend rows={weekly.rows} seeDay={seeDay} />
        </section>
        <section className="adm-drops studio-panel">
          <div className="adm-section-title">
            <h2>New Drops</h2>
            <button className="adm-more" onClick={display}>Edit selection <ChevronRight size={15} /></button>
          </div>
          <div className="adm-records">
            {drops.map((p) => <button key={p.id} onClick={() => edit(p.id)}>
              <img src={p.images[0]} alt="" />
              <small>{p.artist}</small><b>{p.name}</b><span>{money(p.price)}</span>
            </button>)}
          </div>
          {!drops.length && <Empty>No published products.</Empty>}
        </section>
        <section className="adm-mix studio-panel">
          <div className="adm-section-title">
            <h2>Products by category</h2>
            <button className="adm-more" onClick={() => seeProducts({})}>All {products.length} <ChevronRight size={15} /></button>
          </div>
          <div className="adm-bars">
            {categoriesBySize.map((c) => <button key={c.id} onClick={() => seeProducts({ category: c.id })}>
              <span>{categoryLabel(c.name)}</span>
              <i><i style={{ width: (100 * c.count / (categoriesBySize[0].count || 1)) + '%' }} /></i>
              <b>{c.count}</b>
            </button>)}
          </div>
        </section>
        <section className="adm-recent studio-panel">
          <div className="adm-section-title">
            <h2>Recent orders</h2>
            <button className="adm-more" onClick={() => seeOrders()}>View all <ChevronRight size={15} /></button>
          </div>
          {orders.length ? <History orders={orders.slice(0, 5)} open={open} /> :
            <Empty><Inbox size={28} />No orders yet.</Empty>}
        </section>
      </div>
    </>
  )
}

export function Customers({ orders, open }: HistoryProps) {
  const [query, search] = useState('')
  const [page, go] = useState(1)
  const groups = customerHistory(orders).filter((group) => group.some((o) =>
    [o.name, o.phone, o.id].some((value) => normalized(value).includes(normalized(query)))))
  const current = Math.min(page, Math.ceil(groups.length / 15) || 1)
  return <>
    <div className="adm-toolbar">
      <h2>Customers <span>{groups.length}</span></h2>
      <SearchField placeholder="Search name, phone or order ID" value={query} onChange={(value) => { search(value); go(1) }} />
    </div>
    <p className="adm-sub">Guest orders are grouped by phone number. Totals include completed orders only.</p>
    <div className="adm-contacts">
      {groups.slice((current - 1) * 15, current * 15).map((history) => (
        <details key={history[0].id}>
          <summary>
            <span className="adm-customer"><b>{history[0].name}</b><small>{history[0].phone}</small></span>
            <span>{history.length} {history.length === 1 ? 'order' : 'orders'}</span><b>{money(totals(history).sum)}</b>
            <ChevronRight size={16} />
          </summary>
          <History orders={history} open={open} />
        </details>
      ))}
      {!groups.length && <Empty><Users size={28} />No customers to display.</Empty>}
    </div>
    <Pagination page={current} total={Math.ceil(groups.length / 15)} onPage={go} />
  </>
}
