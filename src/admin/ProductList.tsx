import { useState } from 'react'
import { ChevronRight, Download, PackageOpen } from 'lucide-react'
import type { Catalog, Product } from '../types'
import type { CatalogChange, ProductAction } from '../management'
import { downloadCsv } from './reports'
import { Empty, money, normalized, Pagination, SearchField, SelectField } from './ui'

export const allProducts = { text: '', status: 'all', category: 'all', artist: '', sort: 'new', page: 1 }
const actions = {
  publish: '공개', hide: '비공개', soldOut: '품절 처리', restock: '판매 재개', move: '카테고리 이동',
}
const labels = { selling: '판매 중', soldOut: '품절', hidden: '비공개' }
const statusOf = (p: Product) => !p.visible ? 'hidden' : p.available ? 'selling' : 'soldOut'
const pageSize = 15
type Filters = typeof allProducts

export function ProductList({ catalog, filters, onFilter, onOpen, update, busy }: {
  catalog: Catalog
  filters: Filters
  onFilter: (next: Filters) => void
  onOpen: (id: string) => void
  update: (body: CatalogChange, done: () => void) => void
  busy: boolean
}) {
  const { categories, products } = catalog
  const [selected, select] = useState<string[]>([])
  const [action, setAction] = useState<ProductAction>('soldOut')
  const [moveTo, setMoveTo] = useState(categories[0]?.id)
  const { category, artist, text, status, sort } = filters
  const names = new Map(categories.map((c) => [c.id, c.name]))
  const artists = [...new Set(products.map((p) => p.artist))].sort((a, b) => a.localeCompare(b, 'ko'))
  const search = normalized(text)
  const result = products.filter((p) =>
    (category === 'all' || p.categoryId === category) &&
    (!artist || p.artist === artist) &&
    (status === 'all' || statusOf(p) === status) &&
    [p.name, p.artist, names.get(p.categoryId) ?? '', p.id].some((value) => normalized(value).includes(search)))
  if (sort === 'price') result.sort((a, b) => a.price - b.price)
  if (sort === 'high') result.sort((a, b) => b.price - a.price)
  if (sort === 'name') result.sort((a, b) => a.name.localeCompare(b.name, 'ko'))
  const pages = Math.ceil(result.length / pageSize)
  const page = Math.min(filters.page, pages || 1)
  const shown = result.slice((page - 1) * pageSize, page * pageSize)
  function change(patch: Partial<Filters>) {
    onFilter({ ...filters, page: 1, ...patch })
    select([])
  }
  function apply() {
    const title = action === 'move' ? names.get(moveTo) + ' 카테고리로 이동' : actions[action as keyof typeof actions]
    if (window.confirm('선택한 상품 ' + selected.length + '개에 ‘' + title + '’ 작업을 적용할까요?'))
      update({ action, ids: selected, categoryId: moveTo }, () => select([]))
  }
  return (
    <>
      <div className="adm-toolbar">
        <h2>상품 목록 <span>{result.length}</span></h2>
        <SearchField value={text} onChange={(text) => change({ text })} placeholder="상품명, 아티스트, 카테고리 검색" />
      </div>
      <div className="adm-filters">
        <SelectField label="카테고리 필터" value={category} onChange={(category) => change({ category })}>
          <option value="all">전체 카테고리</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </SelectField>
        <SelectField label="아티스트 필터" value={artist} onChange={(artist) => change({ artist })}>
          <option value="">전체 아티스트</option>
          {artists.map((name) => <option key={name}>{name}</option>)}
        </SelectField>
        <SelectField label="판매 상태" value={status} onChange={(status) => change({ status })}>
          <option value="all">전체 상태</option>
          {Object.entries(labels).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
        </SelectField>
        <SelectField label="정렬" value={sort} onChange={(sort) => change({ sort })}>
          <option value="new">최신 등록순</option><option value="price">낮은 가격순</option>
          <option value="high">높은 가격순</option><option value="name">이름순</option>
        </SelectField>
      </div>
      <div className="adm-batch">
        <label>
          <input type="checkbox" disabled={busy || !shown.length}
            checked={!!shown.length && selected.length === shown.length}
            onChange={(e) => select(e.target.checked ? shown.map((p) => p.id) : [])} />
          {selected.length ? selected.length + '개 선택' : '이 페이지 전체 선택'}
        </label>
        {selected.length > 0 ? <>
          <SelectField label="일괄 작업" value={action} disabled={busy} onChange={(v) => setAction(v as ProductAction)}>
            {Object.entries(actions).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </SelectField>
          {action === 'move' && <SelectField label="이동할 카테고리" disabled={busy} value={moveTo} onChange={setMoveTo}>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </SelectField>}
          <button className="adm-btn" disabled={busy} onClick={apply}>적용</button>
        </> : <>
          {(category !== 'all' || artist || text || status !== 'all') &&
            <button className="adm-link" onClick={() => change(allProducts)}>필터 초기화</button>}
          <button className="adm-download" disabled={!result.length} onClick={() => downloadCsv('products', [
            ['상품 번호', '상품명', '아티스트', '카테고리', '가격', '상태', '옵션'],
            ...result.map((p) => [p.id, p.name, p.artist, names.get(p.categoryId) ?? '', p.price, labels[statusOf(p)], p.options.join(', ')]),
          ])}><Download size={16} /> CSV</button>
        </>}
      </div>
      <div className="adm-list adm-products">
        <div className="adm-list-label">
          <span>상품명</span><span>카테고리</span><span>가격</span><span>판매 상태</span>
        </div>
        {shown.map((p) => (
          <div className="adm-select-row" key={p.id}>
            <label>
              <input type="checkbox" aria-label={p.name + ' 선택'} disabled={busy} checked={selected.includes(p.id)}
                onChange={(event) => select(event.target.checked ? [...selected, p.id] : selected.filter((id) => id !== p.id))} />
            </label>
            <button className="adm-row" onClick={() => onOpen(p.id)}>
              <span className="adm-product-title">
                <img loading="lazy" src={p.images[0]} alt="" />
                <span><small>{p.artist}</small><b>{p.name}</b></span>
              </span>
              <span className="adm-category">{names.get(p.categoryId)}</span>
              <b className="adm-value">{money(p.price)}</b>
              <span className={'adm-chip ' + (!p.visible ? 'adm-hidden' : p.available ? 'adm-status-completed' : 'adm-status-new')}>
                {labels[statusOf(p)]}
              </span>
              <ChevronRight className="adm-row-mark" size={18} aria-hidden="true" />
            </button>
          </div>
        ))}
        {!result.length && <Empty><PackageOpen size={30} />조건에 맞는 상품이 없습니다.</Empty>}
      </div>
      <Pagination total={pages} page={page} onPage={(page) => change({ page })} />
    </>
  )
}
