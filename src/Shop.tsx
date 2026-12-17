import { useEffect, useRef, useState } from 'react'
import { ArrowDownWideNarrow, ArrowUpRight, Check, ChevronDown, X } from 'lucide-react'
import { Header } from './Header'
import { Showcase, Spark } from './Showcase'
import { Brand, Empty, ProductGrid } from './parts'
import { Link, listing, navigate, productUrl, url } from './nav'
import { shelf } from './display'
import { matches, useStore } from './state'
import { Checkout, Receipt } from './Checkout'
import { ProductDetail } from './ProductDetail'

function CategoryTabs({ active, query = '', onSelect }: {
  active: string
  query?: string
  onSelect?: (id: string) => void
}) {
  const { categories } = useStore()
  const [expanded, setExpanded] = useState(false)
  const tabs = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const row = tabs.current
    const current = row?.querySelector<HTMLElement>('[aria-current], [aria-pressed="true"]')
    if (!row || !current || expanded || row.scrollWidth <= row.clientWidth) return
    row.scrollLeft = current.offsetLeft - (row.clientWidth - current.offsetWidth) / 2
  }, [active, expanded])
  return (
    <nav className="category-tabs" aria-label={onSelect ? '신상품 카테고리' : '카테고리'}>
      <div ref={tabs} className={expanded ? 'filter-tabs expanded' : 'filter-tabs'}>
        {[{ id: '', name: '전체' }, ...categories].map((c) => onSelect ? (
          <button key={c.id} aria-pressed={c.id === active} onClick={() => {
            onSelect(c.id)
            setExpanded(false)
          }}>
            {c.name}
          </button>
        ) : (
          <Link key={c.id} to={listing(c.id, query)} aria-current={active === c.id ? 'page' : undefined}>
            {active === c.id && <Spark />}
            {c.name}
          </Link>
        ))}
      </div>
      {categories.length > 4 && (
        <button className="toggle-tabs" aria-label={expanded ? '카테고리 접기' : '카테고리 펼치기'}
          aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          <ChevronDown size={18} />
        </button>
      )}
    </nav>
  )
}

function Home() {
  const { products, settings } = useStore()
  const [filter, select] = useState('')
  const items = filter ? products.filter((p) => p.categoryId === filter) : shelf(products, settings.featuredIds)
  return (
    <>
      <Showcase />
      <section className="wrap drops">
        <div className="drop-head">
          <h2>
            <span>New</span> Drops
            <Spark />
          </h2>
          <CategoryTabs active={filter} onSelect={select} />
          <Link to={listing(filter)} className="see-all">
            전체 보기
            <ArrowUpRight size={18} aria-hidden="true" />
          </Link>
        </div>
        {items.length ? (
          <ProductGrid items={items.slice(0, 10)} />
        ) : (
          <Empty title="새 상품을 준비하고 있어요." />
        )}
      </section>
    </>
  )
}

function Listing({ page }: { page: URL }) {
  const { categories, products, likes } = useStore()
  const wish = page.pathname === '/wishlist'
  const q = page.searchParams.get('q') || ''
  const cat = page.searchParams.get('category') || ''
  const sort = page.searchParams.get('sort') || 'featured'
  const items = products.filter((p) =>
    wish ? likes.includes(p.id) : (!cat || p.categoryId === cat) && matches(p, q),
  )
  if (sort === 'new') items.sort((a, b) => (b.releaseDate ?? '').localeCompare(a.releaseDate ?? ''))
  if (sort === 'low' || sort === 'high') items.sort((a, b) => (a.price - b.price) * (sort === 'low' ? 1 : -1))
  return (
    <section className="wrap listing">
      <div className="listing-title">
        <h1>
          {wish
            ? '찜한 상품'
            : q
              ? '‘' + q + '’ 검색 결과'
              : categories.find((c) => c.id === cat)?.name || '전체 상품'}
          <small>{items.length}개</small>
        </h1>
        {q && (
          <Link to={listing(cat)} aria-label="검색어 지우기" className="icon-btn">
            <X />
          </Link>
        )}
      </div>
      <div className="catalog-controls">
        {!wish && <CategoryTabs active={cat} query={q} />}
        <div className="sort-row">
          <label className="order-by">
            <ArrowDownWideNarrow size={17} aria-hidden="true" />
            <select aria-label="상품 정렬" value={sort} onChange={(e) => {
              const params = new URLSearchParams(page.search)
              if (e.target.value === 'featured') params.delete('sort')
              else params.set('sort', e.target.value)
              navigate(page.pathname + (params.size ? '?' + params : ''), true)
            }}>
              <option value="featured">추천순</option>
              <option value="new">최신 발매순</option>
              <option value="low">낮은 가격순</option>
              <option value="high">높은 가격순</option>
            </select>
            <ChevronDown size={16} aria-hidden="true" />
          </label>
        </div>
      </div>
      {items.length ? (
        <ProductGrid items={items} />
      ) : (
        <Empty title={wish ? '아직 찜한 상품이 없어요.' : '조건에 맞는 상품이 없어요.'} />
      )}
    </section>
  )
}

const titles: Record<string, string> = {
  '/': 'K-pop Store',
  '/catalog': '전체 상품',
  '/wishlist': '찜한 상품',
  '/cart': '장바구니',
  '/checkout': '주문서 작성',
  '/received': '주문 접수',
}

export function Shop({ page }: { page: URL }) {
  const { products, message, show, settings, delivery } = useStore()
  const path = page.pathname
  const p = products.find((x) => productUrl(x.id) === path)
  useEffect(() => {
    document.title = (p?.name || titles[path] || '상품 없음') + ' | ONBEAT'
    show(null)
  }, [page.href, p, show])
  return (
    <div className={p ? 'shop product-page' : 'shop'}>
      {settings.notice && <p className="store-notice">{settings.notice}</p>}
      <Header page={page} />
      <main key={page.href}>
        {path === '/' ? (
          <Home />
        ) : path === '/catalog' || path === '/wishlist' ? (
          <Listing page={page} />
        ) : p ? (
          <ProductDetail key={JSON.stringify([p.id, p.options, p.images.length])} item={p} initialVersion={page.searchParams.get('version')} />
        ) : path === '/cart' || path === '/checkout' ? (
          <Checkout edit={path === '/cart'} />
        ) : path === '/received' ? (
          <Receipt />
        ) : (
          <Empty title="상품을 찾을 수 없어요." />
        )}
      </main>
      <footer className="store-footer">
        <div className="wrap">
          <div className="foot-row">
            <Brand />
            <nav>
              <Link to="/catalog">전체 상품</Link>
              <Link to="/wishlist">찜한 상품</Link>
              <Link to="/cart">장바구니</Link>
              <a href={url('/admin')}>관리자</a>
            </nav>
          </div>
          <p>{delivery}</p>
        </div>
      </footer>
      {message && (
        <div className="shop-toast" role="status">
          <Check size={17} />
          {message.text}
          {message.link && <Link to={message.link}>바로가기</Link>}
        </div>
      )}
    </div>
  )
}
