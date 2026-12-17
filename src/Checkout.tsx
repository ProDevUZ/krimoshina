import { useRef, useState, type FormEvent } from 'react'
import { Check, X } from 'lucide-react'
import { ShoppingBag } from './storeIcons'
import { isDemo, Link, navigate, productUrl } from './nav'
import { Counter, Empty } from './parts'
import { Spark } from './Showcase'
import { key, read, useStore, won, write } from './state'
import type { Customer } from './types'
import { variantCover } from './variantCover'
import './checkout.css'

const fields = {
  name: ['받는 분', '이름을 입력해 주세요', 60, 'name'],
  phone: ['연락처', '010-0000-0000', 24, 'tel'],
  address: ['배송 주소', '도로명 주소와 상세 주소를 입력해 주세요', 300, 'street-address'],
  note: ['요청 사항', '요청 사항이 있으면 적어 주세요', 500, 'off'],
} as const
type Errors = Partial<Record<keyof Customer, string>>

const orderSteps = ['장바구니', '주문서 작성', '접수 완료'] as const
function OrderProgress({ step }: { step: 0 | 1 | 2 }) {
  return (
    <ol className="order-progress" aria-label="주문 진행 단계">
      {orderSteps.map((label, i) => (
        <li key={label} aria-current={i === step ? 'step' : undefined}>
          <span>
            {i === step ? (
              <Spark />
            ) : i < step ? (
              <Check size={14} aria-hidden="true" />
            ) : (
              <i aria-hidden="true" />
            )}
            {label}
          </span>
        </li>
      ))}
    </ol>
  )
}

function validate({ name, phone, address, note }: Customer) {
  const errors: Errors = {}
  if (!name || name.length > 60) errors.name = '받는 분의 이름을 60자 이내로 입력해 주세요.'
  if (!/^\+?[\d ()-]+$/.test(phone) || phone.length > 24 || !/^\d{8,15}$/.test(phone.replace(/\D/g, '')))
    errors.phone = '연락처를 숫자 8~15자리로 입력해 주세요.'
  if (address.length < 5 || address.length > 300)
    errors.address = '상세 주소를 포함해 5~300자로 입력해 주세요.'
  if (note.length > 500) errors.note = '요청 사항은 500자까지 입력할 수 있어요.'
  return errors
}

function Items({ edit }: { edit: boolean }) {
  const { cart, lines, setCart } = useStore()
  const rows = lines.map(({ p, option, productId, quantity, price, invalid, changed, shortage, limit }, i) => (
    <li key={JSON.stringify([productId, option])}>
      {p ? (
        <Link to={productUrl(productId, option)}>
          <img src={variantCover(p, option) ?? p.images[0]} alt={[p.name, option].filter(Boolean).join(' · ')} />
        </Link>
      ) : (
        <ShoppingBag />
      )}
      <div className="basket-text">
        <strong>{p?.name ?? '판매 종료 상품'}</strong>
        {edit ? (
          <small>{[option, p && won(p.price)].filter(Boolean).join(' · ')}</small>
        ) : (
          <small>
            {option && <b className="checkout-option">{option} · </b>}
            {quantity}개{quantity > 1 && p && ' × ' + won(p.price)}
          </small>
        )}
        {shortage && !invalid && <small className="basket-error">남은 재고는 총 {p?.stock}개입니다. 수량을 줄여 주세요.</small>}
        {invalid ? (
          <small className="basket-error">현재 구매할 수 없습니다. 장바구니에서 삭제해 주세요.</small>
        ) : (
          changed && (
            <small className="basket-error">가격이 변경됐어요. 이전 가격은 {won(price)}입니다.</small>
          )
        )}
        {edit &&
          !invalid &&
          (changed && p ? (
            <button
              className="basket-accept"
              type="button"
              onClick={() => setCart(cart.map((c, j) => (i === j ? { ...c, price: p.price } : c)))}
            >
              변경된 가격 적용
            </button>
          ) : (
            <Counter
              n={quantity} max={limit}
              set={(n) => setCart(cart.map((c, j) => (i === j ? { ...c, quantity: n } : c)))}
            />
          ))}
      </div>
      <div className="basket-end">
        {edit && (
          <button
            className="icon-btn"
            type="button"
            aria-label="상품 삭제"
            onClick={() => setCart(cart.filter((_, j) => i !== j))}
          >
            <X size={19} />
          </button>
        )}
        {p && (edit || lines.length > 1) && <b>{won(p.price * quantity)}</b>}
      </div>
    </li>
  ))
  if (edit) return <ul className="basket-items">{rows}</ul>
  return (
    <>
      <ul className="basket-items compact">{rows[0]}</ul>
      {rows.length > 1 && (
        <details className="checkout-more">
          <summary>다른 주문 상품 {rows.length - 1}종</summary>
          <ul className="basket-items compact">{rows.slice(1)}</ul>
        </details>
      )}
    </>
  )
}

// The receipt is tab-scoped. Never persist the customer's form fields.
let lastReceipt = ''
function receipt() {
  try {
    return lastReceipt || sessionStorage.getItem(key + 'receipt')
  } catch {
    return lastReceipt
  }
}

export function Checkout({ edit }: { edit: boolean }) {
  const { count, total, cart, setCart, blocked, delivery } = useStore()
  const [errors, report] = useState<Errors>({})
  const [issue, fail] = useState('')
  const [stale, setStale] = useState(false)
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const restricted = blocked || cart.length > 100

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lock.current || edit || restricted || stale || !count) return
    const form = new FormData(event.currentTarget)
    const get = (field: keyof Customer) => String(form.get(field) || '').trim()
    const customer = { name: get('name'), phone: get('phone'), address: get('address'), note: get('note') }
    const issues = validate(customer)
    report(issues)
    fail('')
    const first = Object.keys(issues)[0]
    if (first) return document.getElementById(first)?.focus()
    lock.current = true
    setBusy(true)
    try {
      // Reuse the token if the response was lost. Cart edits invalidate it.
      const requestId = read(key + 'attempt') || crypto.randomUUID()
      write(key + 'attempt', requestId)
      const response = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...customer, items: cart, requestId }),
        signal: AbortSignal.timeout(20000),
      })
      const result = await response.json()
      if (!response.ok) {
        // A conflict is definitive. A subsequent corrected checkout must
        // not keep retrying a token already tied to different order details.
        if (response.status === 409 && read(key + 'attempt') === requestId) write(key + 'attempt', '')
        setStale(response.status === 409)
        fail(result.error || '주문을 접수하지 못했습니다. 잠시 후 다시 시도해 주세요.')
        return
      }
      if (!/^OB-[A-F0-9]{12}$/.test(result.id)) throw new Error()
      lastReceipt = result.id
      try {
        sessionStorage.setItem(key + 'receipt', lastReceipt)
      } catch {
        /* In-memory fallback above. */
      }
      if (read(key + 'attempt') === requestId) setCart([])
      navigate('/received', true)
    } catch {
      fail('접수 결과를 확인하지 못했습니다. 연결을 확인하고 같은 내용으로 다시 시도해 주세요.')
    } finally {
      lock.current = false
      setBusy(false)
    }
  }

  const cartStep = edit || !count
  const heading = (
    <div className="purchase-head">
      <h1>{cartStep ? '장바구니' : '주문서 작성'}</h1>
      <OrderProgress step={cartStep ? 0 : 1} />
    </div>
  )
  if (!count)
    return (
      <section className="wrap purchase">
        {heading}
        <Empty title="장바구니가 비어 있어요.">
          <Link to="/catalog" className="btn">
            쇼핑 계속하기
          </Link>
        </Empty>
      </section>
    )
  const totals = (
    <>
      <div className="purchase-amount" aria-live="polite">
        상품 합계 <b>{won(total)}</b>
      </div>
      <p>{delivery}</p>
    </>
  )
  return (
    <form className="wrap purchase" noValidate onSubmit={submit}>
      {heading}
      <div className={edit ? 'purchase-split' : 'purchase-split checkout-split'}>
        {!edit && (
          <aside className="checkout-summary" aria-labelledby="checkout-items">
            <h2 id="checkout-items">주문 상품 <small>{count}개</small></h2>
            <Items edit={false} />
            {totals}
          </aside>
        )}
        <section>
          <h2>{edit ? '선택 상품 (' + count + '개)' : '배송 정보'}</h2>
          {edit ? (
            <Items edit />
          ) : (
            <fieldset disabled={busy}>
              {isDemo && <p className="purchase-demo">체험용 주문입니다. 실제 개인정보를 입력하지 마세요.</p>}
              {(Object.keys(fields) as (keyof Customer)[]).map((k) => {
                const [label, placeholder, maxLength, autoComplete] = fields[k]
                const props = {
                  id: k,
                  name: k,
                  autoComplete: isDemo ? 'off' : autoComplete,
                  placeholder,
                  maxLength,
                  required: k !== 'note',
                  'aria-invalid': !!errors[k],
                  'aria-describedby': errors[k] ? k + '-error' : undefined,
                  onInput: () => errors[k] && report({ ...errors, [k]: undefined }),
                }
                return (
                  <div key={k}>
                    <label htmlFor={k}>
                      {label}
                      {k === 'note' ? <span> (선택)</span> : <em> *</em>}
                    </label>
                    {k === 'address' || k === 'note' ? (
                      <textarea {...props} rows={3} />
                    ) : (
                      <input {...props} type={k === 'phone' ? 'tel' : 'text'} />
                    )}
                    {errors[k] && (
                      <p id={k + '-error'} className="basket-error">
                        {errors[k]}
                      </p>
                    )}
                  </div>
                )
              })}
            </fieldset>
          )}
        </section>
        <aside className="purchase-actions">
          {edit && <><h2>주문 요약</h2>{totals}</>}
          {restricted && (
            <p className="basket-error" role="alert">
              {cart.length > 100
                ? '한 번에 최대 100개 상품을 주문할 수 있습니다.'
                : '장바구니에서 상품의 판매 상태와 가격을 확인해 주세요.'}
            </p>
          )}
          {issue && (
            <p className="basket-error" role="alert">
              {issue}
            </p>
          )}
          {stale ? (
            <button
              type="button"
              className="btn"
              onClick={() => {
                navigate('/cart', true)
                location.reload()
              }}
            >
              장바구니 새로고침
            </button>
          ) : edit && !restricted ? (
            <Link className="btn" to="/checkout">
              주문서 작성
            </Link>
          ) : (
            <button className="btn" type="submit" disabled={busy || restricted}>
              {edit ? '주문서 작성' : busy ? '접수 중…' : issue ? '다시 주문 접수하기' : '주문 접수하기'}
            </button>
          )}
          {!busy && (
            <Link className="purchase-back" to={edit ? '/catalog' : '/cart'}>
              {edit ? '쇼핑 계속하기' : '장바구니로 돌아가기'}
            </Link>
          )}
        </aside>
      </div>
    </form>
  )
}

export function Receipt() {
  const { delivery } = useStore()
  const id = receipt()
  if (!id) return <Empty title="이 창에서 접수한 주문이 없습니다." />
  return (
    <section className="wrap purchase-ticket">
      <OrderProgress step={2} />
      <span>
        <Check size={34} strokeWidth={2.5} />
      </span>
      <h1>주문이 접수되었습니다.</h1>
      <p>
        {isDemo
          ? '체험용 주문입니다. 실제로 배송되지 않습니다.'
          : '주문이 접수되었으며 아직 확정 전입니다.'}
      </p>
      <div>
        주문 번호 <b>{id}</b>
      </div>
      {!isDemo && <p>{delivery}</p>}
      <Link to="/catalog" className="btn">
        쇼핑 계속하기
      </Link>
    </section>
  )
}
