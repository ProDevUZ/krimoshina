import { useState } from 'react'
import { ArrowUpRight, ChevronLeft, ChevronRight, ImagePlus, Inbox, Users } from 'lucide-react'
import type { Catalog, Order } from '../types'
import { Trend } from './Analytics'
import { BannerPreview } from './Banners'
import { selling as inStock } from '../inventory'
import { activeBanners, shelf } from '../display'
import { Status } from './Orders'
import { customerHistory, koreaDay, recentDays, salesPeriod, totals } from './reports'
import { Empty, money, normalized, Pagination, SearchField, SelectField } from './ui'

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
    { label: '신규 주문', value: orders.filter((o) => o.status === 'new').length, action: () => seeOrders(true) },
    { label: '최근 7일 매출', value: money(weekly.current.sum), action: reports },
    { label: '판매 중', value: selling, action: () => seeProducts({ status: 'selling' }) },
    { label: '품절 상품', value: visible.length - selling, action: () => seeProducts({ status: 'soldOut' }) },
  ]
  return (
    <>
      <div className="adm-metrics">
        {stats.map((s) => <button key={s.label} onClick={s.action}>
          <span>{s.label} <ArrowUpRight size={15} /></span><strong>{s.value}</strong>
        </button>)}
      </div>
      <div className="studio-split home-feature">
        <section className="studio-panel">
          <div className="adm-section-title">
            <h2>메인 배너</h2>
            <button className="adm-more" onClick={banners}>배너 관리<ChevronRight size={15} /></button>
          </div>
          {lineup.length ? <>
            <button className="campaign-link" onClick={banners}><BannerPreview view={lineup[position]} /></button>
            <div className="campaign-nav">
              <button aria-label="이전 배너" disabled={lineup.length < 2} onClick={() => setSlide(position + lineup.length - 1)}><ChevronLeft size={18} /></button>
              {lineup.map((b, i) => <button key={b.id} title={b.name} aria-label={b.name} aria-current={i === position}
                onClick={() => setSlide(i)}><img src={b.cover} alt="" /></button>)}
              <button aria-label="다음 배너" disabled={lineup.length < 2} onClick={() => setSlide(position + 1)}><ChevronRight size={18} /></button>
            </div>
          </> : <button className="adm-empty" onClick={banners}><ImagePlus />배너 추가</button>}
        </section>
        <section className="studio-panel inventory-panel">
          <div className="adm-section-title"><h2>상품 현황</h2>
            <button className="adm-more" onClick={() => seeProducts({})}>상품 관리<ChevronRight size={15} /></button>
          </div>
          <button className="studio-disc" aria-label={'전체 상품 ' + products.length + '개'} onClick={() => seeProducts({})}
            style={{ background: 'conic-gradient(#6755cf ' + selling / (products.length || 1) * 100 + '%, #ef4084 0 ' +
              visible.length / (products.length || 1) * 100 + '%, #dfdce8 0)' }}>
            <span><b>{products.length}</b>전체 상품</span>
          </button>
          <div className="stock-links">
            {[['판매 중', 'selling', selling], ['품절', 'soldOut', visible.length - selling], ['비공개', 'hidden', products.length - visible.length]].map(([name, status, count]) =>
              <button key={status} onClick={() => seeProducts({ status: String(status) })}>{name}<b>{count}</b></button>)}
          </div>
          {!!low && <button className="adm-more" onClick={() => seeProducts({ status: 'low' })}>재고 5개 이하 {low}개<ChevronRight size={16} /></button>}
        </section>
      </div>
      <div className="adm-overview">
        <section className="studio-panel week-summary">
          <div className="adm-section-title"><h2>최근 7일</h2>
            <button className="adm-more" onClick={reports}>판매 분석<ChevronRight size={15} /></button>
          </div>
          <Trend rows={weekly.rows} seeDay={seeDay} />
        </section>
        <section className="adm-drops studio-panel">
          <div className="adm-section-title">
            <h2>New Drops</h2>
            <button className="adm-more" onClick={display}>진열 편집 <ChevronRight size={15} /></button>
          </div>
          <div className="adm-records">
            {drops.map((p) => <button key={p.id} onClick={() => edit(p.id)}>
              <img src={p.images[0]} alt="" />
              <small>{p.artist}</small><b>{p.name}</b><span>{money(p.price)}</span>
            </button>)}
          </div>
          {!drops.length && <Empty>공개된 상품이 없습니다.</Empty>}
        </section>
        <section className="adm-mix studio-panel">
          <div className="adm-section-title">
            <h2>카테고리별 상품</h2>
            <button className="adm-more" onClick={() => seeProducts({})}>전체 {products.length} <ChevronRight size={15} /></button>
          </div>
          <div className="adm-bars">
            {categoriesBySize.map((c) => <button key={c.id} onClick={() => seeProducts({ category: c.id })}>
              <span>{c.name}</span>
              <i><i style={{ width: (100 * c.count / (categoriesBySize[0].count || 1)) + '%' }} /></i>
              <b>{c.count}</b>
            </button>)}
          </div>
        </section>
        <section className="adm-recent studio-panel">
          <div className="adm-section-title">
            <h2>최근 주문</h2>
            <button className="adm-more" onClick={() => seeOrders()}>전체 보기 <ChevronRight size={15} /></button>
          </div>
          {orders.length ? <History orders={orders.slice(0, 5)} open={open} /> :
            <Empty><Inbox size={28} />아직 접수된 주문이 없습니다.</Empty>}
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
      <h2>주문 연락처 <span>{groups.length}</span></h2>
      <SearchField placeholder="이름, 연락처, 주문번호 검색" value={query} onChange={(value) => { search(value); go(1) }} />
    </div>
    <p className="adm-sub">비회원 주문을 휴대폰 번호별로 모아 표시합니다. 금액은 처리 완료 기준입니다.</p>
    <div className="adm-contacts">
      {groups.slice((current - 1) * 15, current * 15).map((history) => (
        <details key={history[0].id}>
          <summary>
            <b>{history[0].name}<small>{history[0].phone}</small></b>
            <span>주문 {history.length}건</span><b>{money(totals(history).sum)}</b>
            <ChevronRight size={16} />
          </summary>
          <History orders={history} open={open} />
        </details>
      ))}
      {!groups.length && <Empty><Users size={28} />표시할 고객 내역이 없습니다.</Empty>}
    </div>
    <Pagination page={current} total={Math.ceil(groups.length / 15)} onPage={go} />
  </>
}
