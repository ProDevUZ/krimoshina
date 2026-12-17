import { useLayoutEffect, useRef, useState } from 'react'
import { BarChart3, Download } from 'lucide-react'
import type { Catalog, Order } from '../types'
import { categoryLabel } from './english'
import { breakdown, downloadCsv, recentDays, salesPeriod } from './reports'
import { Empty, MetricValue, money, Pagination, SelectField } from './ui'

type Period = NonNullable<ReturnType<typeof salesPeriod>>
const compactWon = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 })
type Metric = 'received' | 'sum' | 'units'
type ReportView = {
  period: { range: string; from: string; until: string }
  metric: Metric
  group: Group
  page: number
  scroll?: number
}

// Each history entry owns its report settings. Changing a filter must not add a Back step.
export function saveReportView(patch: Partial<ReportView>) {
  const state = history.state
  const report = { ...state?.report, ...patch }
  if (patch.period || patch.metric) delete report.scroll
  history.replaceState({ ...state, report }, '')
}

function useSetting<K extends keyof ReportView>(key: K, initial: ReportView[K]) {
  const [value, setValue] = useState<ReportView[K]>(() => history.state?.report?.[key] ?? initial)
  return [value, (next: ReportView[K]) => {
    saveReportView({ [key]: next })
    setValue(next)
  }] as const
}

export function Trend({ rows, seeDay }: { rows: Period['rows']; seeDay: (date: string) => void }) {
  const [metric, setMetric] = useSetting('metric', 'received')
  const peak = Math.max(1, ...rows.map((r) => r[metric]))
  const format = (n: number) => metric === 'sum' ? money(n) : n.toLocaleString('en-US')
  const scroll = useRef<HTMLDivElement>(null)
  const tick = (n: number) => metric === 'sum' && n >= 1000 ? '₩' + compactWon.format(n) : format(n)
  const width = Math.max(44, 8 + Math.max(...rows.map((r) => tick(r[metric]).length)) * 8)
  const end = rows.at(-1)?.date
  const savedScroll = useRef<number | undefined>(history.state?.report?.scroll)
  useLayoutEffect(() => {
    const viewport = scroll.current
    if (!viewport) return
    // Fit a whole number of dates, including the wider currency labels.
    const fitDays = () => {
      const visible = Math.max(1, Math.floor(viewport.clientWidth / width))
      viewport.style.setProperty('--trend-width', Math.max(100, rows.length * 100 / visible) + '%')
    }
    fitDays()
    viewport.scrollLeft = savedScroll.current ?? viewport.scrollWidth
    savedScroll.current = undefined
    const observer = new ResizeObserver(fitDays)
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [end, rows.length, metric, width])
  return <section className="trend">
    <div className="adm-section-title">
      <h2>Daily trend</h2>
      <div className="studio-switch">
        {(['received', 'sum', 'units'] as const).map((key, i) =>
          <button key={key} aria-pressed={key === metric} onClick={() => setMetric(key)}>{['Orders', 'Revenue', 'Units'][i]}</button>)}
      </div>
    </div>
    <div className="trend-scroll" ref={scroll}>
      <div className="trend-bars" style={{ minWidth: rows.length * width }}>
        {rows.map((row) => <button key={row.date} title={format(row[metric])} onClick={() => {
          saveReportView({ scroll: scroll.current?.scrollLeft })
          seeDay(row.date)
        }} aria-label={'View orders for ' + row.date + ' · ' + format(row[metric])}>
          <i style={{ height: 100 * row[metric] / peak + '%' }}><b>{tick(row[metric])}</b></i>
          <small>{row.date.slice(5).replace('-', '/')}</small>
        </button>)}
      </div>
    </div>
    <p className="adm-sub">Select a date to view its orders.</p>
  </section>
}

function change(value: number, before: number) {
  if (!before) return value ? 'Previously 0' : 'No change'
  const rate = (value - before) / before * 100
  return rate === 0 ? 'No change' : (rate > 0 ? '+' : '') + rate.toFixed(1) + '%'
}

const groups = { product: 'By product', artist: 'By artist', category: 'By category', option: 'By version' }
type Group = keyof typeof groups

function Ranking({ catalog, report }: { catalog: Catalog; report: Period }) {
  const [group, select] = useSetting('group', 'product')
  const [page, go] = useSetting('page', 1)
  const names = new Map(catalog.categories.map((c) => [c.id, categoryLabel(c.name)]))
  const categories = new Map(catalog.products.map((p) => [p.id, names.get(p.categoryId) ?? 'Other']))
  const data = group === 'product' ? [...report.current.products].sort((a, b) => b.amount - a.amount) :
    breakdown(report.period, group, categories)
  const total = Math.ceil(data.length / 10)
  const current = Math.min(page, total || 1)
  return <section className="studio-panel ranking">
    <div className="adm-section-title">
      <h2>Sales ranking</h2>
      <SelectField label="Group by" value={group} onChange={(id) => { select(id as Group); go(1) }}>
        {Object.entries(groups).map(([key, name]) => <option value={key} key={key}>{name}</option>)}
      </SelectField>
      <button className="adm-download" disabled={!data.length} onClick={() => downloadCsv('ranking', [
        [groups[group], 'Units sold', 'Revenue'], ...data.map((r) => [r.name, r.count, r.amount]),
      ])}><Download size={16} />CSV</button>
    </div>
    {group === 'category' && <p className="adm-sub">Based on current categories. Deleted products are grouped separately.</p>}
    {data.slice((current - 1) * 10, current * 10).map((r, i) => <div key={i} className="rank-row">
      <b>{(current - 1) * 10 + i + 1}</b>
      {'image' in r && typeof r.image === 'string' && <img src={r.image} alt="" />}
      <span>{r.name}<i style={{ width: r.amount / data[0].amount * 100 + '%' }} /></span>
      <small>{r.count}</small><strong>{money(r.amount)}</strong>
    </div>)}
    {!data.length && <Empty><BarChart3 size={28} />No completed orders in this period.</Empty>}
    <Pagination page={current} total={total} onPage={go} />
  </section>
}

export function Reports({ orders, catalog, seeDay }: {
  orders: Order[]; catalog: Catalog; seeDay: (date: string) => void
}) {
  const week = recentDays(7)
  const [{ range, from, until }, setPeriod] = useSetting('period', { range: '7', from: week[0], until: week[6] })
  const report = salesPeriod(orders, from, until)
  const metrics = [
    ['received', 'Total orders'], ['sum', 'Revenue'], ['average', 'Avg. order value'], ['units', 'Units sold'],
  ] as const
  return <>
    <div className="adm-batch adm-dates report-control">
      <SelectField label="Date range" value={range} onChange={(value) => {
        if (value === 'custom') setPeriod({ range: value, from, until })
        else {
          const dates = recentDays(Number(value))
          setPeriod({ range: value, from: dates[0], until: dates.at(-1)! })
        }
      }}>
        <option value="1">Today</option><option value="7">Last 7 days</option>
        <option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="custom">Custom</option>
      </SelectField>
      <label>From<input type="date" value={from} max={until} onChange={(e) => setPeriod({ range: 'custom', from: e.target.value, until })} /></label>
      <label>To<input type="date" value={until} min={from} onChange={(e) => setPeriod({ range: 'custom', from, until: e.target.value })} /></label>
      <button className="adm-download" disabled={!report} onClick={() => report && downloadCsv('reports', [
        ['Order date (KST)', 'All', 'Completed', 'Cancelled', 'Revenue (KRW)', 'Units sold', 'Avg. order value', 'Buyers'],
        ...report.rows.map((r) => [r.date, r.received, r.count, r.cancelled, r.sum, r.units, r.average, r.buyers]),
      ])}><Download size={16} />Daily CSV</button>
    </div>
    {!report ? <div className="adm-problem" role="alert">Choose a valid date range of up to 366 days.</div> : <>
      <div className="adm-metrics report-metrics">
        {metrics.map(([key, label]) => <div key={key}>{label}
          <MetricValue value={key === 'sum' || key === 'average' ? money(report.current[key]) : report.current[key].toLocaleString('en-US')} />
          <small>{change(report.current[key], report.previous[key])}</small>
        </div>)}
      </div>
      <p className="adm-sub">Compared with the previous {report.rows.length === 1 ? 'day' : report.rows.length + ' days'} by order date (KST). Revenue and units include completed orders only, excluding shipping.</p>
      <div className="studio-split">
        <div className="studio-panel"><Trend rows={report.rows} seeDay={seeDay} /></div>
        <section className="studio-panel">
          <h2>Order breakdown</h2>
          <dl className="studio-stats">
            <div><dt>Pending</dt><dd>{report.current.pending}</dd></div>
            <div><dt>Completed</dt><dd>{report.current.count}</dd></div>
            <div><dt>Cancelled</dt><dd>{report.current.cancelled}</dd></div>
            <div><dt>Buyers</dt><dd>{report.current.buyers}</dd></div>
            <div><dt>Repeat buyers</dt><dd>{report.current.repeat}</dd></div>
          </dl>
          <p className="adm-sub">Buyers are counted by phone number.</p>
        </section>
      </div>
      <Ranking catalog={catalog} report={report} />
    </>}
  </>
}
