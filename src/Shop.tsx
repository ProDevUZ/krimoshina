import { useEffect, useState } from 'react'
import { Check, ChevronDown, ChevronLeft, ChevronRight, Plus, ShoppingBag, X } from 'lucide-react'
import { Header } from './Header'
import { Showcase, Spark } from './Showcase'
import { Brand, Counter, Empty, Like, ProductGrid } from './parts'
import { Link, listing, productUrl, url } from './nav'
import { delivery, matches, useStore, won } from './state'
import { Checkout, Receipt } from './Checkout'
import type { Product } from './types'

function Home() {
  const { products, categories } = useStore()
  const [filter, select] = useState('')
  const items = products.filter((p) => !filter || p.categoryId === filter)
  return (
    <>
      <Showcase />
      <section className="wrap drops">
        <div className="drop-head">
          <h2>
            New Drops
            <Spark />
          </h2>
          <div className="filter-tabs" aria-label="신상품 카테고리">
            {[{ id: '', name: '전체' }, ...categories].map((c) => (
              <button key={c.id} aria-pressed={c.id === filter} onClick={() => select(c.id)}>
                {c.name}
              </button>
            ))}
          </div>
          <Link to={listing(filter)} className="see-all">
            전체 보기
            <Plus size={17} />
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
  const [sort, order] = useState('new')
  const items = products.filter((p) =>
    wish ? likes.includes(p.id) : (!cat || p.categoryId === cat) && matches(p, q),
  )
  if (sort !== 'new') items.sort((a, b) => (a.price - b.price) * (sort === 'low' ? 1 : -1))
  return (
    <section className="wrap listing">
      <h1>
        {wish
          ? '찜한 상품'
          : q
            ? '‘' + q + '’ 검색 결과'
            : categories.find((c) => c.id === cat)?.name || '전체 상품'}
        {q && (
          <Link to={listing(cat)} aria-label="검색어 지우기" className="icon-btn">
            <X />
          </Link>
        )}
      </h1>
      <div className="catalog-controls">
        {!wish && (
          <nav className="filter-tabs" aria-label="카테고리">
            {[{ id: '', name: '전체' }, ...categories].map((c) => (
              <Link key={c.id} to={listing(c.id, q)} aria-current={cat === c.id ? 'page' : undefined}>
                {c.name}
              </Link>
            ))}
          </nav>
        )}
        <div className="sort-row">
          <span>총 {items.length}개</span>
          <label className="order-by">
            <select aria-label="상품 정렬" value={sort} onChange={(e) => order(e.target.value)}>
              <option value="new">신상품순</option>
              <option value="low">낮은 가격순</option>
              <option value="high">높은 가격순</option>
            </select>
            <ChevronDown size={16} />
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

function Detail({ item: p }: { item: Product }) {
  const { products, categories, add, toast } = useStore()
  const [photo, view] = useState(0)
  const [quantity, set] = useState(1)
  const [option, choose] = useState(p.options[0] || '')
  const related = products
    .filter((x) => x.id !== p.id && (x.categoryId === p.categoryId || x.artist === p.artist))
    .slice(0, 5)
  function put() {
    if (!add(p, option, quantity)) return
    toast('장바구니에 담았어요.', '/cart')
  }
  return (
    <section className="wrap detail">
      <Link className="back-link" to={listing(p.categoryId)}>
        <ChevronLeft size={17} />
        {categories.find((c) => c.id === p.categoryId)?.name}
      </Link>
      <div className="detail-layout">
        <div className="gallery">
          <div className="main-photo">
            <img
              key={photo}
              className={/\/(rush|love|volt|sky)\.webp$/.test(p.images[photo]) ? 'wide-photo' : ''}
              src={p.images[photo]}
              alt={p.name + ' ' + (photo + 1)}
            />
            {p.images.length > 1 && (
              <>
                <button
                  aria-label="이전 이미지"
                  onClick={() => view((photo + p.images.length - 1) % p.images.length)}
                >
                  <ChevronLeft />
                </button>
                <button aria-label="다음 이미지" onClick={() => view((photo + 1) % p.images.length)}>
                  <ChevronRight />
                </button>
              </>
            )}
          </div>
          {p.images.length > 1 && (
            <div className="thumbs">
              {p.images.map((src, i) => (
                <button
                  key={i}
                  aria-label={'이미지 ' + (i + 1)}
                  aria-pressed={i === photo}
                  onClick={() => view(i)}
                >
                  <img src={src} alt="" />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="details">
          <div className="byline">
            <Link to={listing('', p.artist)}>{p.artist}</Link>
            <Like p={p} />
          </div>
          <h1>{p.name}</h1>
          <strong className="unit-price">{won(p.price)}</strong>
          <p className="story">{p.description}</p>
          <div className="buy-options">
            <div className="purchase-row">
              판매 상태<b>{p.available ? '구매 가능' : '품절'}</b>
            </div>
            {!!p.options.length && (
              <div className="purchase-row">
                <span>옵션</span>
                <div className="variants">
                  {p.options.map((o) => (
                    <button key={o} aria-pressed={option === o} onClick={() => choose(o)}>
                      {o}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {p.available && (
              <div className="purchase-row">
                수량
                <Counter n={quantity} set={set} />
              </div>
            )}
          </div>
          <div className="purchase-row total">
            총 상품 금액<strong>{won(p.price * quantity)}</strong>
          </div>
          <div className="buy-buttons">
            <button className="btn" disabled={!p.available} onClick={() => put()}>
              <ShoppingBag size={19} />
              {p.available ? '장바구니 담기' : '품절'}
            </button>
          </div>
          <p className="shipping-note">{delivery}</p>
        </div>
      </div>
      {!!related.length && (
        <div className="related">
          <h2>함께 보면 좋은 상품</h2>
          <ProductGrid items={related} />
        </div>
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
  const { products, message, show } = useStore()
  const path = page.pathname
  const p = products.find((x) => productUrl(x.id) === path)
  useEffect(() => {
    document.title = (p?.name || titles[path] || '상품 없음') + ' | ONBEAT'
    show(null)
  }, [page.href, p, show])
  return (
    <div className="shop">
      <Header page={page} />
      <main key={page.href}>
        {path === '/' ? (
          <Home />
        ) : path === '/catalog' || path === '/wishlist' ? (
          <Listing page={page} />
        ) : p ? (
          <Detail key={JSON.stringify([p.id, p.options, p.images.length])} item={p} />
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
          <p>주문은 담당자가 확인한 후 연락드립니다. {delivery}</p>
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
