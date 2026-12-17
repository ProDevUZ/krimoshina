import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowUpRight, ChevronRight, Download, Inbox, Users } from 'lucide-react'
import type { Catalog, Order } from '../types'
import { shelf } from '../display'
import { Status } from './Orders'
import { customerHistory, downloadCsv, koreaDay, recentDays, totals } from './reports'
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

export function Dashboard({ catalog, orders, open, seeProducts, seeOrders, edit, display, reports }: HistoryProps & {
  catalog: Catalog
  seeProducts: (filter: { category?: string; status?: string }) => void
  seeOrders: (onlyNew?: boolean) => void
  edit: (id: string) => void
  display: () => void
  reports: () => void
}) {
  const { categories, products, settings } = catalog
  const visible = products.filter((p) => p.visible)
  const selling = visible.filter((p) => p.available).length
  const drops = shelf(products, settings?.featuredIds ?? []).slice(0, 5)
  const categoriesBySize = categories.map((c) => ({
    ...c, count: products.filter((p) => p.categoryId === c.id).length,
  })).sort((a, b) => b.count - a.count)
  const stats = [
    { label: '신규 주문', value: orders.filter((o) => o.status === 'new').length, action: () => seeOrders(true) },
    { label: '누적 완료 금액', value: money(totals(orders).sum), action: reports },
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
      <div className="adm-overview">
        <section className="adm-drops">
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
        <section className="adm-mix">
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
        <section className="adm-recent">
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

export function Reports({ orders, seeDay }: { orders: Order[]; seeDay: (date: string) => void }) {
  const [range, setRange] = useState('7')
  const chart = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    if (chart.current) chart.current.scrollLeft = chart.current.scrollWidth
  }, [range])
  const dates = recentDays(Number(range))
  const daily = new Map(dates.map((date) => [date, [] as Order[]]))
  for (const order of orders) daily.get(koreaDay(order.createdAt))?.push(order)
  const period = [...daily.values()].flat()
  const report = totals(period)
  const rows = dates.map((date) => {
    const group = daily.get(date)!
    return { date, received: group.length, ...totals(group) }
  })
  const peak = Math.max(1, ...rows.map((r) => r.received))
  return <>
    <div className="adm-batch adm-period">
      <SelectField label="분석 기간" value={range} onChange={setRange}>
        <option value="7">최근 7일</option><option value="30">최근 30일</option>
      </SelectField>
      <span>{dates[0]} – {dates.at(-1)} (KST)</span>
      <button className="adm-download" onClick={() => downloadCsv('reports', [
        ['주문일 (KST)', '전체', '처리 완료', '취소', '완료 금액'],
        ...rows.map((r) => [r.date, r.received, r.count, r.cancelled, r.sum]),
      ])}><Download size={16} /> CSV</button>
    </div>
    <div className="adm-metrics">
      <div>전체 주문<strong>{period.length}</strong></div>
      <div>처리 완료 금액<strong>{money(report.sum)}</strong></div>
      <div>처리 완료<strong>{report.count}</strong></div>
      <div>취소<strong>{report.cancelled}</strong></div>
    </div>
    <div className="adm-stack">
      <section className="adm-panel">
        <h2>일별 주문 수</h2>
        <div className="adm-chart" data-range={range} ref={chart}>
          {rows.map(({ date, received }) => (
            <button key={date} title={date + ' · ' + received + '건'} aria-label={date + ' 주문 ' + received + '건'}
              onClick={() => seeDay(date)}>
              <b style={{ height: 110 * received / peak }}><span>{received}</span></b>
              <small>{date.slice(5).replace('-', '/')}</small>
            </button>
          ))}
        </div>
        <p className="adm-sub">주문 접수일 기준으로 집계합니다. 완료 금액은 배송비를 제외한 처리 완료 주문의 합계입니다.</p>
      </section>
      <section className="adm-panel">
        <h2>상품별 판매 순위</h2>
        {report.products.map((p, i) => (
          <div className="adm-summary-row" key={i}>
            <img src={p.image} alt="" /><span><b>{p.name}</b><small>{p.artist}</small></span>
            <b>{p.count}개</b><b>{money(p.amount)}</b>
          </div>
        ))}
        {!report.count && <Empty>이 기간에 처리 완료된 주문이 없습니다.</Empty>}
      </section>
    </div>
  </>
}
