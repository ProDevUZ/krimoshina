import { useLayoutEffect, useRef, useState } from 'react'
import { BarChart3, Download } from 'lucide-react'
import type { Catalog, Order } from '../types'
import { breakdown, downloadCsv, recentDays, salesPeriod } from './reports'
import { Empty, money, Pagination, SelectField } from './ui'

type Period = NonNullable<ReturnType<typeof salesPeriod>>
const compactWon = new Intl.NumberFormat('ko-KR', { notation: 'compact', maximumFractionDigits: 1 })
type Metric = 'received' | 'sum' | 'units'

export function Trend({ rows, seeDay }: { rows: Period['rows']; seeDay: (date: string) => void }) {
  const [metric, setMetric] = useState<Metric>('received')
  const peak = Math.max(1, ...rows.map((r) => r[metric]))
  const format = (n: number) => metric === 'sum' ? money(n) : n + (metric === 'units' ? '개' : '건')
  const scroll = useRef<HTMLDivElement>(null)
  const tick = (n: number) => metric === 'sum' && n >= 10000 ? compactWon.format(n) : format(n)
  const width = Math.max(44, 8 + Math.max(...rows.map((r) => tick(r[metric]).length)) * 8)
  const end = rows.at(-1)?.date
  useLayoutEffect(() => {
    if (scroll.current) scroll.current.scrollLeft = scroll.current.scrollWidth
  }, [end, rows.length, metric])
  return <section className="trend">
    <div className="adm-section-title">
      <h2>일별 추이</h2>
      <div className="studio-switch">
        {(['received', 'sum', 'units'] as const).map((key, i) =>
          <button key={key} aria-pressed={key === metric} onClick={() => setMetric(key)}>{['주문', '매출', '수량'][i]}</button>)}
      </div>
    </div>
    <div className="trend-scroll" ref={scroll}>
      <div className="trend-bars" style={{ minWidth: rows.length * width }}>
        {rows.map((row) => <button key={row.date} title={format(row[metric])} onClick={() => seeDay(row.date)}
          aria-label={row.date + ' · ' + format(row[metric]) + ' 주문 보기'}>
          <i style={{ height: 100 * row[metric] / peak + '%' }}><b>{tick(row[metric])}</b></i>
          <small>{row.date.slice(5).replace('-', '/')}</small>
        </button>)}
      </div>
    </div>
    <p className="adm-sub">날짜를 선택하면 해당 일자의 주문을 볼 수 있습니다.</p>
  </section>
}

function change(value: number, before: number) {
  if (!before) return value ? '이전 기간 0' : '변동 없음'
  const rate = (value - before) / before * 100
  return rate === 0 ? '변동 없음' : (rate > 0 ? '+' : '') + rate.toFixed(1) + '%'
}

const groups = { product: '상품별', artist: '아티스트별', category: '카테고리별', option: '버전별' }
type Group = keyof typeof groups

function Ranking({ catalog, report }: { catalog: Catalog; report: Period }) {
  const [group, select] = useState<Group>('product')
  const [page, go] = useState(1)
  const names = new Map(catalog.categories.map((c) => [c.id, c.name]))
  const categories = new Map(catalog.products.map((p) => [p.id, names.get(p.categoryId) ?? '기타']))
  const data = group === 'product' ? [...report.current.products].sort((a, b) => b.amount - a.amount) :
    breakdown(report.period, group, categories)
  const total = Math.ceil(data.length / 10)
  const current = Math.min(page, total || 1)
  return <section className="studio-panel ranking">
    <div className="adm-section-title">
      <h2>판매 순위</h2>
      <SelectField label="집계 기준" value={group} onChange={(id) => { select(id as Group); go(1) }}>
        {Object.entries(groups).map(([key, name]) => <option value={key} key={key}>{name}</option>)}
      </SelectField>
      <button className="adm-download" disabled={!data.length} onClick={() => downloadCsv('ranking', [
        [groups[group], '판매 수량', '완료 매출'], ...data.map((r) => [r.name, r.count, r.amount]),
      ])}><Download size={16} />CSV</button>
    </div>
    {group === 'category' && <p className="adm-sub">현재 카테고리 기준입니다. 삭제한 상품은 별도로 집계됩니다.</p>}
    {data.slice((current - 1) * 10, current * 10).map((r, i) => <div key={i} className="rank-row">
      <b>{(current - 1) * 10 + i + 1}</b>
      {'image' in r && typeof r.image === 'string' && <img src={r.image} alt="" />}
      <span>{r.name}<i style={{ width: r.amount / data[0].amount * 100 + '%' }} /></span>
      <small>{r.count}개</small><strong>{money(r.amount)}</strong>
    </div>)}
    {!data.length && <Empty><BarChart3 size={28} />이 기간에 처리 완료된 주문이 없습니다.</Empty>}
    <Pagination page={current} total={total} onPage={go} />
  </section>
}

export function Reports({ orders, catalog, seeDay }: {
  orders: Order[]; catalog: Catalog; seeDay: (date: string) => void
}) {
  const [range, setRange] = useState('7')
  const [from, start] = useState(recentDays(7)[0])
  const [until, end] = useState(recentDays(1)[0])
  const report = salesPeriod(orders, from, until)
  const metrics = [
    ['received', '전체 주문'], ['sum', '완료 매출'], ['average', '평균 주문액'], ['units', '판매 수량'],
  ] as const
  return <>
    <div className="adm-batch adm-dates report-control">
      <SelectField label="분석 기간" value={range} onChange={(value) => {
        setRange(value)
        if (value !== 'custom') {
          const dates = recentDays(Number(value))
          start(dates[0])
          end(dates.at(-1)!)
        }
      }}>
        <option value="1">오늘</option><option value="7">최근 7일</option>
        <option value="30">최근 30일</option><option value="90">최근 90일</option><option value="custom">직접 선택</option>
      </SelectField>
      <label>시작일<input type="date" value={from} max={until} onChange={(e) => { setRange('custom'); start(e.target.value) }} /></label>
      <label>종료일<input type="date" value={until} min={from} onChange={(e) => { setRange('custom'); end(e.target.value) }} /></label>
      <button className="adm-download" disabled={!report} onClick={() => report && downloadCsv('reports', [
        ['주문일 (KST)', '전체', '처리 완료', '취소', '완료 금액', '판매 수량', '평균 주문액', '구매자 수'],
        ...report.rows.map((r) => [r.date, r.received, r.count, r.cancelled, r.sum, r.units, r.average, r.buyers]),
      ])}><Download size={16} />일별 CSV</button>
    </div>
    {!report ? <div className="adm-problem" role="alert">기간을 확인해 주세요. 최대 366일까지 조회할 수 있습니다.</div> : <>
      <div className="adm-metrics report-metrics">
        {metrics.map(([key, label]) => <div key={key}>{label}
          <strong>{key === 'sum' || key === 'average' ? money(report.current[key]) : report.current[key].toLocaleString('ko-KR')}</strong>
          <small>{change(report.current[key], report.previous[key])}</small>
        </div>)}
      </div>
      <p className="adm-sub">주문 접수일 기준 (KST) · 직전 {report.rows.length}일과 비교합니다. 매출과 수량은 배송비를 제외한 처리 완료 주문 기준입니다.</p>
      <div className="studio-split">
        <div className="studio-panel"><Trend rows={report.rows} seeDay={seeDay} /></div>
        <section className="studio-panel">
          <h2>주문 통계</h2>
          <dl className="studio-stats">
            <div><dt>처리 중</dt><dd>{report.current.pending}건</dd></div>
            <div><dt>처리 완료</dt><dd>{report.current.count}건</dd></div>
            <div><dt>취소</dt><dd>{report.current.cancelled}건</dd></div>
            <div><dt>구매 고객</dt><dd>{report.current.buyers}명</dd></div>
            <div><dt>기간 내 재구매 고객</dt><dd>{report.current.repeat}명</dd></div>
          </dl>
          <p className="adm-sub">구매 고객은 연락처 기준입니다.</p>
        </section>
      </div>
      <Ranking catalog={catalog} report={report} />
    </>}
  </>
}
