import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, Heart, House, Menu, Search, X } from 'lucide-react'
import { Categories, ShoppingBag } from './storeIcons'
import { Brand } from './parts'
import { Link, listing, navigate, productUrl } from './nav'
import { matches, useStore, won } from './state'

function SearchPanel({ initial, close }: { initial: string; close: () => void }) {
  const { products } = useStore()
  const [query, set] = useState(initial)
  const results = products.filter((p) => matches(p, query)).slice(0, 5)
  return (
    <div className="find-content">
      <div className="panel-top">
        <h2>검색</h2>
        <button className="icon-btn" aria-label="검색 닫기" onClick={close}>
          <X />
        </button>
      </div>
      <form
        className="find-form"
        onSubmit={(e) => {
          e.preventDefault()
          close()
          navigate(listing('', query.trim()))
        }}
      >
        <input
          autoFocus
          maxLength={80}
          value={query}
          onChange={(e) => set(e.target.value)}
          placeholder="아티스트, 상품 검색"
          aria-label="검색어"
        />
        <button className="icon-btn" aria-label="검색">
          <Search />
        </button>
      </form>
      <h3>{query.trim() ? '검색 결과' : '추천 상품'}</h3>
      <div className="results">
        {results.length ? (
          results.map((p) => (
            <Link key={p.id} to={productUrl(p.id)} onClick={close}>
              <img alt="" src={p.images[0]} />
              <span>
                <small>{p.artist}</small>
                <b>{p.name}</b>
              </span>
              <strong>{p.available ? won(p.price) : '품절'}</strong>
            </Link>
          ))
        ) : (
          <p role="status">검색 결과가 없습니다. 다른 검색어를 입력해 보세요.</p>
        )}
      </div>
      {!!results.length && (
        <Link className="btn" to={listing('', query.trim())} onClick={close}>
          전체 결과 보기
        </Link>
      )}
    </div>
  )
}

export function Header({ page }: { page: URL }) {
  const { categories, likes, count } = useStore()
  const [panel, open] = useState<'search' | 'menu' | null>(null)
  const dialog = useRef<HTMLDialogElement>(null)
  const here = page.pathname,
    cat = page.searchParams.get('category') || ''
  const close = () => open(null)
  const navItems = [
    { to: '/', label: '홈', active: here === '/' },
    { to: '/catalog', label: '전체 상품', active: here === '/catalog' && !cat },
    ...categories.map((c) => ({
      to: listing(c.id),
      label: c.name,
      active: here === '/catalog' && cat === c.id,
    })),
  ]
  const nav = navItems.map((n) => (
    <Link to={n.to} key={n.to} aria-current={n.active ? 'page' : undefined} onClick={close}>
      {n.label}
    </Link>
  ))
  useEffect(() => {
    const el = dialog.current
    if (!panel || !el) return
    el.showModal()
    if (panel === 'search') el.querySelector('input')?.focus()
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = ''
    }
  }, [panel])
  useEffect(() => {
    close()
  }, [page.href])
  return (
    <>
      <header className="topbar">
        <div className="wrap top-row">
          <button className="menu-btn icon-btn" aria-label="메뉴" onClick={() => open('menu')}>
            <Menu />
          </button>
          <Brand />
          <nav aria-label="스토어" className="top-nav">
            {nav.slice(0, 6)}
            {nav.length > 6 && (
              <button onClick={() => open('menu')}>
                더보기 <ChevronDown size={15} aria-hidden="true" />
              </button>
            )}
          </nav>
          <div className="utilities">
            <button className="icon-btn" onClick={() => open('search')} aria-label="검색 열기">
              <Search />
            </button>
            <Link className="icon-btn favorite" to="/wishlist" aria-label="찜한 상품">
              <Heart />
              {likes.length > 0 && <i />}
            </Link>
            <Link className="icon-btn bag" to="/cart" aria-label={'장바구니 ' + count + '개'}>
              <ShoppingBag />
              <b>{count}</b>
            </Link>
          </div>
        </div>
      </header>
      <nav className="bottom-nav" aria-label="바로 가기">
        {(
          [
            ['/', '홈', House],
            ['/catalog', '카테고리', Categories],
            ['/wishlist', '찜', Heart],
            ['/cart', '장바구니', ShoppingBag],
          ] as const
        ).map(([to, label, Icon]) => (
          <Link key={to} to={to} aria-current={here === to ? 'page' : undefined}>
            <Icon size={22} aria-hidden="true" />
            {label}
            {to === '/cart' && count > 0 ? ' (' + count + ')' : ''}
          </Link>
        ))}
      </nav>
      <dialog
        ref={dialog}
        aria-label={panel === 'search' ? '검색' : '메뉴'}
        className="nav-dialog"
        onCancel={close}
        onClick={(e) => {
          if (e.target === dialog.current) close()
        }}
      >
        {panel === 'search' ? (
          <SearchPanel initial={page.searchParams.get('q') || ''} close={close} />
        ) : panel === 'menu' ? (
          <div className="find-content">
            <div className="panel-top">
              <span onClick={close}>
                <Brand />
              </span>
              <button aria-label="메뉴 닫기" className="icon-btn" onClick={close}>
                <X />
              </button>
            </div>
            <nav className="menu-list">
              {nav}
              <Link to="/wishlist" onClick={close}>
                찜한 상품
                <ChevronRight />
              </Link>
              <Link to="/cart" onClick={close}>
                장바구니
                <ChevronRight />
              </Link>
            </nav>
          </div>
        ) : null}
      </dialog>
    </>
  )
}
