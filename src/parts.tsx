import { Heart, Minus, Plus } from 'lucide-react'
import { ShoppingBag } from './storeIcons'
import { type ReactNode } from 'react'
import { Link, productUrl } from './nav'
import { useStore, won } from './state'
import type { Product } from './types'
import { Spark } from './Showcase'

export function Brand() {
  return (
    <Link className="wordmark" to="/" aria-label="ONBEAT 홈">
      <img src="/wordmark.svg" alt="ONBEAT" />
    </Link>
  )
}

export function Like({ p }: { p: Product }) {
  const { likes, toggle } = useStore()
  const on = likes.includes(p.id)
  return (
    <button
      aria-pressed={on}
      className="like icon-btn"
      aria-label={p.name + (on ? ' 찜 해제' : ' 찜하기')}
      onClick={() => toggle(p.id)}
    >
      <Heart size={19} fill={on ? 'currentColor' : 'none'} />
    </button>
  )
}

export function Counter({ n, set, max = 99 }: { n: number; max?: number; set: (n: number) => void }) {
  return (
    <div className="counter">
      <button type="button" disabled={n <= 1} onClick={() => set(n - 1)} aria-label="수량 줄이기">
        <Minus size={16} />
      </button>
      <b>{n}</b>
      <button type="button" disabled={n >= Math.min(max, 99)} onClick={() => set(n + 1)} aria-label="수량 늘리기">
        <Plus size={16} />
      </button>
    </div>
  )
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <section className="empty">
      <Spark />
      <h2>{title}</h2>
      {children ?? (
        <Link className="btn" to="/catalog">
          전체 상품 보기
        </Link>
      )}
    </section>
  )
}

export function ProductGrid({ items }: { items: Product[] }) {
  const { add, toast } = useStore()
  return (
    <div className="product-grid">
      {items.map((p, i) => (
        <article className="product-card" key={p.id}>
          <Link to={productUrl(p.id)}>
            <div className="card-photo">
              <img src={p.images[0]} loading={i < 5 ? 'eager' : 'lazy'} alt={p.name} />
              {!p.available && <b className="sold">품절</b>}
            </div>
            <div className="card-info">
              <small>{p.artist}</small>
              <h3>{p.name}</h3>
              <div className="card-price">
                <strong>{won(p.price)}</strong>
                {!p.options.length && p.edition && !p.name.includes(p.edition) && <span className="format-tag">{p.edition}</span>}
                {p.options.length > 1 && (
                  <span>
                    {p.options.every((name) => name.endsWith('버전')) ? '버전' : '옵션'} {p.options.length}종
                  </span>
                )}
              </div>
            </div>
          </Link>
          <Like p={p} />
          {p.available &&
            (p.options.length ? (
              <Link className="quick-add" to={productUrl(p.id)} aria-label={p.name + ' 옵션 선택'}>
                <ShoppingBag size={18} />
              </Link>
            ) : (
              <button
                className="quick-add"
                aria-label={p.name + ' 장바구니 담기'}
                onClick={() => {
                  if (add(p, '', 1)) toast('장바구니에 담았어요.', '/cart')
                }}
              >
                <ShoppingBag size={18} />
              </button>
            ))}
        </article>
      ))}
    </div>
  )
}
