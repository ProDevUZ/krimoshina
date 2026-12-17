import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { ShoppingBag } from './storeIcons'
import { Link, listing } from './nav'
import { Counter, Like, ProductGrid } from './parts'
import { Spark } from './Showcase'
import { useStore, won } from './state'
import type { Product } from './types'
import { variantCover } from './variantCover'
import './product-detail.css'

function EditionPicker({ item, option, select }: {
  item: Product
  option: string
  select: (name: string) => void
}) {
  const illustrated = item.options.some((name) => variantCover(item, name))
  const versions = illustrated || item.options.every((name) => name.endsWith('버전'))
  return (
    <fieldset className="edition-picker">
      <legend>{versions ? '버전 선택' : '옵션 선택'}</legend>
      <div className={illustrated ? 'edition-list illustrated' : 'edition-list'}>
        {item.options.map((name) => {
          const cover = variantCover(item, name)
          return (
            <button type="button" key={name} onClick={() => select(name)} aria-pressed={option === name}>
              {cover && <img src={cover} alt="" />}
              <span>{name}</span>
              {option === name && <Spark />}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}

export function ProductDetail({ item: p, initialVersion }: { item: Product; initialVersion: string | null }) {
  const { products, categories, add, toast, delivery } = useStore()
  const [option, choose] = useState(
    initialVersion && p.options.includes(initialVersion) ? initialVersion : p.options[0] || '',
  )
  const [photo, view] = useState(() => {
    const cover = variantCover(p, option)
    return cover ? Math.max(0, p.images.indexOf(cover)) : 0
  })
  const [quantity, setQuantity] = useState(1)
  const [sheetOpen, setSheetOpen] = useState(false)
  const sheet = useRef<HTMLDialogElement>(null)
  const related = products
    .filter((x) => x.id !== p.id && x.available && (x.categoryId === p.categoryId || x.artist === p.artist))
    .sort((a, b) => Number(b.artist === p.artist) - Number(a.artist === p.artist))
    .slice(0, 5)
  const photoSrc = p.images[photo]
  const photoVersion = variantCover(p, option) === photoSrc
    ? option
    : p.options.find((name) => variantCover(p, name) === photoSrc)
  const illustrated = p.options.some((name) => variantCover(p, name))
  const chooseLabel = illustrated || p.options.every((name) => name.endsWith('버전')) ? '버전 선택' : '옵션 선택'
  const total = won(p.price * quantity)

  useEffect(() => {
    if (!sheetOpen || !sheet.current) return
    const el = sheet.current
    const previousOverflow = document.body.style.overflow
    const mobile = window.matchMedia('(max-width: 700px)')
    function closeOnDesktop() {
      if (!mobile.matches) setSheetOpen(false)
    }
    el.showModal()
    document.body.style.overflow = 'hidden'
    mobile.addEventListener('change', closeOnDesktop)
    return () => {
      mobile.removeEventListener('change', closeOnDesktop)
      document.body.style.overflow = previousOverflow
      el.close()
    }
  }, [sheetOpen])

  function selectEdition(name: string) {
    choose(name)
    const cover = variantCover(p, name)
    if (cover) view(Math.max(0, p.images.indexOf(cover)))
  }
  function showPhoto(index: number) {
    view(index)
    const src = p.images[index]
    if (variantCover(p, option) === src) return
    const edition = p.options.find((name) => variantCover(p, name) === src)
    if (edition) choose(edition)
  }
  function put() {
    if (add(p, option, quantity)) toast('장바구니에 담았어요.', '/cart')
    setSheetOpen(false)
  }
  const picker = <EditionPicker item={p} option={option} select={selectEdition} />
  const counter = (
    <div className="purchase-row">
      수량
      <Counter n={quantity} max={p.stock} set={setQuantity} />
    </div>
  )

  return (
    <section className="wrap detail">
      <Link className="back-link" to={listing(p.categoryId)}>
        <ChevronLeft size={17} />
        {categories.find((c) => c.id === p.categoryId)?.name}
      </Link>
      <div className="detail-layout">
        <div className="gallery">
          <figure className="main-photo">
            <img key={photo} className={/\/(rush|love|volt|sky)\.webp$/.test(photoSrc) ? 'wide-photo' : ''}
              src={photoSrc} alt={[p.name, photoVersion || (photo + 1)].join(' · ')} />
            {photoVersion && <figcaption className="cover-caption"><Spark />{photoVersion}</figcaption>}
            {p.images.length > 1 && (
              <>
                <button aria-label="이전 이미지" onClick={() => showPhoto((photo + p.images.length - 1) % p.images.length)}>
                  <ChevronLeft />
                </button>
                <button aria-label="다음 이미지" onClick={() => showPhoto((photo + 1) % p.images.length)}>
                  <ChevronRight />
                </button>
              </>
            )}
          </figure>
          {p.images.length > 1 && (
            <div className="thumbs">
              {p.images.map((src, i) => (
                <button key={i} aria-label={'이미지 ' + (i + 1)}
                  aria-pressed={i === photo} onClick={() => showPhoto(i)}>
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
          <div className="release-price">
            <strong className="unit-price">{won(p.price)}</strong>
            <span>{p.available ? p.stock === undefined ? '주문 후 재고 확인' : '재고 ' + p.stock + '개' : '품절'}</span>
          </div>
          {(p.edition || p.releaseDate) && (
            <div className="release-spec">
              {p.edition && <b>{p.edition}</b>}
              {p.releaseDate && <time dateTime={p.releaseDate}>{p.releaseDate.replaceAll('-', '.')} 발매</time>}
            </div>
          )}
          <p className="story">{p.description}</p>
          {(p.options.length > 0 || p.available) && (
            <div className="buy-options">
              {!!p.options.length && picker}
              {p.available && counter}
            </div>
          )}
          <div className="purchase-row total">
            총 상품 금액<strong>{total}</strong>
          </div>
          <div className="buy-buttons">
            <button className="btn" disabled={!p.available} onClick={put}>
              <ShoppingBag size={19} />{p.available ? '장바구니 담기' : '품절'}
            </button>
          </div>
          <p className="shipping-note">{delivery}</p>
        </div>
      </div>
      <div className="product-dock">
        <div>
          <span>{quantity > 1 ? quantity + '개 · ' : ''}{option || p.artist}</span>
          <strong>{total}</strong>
        </div>
        {p.options.length > 0 && p.available ? (
          <button className="btn" aria-haspopup="dialog" onClick={() => setSheetOpen(true)}>
            {chooseLabel}<ChevronRight size={17} />
          </button>
        ) : (
          <button className="btn" disabled={!p.available} onClick={put}>
            <ShoppingBag size={17} />{p.available ? '장바구니 담기' : '품절'}
          </button>
        )}
      </div>
      {sheetOpen && (
        <dialog ref={sheet} className="edition-sheet" aria-labelledby="sheet-title"
          onCancel={(event) => { event.preventDefault(); setSheetOpen(false) }}
          onClick={(event) => { if (event.target === sheet.current) setSheetOpen(false) }}>
          <div className="sheet-layout">
            <div className="sheet-heading">
              <div><span>{p.artist}</span><h2 id="sheet-title">{p.name}</h2></div>
              <button type="button" className="icon-btn" aria-label="닫기" onClick={() => setSheetOpen(false)}>
                <X size={21} />
              </button>
            </div>
            <div className="sheet-options">{picker}{counter}</div>
            <div className="sheet-action">
              <strong>{total}</strong>
              <button className="btn" onClick={put}><ShoppingBag size={18} />장바구니 담기</button>
            </div>
          </div>
        </dialog>
      )}
      {!!related.length && (
        <div className="related">
          <h2>함께 보면 좋은 상품</h2>
          <ProductGrid items={related} />
        </div>
      )}
    </section>
  )
}
