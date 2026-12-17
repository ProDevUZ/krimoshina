import { useEffect, useState } from 'react'
import { Check, ChevronRight, Download, Inbox } from 'lucide-react'
import type { Order, OrderStatus } from '../types'
import { type Controls, Empty, money, normalized, Pagination, request, SearchField, SelectField, Spinner } from './ui'
import { downloadCsv, koreaDay } from './reports'

const statuses: Record<OrderStatus, string> = {
  new: '신규',
  confirmed: '확인 완료',
  completed: '처리 완료',
  cancelled: '취소',
}
const statusKeys = Object.keys(statuses) as OrderStatus[]
const dateFormatter = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hourCycle: 'h23',
  hour: '2-digit',
  minute: '2-digit',
})

export function Status({ value }: { value: OrderStatus }) {
  return <span className={'adm-chip adm-status-' + value}>{statuses[value]}</span>
}

export type Filters = {
  status: OrderStatus | 'all'
  text: string
  from?: string
  until?: string
  page?: number
}

export function Orders({
  orders,
  filters,
  onFilter,
  onOpen,
}: {
  orders: Order[]
  filters: Filters
  onFilter: (value: Filters) => void
  onOpen: (id: string) => void
}) {
  const { status, text, from = '', until = '' } = filters
  const query = normalized(text)
  const filtered = orders.filter(
    (order) =>
      (status === 'all' || order.status === status) &&
      (!from || koreaDay(order.createdAt) >= from) &&
      (!until || koreaDay(order.createdAt) <= until) &&
      [order.id, order.name, order.phone, order.tracking ?? '', ...order.items.map((i) => i.name)]
        .some((value) => normalized(value).includes(query)),
  )
  const pages = Math.ceil(filtered.length / 20)
  const page = Math.min(filters.page || 1, pages || 1)
  const choices = ['all', ...statusKeys] as const
  return (
    <>
      <div className="adm-status-tabs" role="group" aria-label="주문 상태 필터">
        {choices.map((key) => (
          <button
            key={key}
            aria-pressed={key === status}
            onClick={() => onFilter({ ...filters, status: key, page: 1 })}
          >
            <span>{key === 'all' ? '전체' : statuses[key]}</span>
            <strong>
              {key === 'all' ? orders.length : orders.filter((order) => order.status === key).length}
            </strong>
          </button>
        ))}
      </div>
      <div className="adm-toolbar">
        <h2>
          주문 목록 <span>{filtered.length}</span>
        </h2>
        <SearchField
          value={text}
          placeholder="주문 번호, 이름, 연락처, 상품, 송장 검색"
          onChange={(value) => onFilter({ ...filters, text: value, page: 1 })}
        />
      </div>
      <div className="adm-batch adm-dates">
        <label>시작일<input type="date" value={from} max={until} onChange={(e) => onFilter({ ...filters, from: e.target.value, page: 1 })} /></label>
        <label>종료일<input type="date" value={until} min={from} onChange={(e) => onFilter({ ...filters, until: e.target.value, page: 1 })} /></label>
        {(from || until || text || status !== 'all') && <button className="adm-link" onClick={() => onFilter({ status: 'all', text: '' })}>필터 초기화</button>}
        <button className="adm-download" disabled={!filtered.length} onClick={() => downloadCsv('orders', [
          ['주문 번호', '접수 일시 (한국)', '상태', '상품', '합계', '택배사', '송장 번호'],
          ...filtered.map((o) => [o.id, dateFormatter.format(new Date(o.createdAt)), statuses[o.status],
            o.items.map((i) => [i.name, i.option, '×' + i.quantity].filter(Boolean).join(' ')).join(' / '),
            o.total, o.carrier ?? '', o.tracking ?? '']),
        ])}><Download size={16} /> CSV</button>
      </div>
      <div className="adm-list adm-orders">
        <div className="adm-list-label">
          <span>주문 번호 / 접수 일시 (한국 시간)</span>
          <span>주문자 / 연락처</span>
          <span>상품 합계</span>
          <span>처리 상태</span>
        </div>
        {filtered.slice((page - 1) * 20, page * 20).map((order) => (
          <button key={order.id} className="adm-row" onClick={() => onOpen(order.id)}>
            <span className="adm-ident">
              <b>{order.id}</b>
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
            {!orders.length ? '아직 접수된 주문이 없습니다.' : '조건에 맞는 주문이 없습니다.'}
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
  onSave: (order: Order) => void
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
        <section className="adm-panel">
          <h2>주문 상품</h2>
          {order.items.map((item, index) => (
            <div className="adm-line" key={index}>
              <img alt="" src={item.image} />
              <div>
                <small>{item.artist}</small>
                <b>{item.name}</b>
                <small>
                  {item.option && item.option + ' · '}
                  {money(item.price)} × {item.quantity}개
                </small>
              </div>
              <b>{money(item.price * item.quantity)}</b>
            </div>
          ))}
          <div className="adm-total">
            <b>상품 합계</b>
            <strong>{money(order.total)}</strong>
          </div>
        </section>
        <div className="adm-stack">
          <section className="adm-panel">
            <h2>주문 처리</h2>
            <p className="adm-sub">{dateFormatter.format(new Date(order.createdAt))} (한국 시간)</p>
            <div className="adm-fields adm-shipment">
              <label>택배사<input maxLength={60} value={carrier} disabled={busy} onChange={(e) => setCarrier(e.target.value)} /></label>
              <label>운송장 번호<input maxLength={80} value={tracking} disabled={busy} onChange={(e) => setTracking(e.target.value)} /></label>
              <label>관리자 메모<textarea maxLength={1000} rows={3} value={memo} disabled={busy} onChange={(e) => setMemo(e.target.value)} /></label>
            </div>
            <div className="adm-actions">
              <SelectField
                label="주문 상태"
                value={status}
                disabled={busy}
                onChange={(next) => setStatus(next as OrderStatus)}
              >
                {statusKeys.map((key) => (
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
                      status, memo, carrier, tracking,
                    })
                    onSave(updated)
                    setStatus(updated.status)
                    setMemo(updated.memo ?? '')
                    setCarrier(updated.carrier ?? '')
                    setTracking(updated.tracking ?? '')
                  }, '주문 정보를 저장했습니다.')
                }
              >
                {busy ? <Spinner /> : <Check size={16} />}저장
              </button>
            </div>
          </section>
          <section className="adm-panel">
            <h2>배송 정보</h2>
            <dl className="adm-info">
              <dt>받는 분</dt>
              <dd>{order.name}</dd>
              <dt>연락처</dt>
              <dd>
                <a href={'tel:' + order.phone}>{order.phone}</a>
              </dd>
              <dt>주소</dt>
              <dd>{order.address}</dd>
              <dt>요청 사항</dt>
              <dd>{order.note || '없음'}</dd>
            </dl>
          </section>
        </div>
      </div>
    </>
  )
}
