import { useState } from 'react'
import { ChevronRight, Download, PackageOpen } from 'lucide-react'
import type { Catalog, Product } from '../types'
import type { CatalogChange, ProductAction } from '../management'
import { selling } from '../inventory'
import { categoryLabel } from './english'
import { downloadCsv } from './reports'
import { Empty, money, normalized, Pagination, SearchField, SelectField } from './ui'

export const allProducts = { text: '', status: 'all', category: 'all', artist: '', sort: 'new', page: 1 }
const actions = {
  publish: 'Publish', hide: 'Hide', soldOut: 'Mark as sold out', restock: 'Resume sales', move: 'Move to category', price: 'Change price',
}
const labels = { selling: 'On sale', soldOut: 'Sold out', hidden: 'Hidden' }
const statusOf = (p: Product) => !p.visible ? 'hidden' : selling(p) ? 'selling' : 'soldOut'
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
  const [action, setAction] = useState<ProductAction | 'price'>('soldOut')
  const [price, setPrice] = useState('')
  const [moveTo, setMoveTo] = useState(categories[0]?.id)
  const { category, artist, text, status, sort } = filters
  const names = new Map(categories.map((c) => [c.id, c.name]))
  const artists = [...new Set(products.map((p) => p.artist))].sort((a, b) => a.localeCompare(b, 'en'))
  const search = normalized(text)
  const result = products.filter((p) =>
    (category === 'all' || p.categoryId === category) &&
    (!artist || p.artist === artist) &&
    (status === 'all' || statusOf(p) === status || (status === 'low' && p.stock !== undefined && p.stock <= 5 && p.stock > 0)) &&
    [p.name, p.artist, names.get(p.categoryId) ?? '', categoryLabel(names.get(p.categoryId) ?? ''), p.id].some((value) => normalized(value).includes(search)))
  if (sort === 'price') result.sort((a, b) => a.price - b.price)
  if (sort === 'high') result.sort((a, b) => b.price - a.price)
  if (sort === 'name') result.sort((a, b) => a.name.localeCompare(b.name, 'en'))
  const pages = Math.ceil(result.length / pageSize)
  const page = Math.min(filters.page, pages || 1)
  const shown = result.slice((page - 1) * pageSize, page * pageSize)
  function change(patch: Partial<Filters>) {
    onFilter({ ...filters, page: 1, ...patch })
    select([])
  }
  function apply() {
    if (action === 'price') {
      if (window.confirm('Set the price of all selected products (' + selected.length + ') to ' + money(Number(price)) + '?'))
        update({ action, ids: selected, price: Number(price) }, () => select([]))
      return
    }
    const title = action === 'move' ? 'Move to ' + categoryLabel(names.get(moveTo) ?? '') : actions[action as keyof typeof actions]
    if (window.confirm('Apply “' + title + '” to the selected products (' + selected.length + ')?'))
      update({ action, ids: selected, categoryId: moveTo }, () => select([]))
  }
  return (
    <>
      <div className="stock-summary">
        {Object.entries({ all: 'All', ...labels, low: 'Low stock' }).map(([id, label]) =>
          <button key={id} aria-pressed={status === id} onClick={() => change({ status: id })}>{label}
            <b>{products.filter((p) => id === 'all' || (id === 'low' ? p.stock && p.stock <= 5 : statusOf(p) === id)).length}</b>
          </button>)}
      </div>
      <div className="adm-toolbar">
        <h2>Product list <span>{result.length}</span></h2>
        <SearchField value={text} onChange={(text) => change({ text })} placeholder="Search products, artists or categories" />
      </div>
      <div className={category === 'all' ? 'adm-filters' : 'adm-filters adm-category-filtered'}>
        <SelectField label="Filter by category" value={category} onChange={(category) => change({ category })}>
          <option value="all">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{categoryLabel(c.name)}</option>)}
        </SelectField>
        <SelectField label="Filter by artist" value={artist} onChange={(artist) => change({ artist })}>
          <option value="">All artists</option>
          {artists.map((name) => <option key={name}>{name}</option>)}
        </SelectField>
        <SelectField label="Status" value={status} onChange={(status) => change({ status })}>
          <option value="all">All statuses</option>
          <option value="low">5 or fewer left</option>
          {Object.entries(labels).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
        </SelectField>
        <SelectField label="Sort by" value={sort} onChange={(sort) => change({ sort })}>
          <option value="new">Newest first</option><option value="price">Price low to high</option>
          <option value="high">Price high to low</option><option value="name">Name A–Z</option>
        </SelectField>
      </div>
      <div className="adm-batch">
        <label>
          <input type="checkbox" disabled={busy || !shown.length}
            checked={!!shown.length && shown.every((p) => selected.includes(p.id))}
            onChange={(e) => select(e.target.checked ? shown.map((p) => p.id) : [])} />
          {selected.length ? selected.length + ' selected' : 'Select page'}
        </label>
        {selected.length > 0 ? <>
          {result.length > shown.length && result.length <= 100 && selected.length < result.length &&
            <button className="adm-link" disabled={busy} onClick={() => select(result.map((p) => p.id))}>Select all {result.length} results</button>}
          <SelectField label="Bulk action" value={action} disabled={busy} onChange={(v) => setAction(v as typeof action)}>
            {Object.entries(actions).map(([key, name]) => <option key={key} value={key}>{name}</option>)}
          </SelectField>
          {action === 'move' && <SelectField label="Destination category" disabled={busy} value={moveTo} onChange={setMoveTo}>
            {categories.map((c) => <option key={c.id} value={c.id}>{categoryLabel(c.name)}</option>)}
          </SelectField>}
          {action === 'price' && <input type="number" min="1" max="999999999" value={price} placeholder="Price (KRW)"
            className="batch-price" aria-label="New price" onChange={(e) => setPrice(e.target.value)} />}
          <button className="adm-btn" disabled={busy || (action === 'price' && (!Number.isInteger(+price) || +price < 1 || +price > 999999999))} onClick={apply}>Apply</button>
        </> : <>
          {(category !== 'all' || artist || text || status !== 'all') &&
            <button className="adm-link" onClick={() => change(allProducts)}>Reset filters</button>}
          <button className="adm-download" disabled={!result.length} onClick={() => downloadCsv('products', [
            ['Product ID', 'Product name', 'Artist', 'Category', 'Price', 'Status', 'Stock', 'Options'],
            ...result.map((p) => [p.id, p.name, p.artist, categoryLabel(names.get(p.categoryId) ?? ''), p.price, labels[statusOf(p)], p.stock ?? 'Unlimited', p.options.join(', ')]),
          ])}><Download size={16} /> CSV</button>
        </>}
      </div>
      <div className="adm-list adm-products">
        <div className="adm-list-label">
          <span>Product name</span><span>Category</span><span>Price</span><span>Status</span>
        </div>
        {shown.map((p) => (
          <div className="adm-select-row" key={p.id}>
            <label>
              <input type="checkbox" aria-label={'Select ' + p.name} disabled={busy} checked={selected.includes(p.id)}
                onChange={(event) => select(event.target.checked ? [...selected, p.id] : selected.filter((id) => id !== p.id))} />
            </label>
            <button className="adm-row" onClick={() => onOpen(p.id)}>
              <span className="adm-product-title">
                <img loading="lazy" src={p.images[0]} alt="" />
                <span><small>{p.artist}{p.options.length > 1 && <em> · {p.options.length} versions</em>}</small><b>{p.name}</b></span>
              </span>
              <span className="adm-category">{categoryLabel(names.get(p.categoryId) ?? '')}</span>
              <b className="adm-value">{money(p.price)}{p.stock !== undefined && <small>Stock {p.stock}</small>}</b>
              <span className={'adm-chip ' + (!p.visible ? 'adm-hidden' : selling(p) ? 'adm-status-completed' : 'adm-status-new')}>
                {labels[statusOf(p)]}
              </span>
              <ChevronRight className="adm-row-mark" size={18} aria-hidden="true" />
            </button>
          </div>
        ))}
        {!result.length && <Empty><PackageOpen size={30} />No matching products.</Empty>}
      </div>
      <Pagination total={pages} page={page} onPage={(page) => change({ page })} />
    </>
  )
}
