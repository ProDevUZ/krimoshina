import { api, ErrorBox, I, message } from './ui.js'
import { brand, customerErrors, customerFields, shipping, won, type Customer } from './model.js'
import { useStore, Counter, Browse } from './cart.js'
const { useState, useRef } = React
function Items({ edit }: { edit: boolean }) {
  const { lines, cart, setCart, invalid } = useStore()
  return (
    <div>
      {lines.map((l, i) => (
        <div className="line" key={i}>
          {l.p && (
            <a href={'/product/' + l.id}>
              <img src={l.p.images[0]} alt={l.p.title} />
            </a>
          )}
          <div className="grow">
            <b>{l.p?.title || '판매 종료 상품'}</b>
            <small>
              {l.option}
              {l.option && ' · '}
              {l.p ? won(l.p.price) : ''}
              {!edit && ' × ' + l.qty + '개'}
            </small>
            {invalid(l) && <small className="danger">현재 구매할 수 없습니다. 삭제해 주세요.</small>}
            {edit && (
              <Counter
                qty={l.qty}
                set={(qty) => setCart(cart.map((c, j) => (i === j ? { ...c, qty } : c)))}
              />
            )}
          </div>
          <div className="end">
            {edit && (
              <button
                className="icon"
                aria-label="상품 삭제"
                onClick={() => setCart(cart.filter((_, j) => j !== i))}
              >
                <I name="X" size={18} />
              </button>
            )}
            <b>{won((l.p?.price || 0) * l.qty)}</b>
          </div>
        </div>
      ))}
    </div>
  )
}
const blank: Customer = { name: '', phone: '', address: '', comment: '' }
const placeholders = {
  name: '이름을 입력해 주세요',
  phone: '010-0000-0000',
  address: '도로명 주소와 상세 주소를 입력해 주세요',
  comment: '요청 사항이 있으면 적어 주세요',
}
export function Checkout({ edit }: { edit: boolean }) {
  const { count, total, lines, cart, setCart, invalid } = useStore()
  const [customer, change] = useState(blank),
    [errors, report] = useState<ReturnType<typeof customerErrors>>({})
  const [issue, fail] = useState(''),
    [busy, pending] = useState(false)
  const lock = useRef(false)
  const blocked = lines.some(invalid)
  async function send(e: React.FormEvent) {
    e.preventDefault()
    if (lock.current || blocked || !count || edit) return
    const issues = customerErrors(customer)
    report(issues)
    if (Object.keys(issues).length) {
      document.getElementById(Object.keys(issues)[0])?.focus()
      return
    }
    lock.current = true
    pending(true)
    fail('')
    try {
      const key = brand + 'attempt'
      const token = localStorage.getItem(key) || crypto.randomUUID()
      localStorage.setItem(key, token)
      const items = cart.map((l, i) => ({ ...l, expectedPrice: lines[i].p?.price }))
      const result = await api<{ ref: string }>('orders', { ...customer, items, token })
      if (!result.ref) throw new Error('접수 결과를 확인하지 못했습니다. 다시 시도해 주세요.')
      sessionStorage.setItem(brand + 'receipt', result.ref)
      setCart([])
      location.replace('/received')
    } catch (err) {
      fail(message(err))
      pending(false)
      lock.current = false
    }
  }
  if (!count)
    return (
      <div className="empty">
        <I name="ShoppingBag" size={38} />
        <h2>장바구니가 비어 있어요.</h2>
        <Browse />
      </div>
    )
  return (
    <form onSubmit={send} className="wrap page purchase" noValidate>
      <h1>{edit ? '장바구니' : '주문서 작성'}</h1>
      <div className="columns">
        <div className="bodyPanel">
          {edit ? (
            <>
              <h2>선택 상품 ({count}개)</h2>
              <Items edit />
            </>
          ) : (
            <>
              <h2>배송 정보</h2>
              <fieldset disabled={busy}>
                {(Object.keys(blank) as (keyof Customer)[]).map((k) => {
                  const props = {
                    id: k,
                    required: k !== 'comment',
                    value: customer[k],
                    placeholder: placeholders[k],
                    name: k,
                    'aria-invalid': !!errors[k],
                    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
                      change({ ...customer, [k]: e.target.value })
                      report({ ...errors, [k]: '' })
                    },
                  }
                  return (
                    <label key={k} htmlFor={k}>
                      {customerFields[k]}
                      {k === 'comment' ? <span className="muted"> (선택)</span> : <em> *</em>}
                      {k === 'address' || k === 'comment' ? (
                        <textarea
                          {...props}
                          autoComplete={k === 'address' ? 'street-address' : 'off'}
                          maxLength={k === 'address' ? 300 : 500}
                          rows={3}
                        />
                      ) : (
                        <input
                          {...props}
                          type={k === 'phone' ? 'tel' : 'text'}
                          autoComplete={k === 'name' ? 'name' : 'tel'}
                          maxLength={k === 'name' ? 60 : 24}
                        />
                      )}
                      {errors[k] && <span className="fieldError">{errors[k]}</span>}
                    </label>
                  )
                })}
              </fieldset>
            </>
          )}
        </div>
        <aside className="summary">
          <h2>{edit ? '주문 요약' : '주문 상품 (' + count + '개)'}</h2>
          {!edit && <Items edit={false} />}
          <div className="row amount">
            상품 합계 <b>{won(total)}</b>
          </div>
          <p className="note">{shipping}</p>
          {blocked && <ErrorBox message="구매할 수 없는 상품을 장바구니에서 삭제해 주세요." />}
          <ErrorBox message={issue} />
          {edit && !blocked ? (
            <a className="btn wide" href="/checkout">
              주문서 작성 <I name="ArrowRight" size={18} />
            </a>
          ) : (
            <button className="btn wide" type="submit" disabled={busy || blocked}>
              {busy ? '접수 중…' : issue ? '다시 주문 접수하기' : '주문 접수하기'}
            </button>
          )}
          <a href={edit ? '/catalog' : '/cart'} className="under">
            {edit ? '쇼핑 계속하기' : '장바구니로 돌아가기'}
          </a>
        </aside>
      </div>
    </form>
  )
}
export function Receipt() {
  const ref = sessionStorage.getItem(brand + 'receipt')
  return (
    <div className="empty receipt">
      {ref && (
        <>
          <I name="CircleCheck" size={56} />
          <h1>주문이 접수되었습니다.</h1>
          <p>담당자가 주문 내용을 확인한 후 연락드릴 예정입니다.</p>
          <div className="ticket">
            주문 번호 <b>{ref}</b>
          </div>
          <p>{shipping}</p>
        </>
      )}
      <Browse />
    </div>
  )
}
