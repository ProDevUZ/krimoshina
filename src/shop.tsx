import { Empty, Failed, I, Loading, Logo, mount, Spark, useData } from './ui.js'
import { brand, shipping, won, type Catalog, type Product } from './model.js'
import { Browse, Counter, Context, useShop, useStore } from './cart.js'
import { Checkout, Receipt } from './checkout.js'
const { useEffect, useState, useRef } = React
const params = new URLSearchParams(location.search),
  path = location.pathname
const cat = Number(params.get('category')) || 0,
  query = params.get('q') || ''
const href = (id: number) => '/product/' + id
const catalog = (id = 0, q = '') =>
  '/catalog' +
  (id || q
    ? '?' + new URLSearchParams({ ...(id ? { category: String(id) } : {}), ...(q ? { q } : {}) })
    : '')
function Header() {
  const { categories, count } = useStore()
  const [search, show] = useState(false)
  const [menu, open] = useState(false)
  const nav = (
    <>
      <a href="/" className={path === '/' ? 'active' : ''}>
        홈
      </a>
      <a href="/catalog" className={path === '/catalog' && !cat ? 'active' : ''}>
        전체 상품
      </a>
      {categories.map((c) => (
        <a key={c.id} className={cat === c.id ? 'active' : ''} href={catalog(c.id)}>
          {c.name}
        </a>
      ))}
    </>
  )
  const bag = (
    <a href="/cart" className="icon bag" aria-label={'장바구니 ' + count + '개'}>
      <I name="ShoppingBag" size={24} />
      <b>{count}</b>
    </a>
  )
  const form = (
    <form className="search" action="/catalog">
      <input
        name="q"
        defaultValue={query}
        placeholder="아티스트, 상품 검색"
        aria-label="검색어"
        maxLength={80}
      />
      <button aria-label="검색">
        <I name="Search" size={20} />
      </button>
    </form>
  )
  return (
    <>
      <header
        onKeyDown={(e) => {
          if (e.key === 'Escape') {
            show(false)
            open(false)
          }
        }}
      >
        <div className="wrap top">
          <button
            className="icon mob"
            aria-label="메뉴"
            aria-expanded={menu}
            onClick={() => {
              open(!menu)
              show(false)
            }}
          >
            <I name={menu ? 'X' : 'Menu'} size={24} />
          </button>
          <Logo />
          <nav>{nav}</nav>
          <div className="tools">
            {form}
            <button
              className="icon mob"
              aria-label="검색 열기"
              aria-expanded={search}
              onClick={() => {
                show(!search)
                open(false)
                setTimeout(() =>
                  document.querySelector<HTMLInputElement>('.searchMobile input')?.focus()
                )
              }}
            >
              <I name={search ? 'X' : 'Search'} size={23} />
            </button>
            <a className="icon wish" aria-label="찜한 상품" href="/wishlist">
              <I name="Heart" size={24} />
            </a>
            {bag}
          </div>
        </div>
        {search && <div className="searchMobile">{form}</div>}
        {menu && <div className="menu">{nav}</div>}
      </header>
      <div className="dock">
        <a className={path === '/' ? 'on' : ''} href="/">
          <I name="House" />홈
        </a>
        <a className={path === '/catalog' ? 'on' : ''} href="/catalog">
          <I name="LayoutGrid" />
          카테고리
        </a>
        <a className={path === '/wishlist' ? 'on' : ''} href="/wishlist">
          <I name="Heart" />찜
        </a>
        <a className={path === '/cart' ? 'on' : ''} href="/cart">
          <I name="ShoppingBag" />
          장바구니{count ? ' (' + count + ')' : ''}
        </a>
      </div>
    </>
  )
}
function Like({ p }: { p: Product }) {
  const { likes, like, toast } = useStore(),
    on = likes.includes(p.id)
  return (
    <button
      className={'icon like' + (on ? ' on' : '')}
      aria-pressed={on}
      aria-label={p.title + (on ? ' 찜 해제' : ' 찜하기')}
      onClick={() => {
        like(on ? likes.filter((id) => id !== p.id) : [...likes, p.id])
        toast(on ? '찜한 상품에서 삭제했어요.' : '찜한 상품에 추가했어요.')
      }}
    >
      <I name="Heart" size={20} filled={on} />
    </button>
  )
}
const campaigns = [
  { id: 1, title: 'Blue Hour', artist: 'LUNÉA', sub: '루네아 미니 3집 발매', art: 'sky' },
  { id: 2, title: 'VOLT', artist: 'AXIS', sub: '액시스 정규 2집 발매', art: 'volt' },
  { id: 6, title: 'Love Letter', artist: 'YUNA', sub: '유나 첫 번째 싱글 발매', art: 'love' },
]
function Hero() {
  const { products } = useStore()
  const list = campaigns.filter((c) =>
    products.some(
      (p) =>
        p.id === c.id &&
        p.available &&
        p.title.includes(c.title) &&
        p.images.includes('/media/' + c.art + '.webp')
    )
  )
  const [index, set] = useState(0),
    start = useRef(0)
  if (!list.length) return null
  const pos = index % list.length,
    c = list[pos]
  const turn = (n: number) => set((pos + n + list.length) % list.length)
  return (
    <section
      className={'hero ' + c.art}
      aria-label="추천 앨범"
      onTouchStart={(e) => (start.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        const dx = e.changedTouches[0].clientX - start.current
        if (Math.abs(dx) > 65) turn(dx < 0 ? 1 : -1)
      }}
    >
      <img className="heroPhoto" key={c.art} src={'/media/' + c.art + '.webp'} alt={c.sub} />
      <div className="wrap stage">
        <div key={c.title} className="copy" aria-live="polite">
          <div className="artistTitle">{c.artist}</div>
          <h1>
            {c.title}
            <span className="shine">
              <Spark size={42} />
              <Spark size={15} />
            </span>
          </h1>
          <p>{c.sub}</p>
          <a className="btn white" href={href(c.id)}>
            상품 보기 <I name="ArrowUpRight" size={18} />
          </a>
        </div>
        {list.length > 1 && (
          <div className="pager">
            <strong>0{pos + 1}</strong>
            <div className="meter">
              <span style={{ width: 100 / list.length + '%', left: (pos * 100) / list.length + '%' }} />
            </div>
            0{list.length}
            <button aria-label="이전 배너" onClick={() => turn(-1)}>
              <I name="ChevronLeft" size={18} />
            </button>
            <button aria-label="다음 배너" onClick={() => turn(1)}>
              <I name="ChevronRight" size={18} />
            </button>
          </div>
        )}
      </div>
    </section>
  )
}
function Grid({ items }: { items: Product[] }) {
  return (
    <div className="grid">
      {items.map((p, i) => (
        <article className="card" key={p.id}>
          <a href={href(p.id)}>
            <div className="photo">
              <img loading={i < 4 ? 'eager' : 'lazy'} src={p.images[0]} alt={p.title} />
              {!p.available && <span className="sold">품절</span>}
            </div>
            <small>{p.artist}</small>
            <h3>{p.title}</h3>
            <b>{won(p.price)}</b>
          </a>
          <Like p={p} />
        </article>
      ))}
    </div>
  )
}
function Home() {
  const { products } = useStore()
  return (
    <>
      <Hero />
      <section className="wrap fresh">
        <div className="row heading">
          <h2>
            신상품 <Spark />
          </h2>
          <a href="/catalog">
            전체 보기 <I name="ChevronRight" size={16} />
          </a>
        </div>
        {products.length ? (
          <Grid items={products.slice(0, 8)} />
        ) : (
          <Empty icon="Package" title="새 상품을 준비하고 있어요." />
        )}
      </section>
    </>
  )
}
function Listing({ wishes = false }) {
  const { categories, products, likes } = useStore()
  const [order, sort] = useState('new')
  const list = products.filter((p) =>
    wishes
      ? likes.includes(p.id)
      : (!cat || cat === p.category) &&
        (p.artist + ' ' + p.title + ' ' + p.description)
          .toLowerCase()
          .includes(query.trim().toLowerCase())
  )
  if (order !== 'new') list.sort((a, b) => (a.price - b.price) * (order === 'low' ? 1 : -1))
  return (
    <section className="wrap page">
      <h1>{wishes ? '찜한 상품' : query ? '‘' + query + '’ 검색 결과' : '전체 상품'}</h1>
      {!wishes && (
        <div className="filters">
          {[{ id: 0, name: '전체' }, ...categories].map((c) => (
            <a href={catalog(c.id, query)} key={c.id} className={c.id === cat ? 'active' : ''}>
              {c.name}
            </a>
          ))}
        </div>
      )}
      <div className="row sorting">
        <b>총 {list.length}개</b>
        <select aria-label="상품 정렬" value={order} onChange={(e) => sort(e.target.value)}>
          <option value="new">신상품순</option>
          <option value="low">낮은 가격순</option>
          <option value="high">높은 가격순</option>
        </select>
      </div>
      {list.length ? (
        <Grid items={list} />
      ) : (
        <Empty
          icon={wishes ? 'Heart' : 'Search'}
          title={wishes ? '아직 찜한 상품이 없어요.' : '조건에 맞는 상품이 없습니다.'}
          desc={wishes ? '마음에 드는 상품의 하트를 눌러 보세요.' : '검색어나 카테고리를 바꿔 보세요.'}
        >
          <Browse />
        </Empty>
      )}
    </section>
  )
}
function Detail({ p }: { p: Product }) {
  const { categories, products, cart, setCart, toast } = useStore()
  const [img, view] = useState(0),
    [qty, set] = useState(1),
    [option, choose] = useState(p.options[0] || '')
  const related = products
    .filter((x) => x.id !== p.id && (x.artist === p.artist || x.category === p.category))
    .slice(0, 4)
  function add() {
    const line = cart.find((l) => l.id === p.id && l.option === option)
    if ((line?.qty || 0) + qty > 99) return toast('같은 상품은 최대 99개까지 담을 수 있어요.')
    setCart(
      line
        ? cart.map((l) => (l === line ? { ...l, qty: l.qty + qty } : l))
        : [...cart, { id: p.id, qty, option }]
    )
    toast('장바구니에 담았어요.')
  }
  return (
    <section className="wrap detail">
      <a className="back" href={catalog(p.category)}>
        <I name="ChevronLeft" size={16} />
        {categories.find((c) => c.id === p.category)?.name}
      </a>
      <div className="split">
        <div className="gallery">
          <div className="photo">
            <img
              className={
                p.images[img].includes('/media/') && !/\/[pd]\d/.test(p.images[img]) ? 'poster' : ''
              }
              src={p.images[img]}
              alt={p.title}
            />
          </div>
          {p.images.length > 1 && (
            <div className="thumbs">
              {p.images.map((url, i) => (
                <button
                  className={img === i ? 'active' : ''}
                  aria-label={'이미지 ' + (i + 1)}
                  onClick={() => view(i)}
                  key={url}
                >
                  <img alt="" src={url} />
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="info">
          <div className="row">
            <b className="artist">{p.artist}</b>
            <Like p={p} />
          </div>
          <h1>{p.title}</h1>
          <div className="price">{won(p.price)}</div>
          <p className="prose">{p.description}</p>
          <div className="rule" />
          <div className="row">
            <span>판매 상태</span>
            <b className={p.available ? 'available' : 'muted'}>{p.available ? '구매 가능' : '품절'}</b>
          </div>
          {p.options.length > 0 && (
            <label className="row">
              옵션
              <select aria-label="옵션" value={option} onChange={(e) => choose(e.target.value)}>
                {p.options.map((o) => (
                  <option key={o}>{o}</option>
                ))}
              </select>
            </label>
          )}
          {p.available && (
            <div className="row">
              <span>수량</span>
              <Counter qty={qty} set={set} />
            </div>
          )}
          <div className="rule" />
          <div className="row amount">
            총 상품 금액 <b>{won(p.price * qty)}</b>
          </div>
          <button className="btn wide" disabled={!p.available} onClick={add}>
            <I name="ShoppingBag" />
            {p.available ? '장바구니 담기' : '품절'}
          </button>
          <p className="note">{shipping}</p>
        </div>
      </div>
      {related.length > 0 && (
        <>
          <h2 className="more">함께 보면 좋은 상품</h2>
          <Grid items={related} />
        </>
      )}
    </section>
  )
}

function Storefront({ data }: { data: Catalog }) {
  const state = useShop(data)
  const product = data.products.find((p) => href(p.id) === path)
  const titles: Record<string, string> = {
    '/': '케이팝 스토어',
    '/catalog': '전체 상품',
    '/wishlist': '찜한 상품',
    '/cart': '장바구니',
    '/checkout': '주문서 작성',
    '/received': '주문 접수',
  }
  useEffect(() => {
    document.title = (product?.title || titles[path] || '상품 없음') + ' | ' + brand
    const restore = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload()
    }
    window.addEventListener('pageshow', restore)
    return () => window.removeEventListener('pageshow', restore)
  }, [product])
  return (
    <Context.Provider value={state}>
      <Header />
      <main>
        {path === '/' ? (
          <Home />
        ) : path === '/catalog' || path === '/wishlist' ? (
          <Listing wishes={path === '/wishlist'} />
        ) : product ? (
          <Detail p={product} />
        ) : path === '/cart' || path === '/checkout' ? (
          <Checkout edit={path === '/cart'} />
        ) : path === '/received' ? (
          <Receipt />
        ) : (
          <Empty icon="Package" title="상품을 찾을 수 없어요.">
            <Browse />
          </Empty>
        )}
      </main>
      <footer>
        <div className="wrap">
          <Logo />
          <div>
            <a href="/catalog">전체 상품</a>
            <a href="/wishlist">찜한 상품</a>
            <a href="/cart">장바구니</a>
          </div>
          <p>주문은 담당자가 확인 후 연락드립니다. {shipping}</p>
        </div>
      </footer>
      {state.notice && (
        <div className="toast" role="status">
          <I name="Check" size={18} />
          {state.notice}
          <a href={state.notice.startsWith('장바구니') ? '/cart' : '/wishlist'}>바로가기</a>
        </div>
      )}
    </Context.Provider>
  )
}
function App() {
  const { data, error } = useData<Catalog>('catalog')
  return error ? <Failed message={error} /> : data ? <Storefront data={data} /> : <Loading />
}
mount(<App />)
