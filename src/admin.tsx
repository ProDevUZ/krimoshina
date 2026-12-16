import {
  type Catalog,
  type Category,
  type Order,
  type Product,
  statuses,
  type Status,
  won,
} from './model.js'
import {
  api,
  Empty,
  ErrorBox,
  Failed,
  I,
  Loading,
  Logo,
  message,
  mount,
  useData,
  type SymbolName,
} from './ui.js'
const { useState, useEffect } = React
const loc = location.pathname.split('/'),
  section = loc[2] || 'orders',
  slug = loc[3]
const menus: [string, string, SymbolName][] = [
  ['orders', '주문 관리', 'ListOrdered'],
  ['products', '상품 관리', 'Package'],
  ['categories', '카테고리', 'Tags'],
]
const date = (n: number) =>
  new Intl.DateTimeFormat('ko-KR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Seoul',
    hourCycle: 'h23',
  }).format(n)
function StatusTag({ value }: { value: Status }) {
  return <span className={'status ' + value}>{statuses[value]}</span>
}
function Orders() {
  const { data, error, reload } = useData<Order[]>('admin/orders')
  const [query, search] = useState(''),
    [filter, select] = useState('all')
  const [problem, fail] = useState(''),
    [saving, set] = useState(false),
    [saved, done] = useState(false)
  if (error) return <Failed message={error} />
  if (!data) return <Loading />
  const order = data.find((o) => o.ref === slug)
  async function update(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const status = new FormData(e.currentTarget).get('status')
    set(true)
    fail('')
    done(false)
    try {
      await api('admin/orders/' + slug, { status }, 'PUT')
      reload()
      done(true)
    } catch (err) {
      fail(message(err))
    } finally {
      set(false)
    }
  }
  if (slug)
    return (
      <>
        <a className="back" href="/admin">
          <I name="ArrowLeft" size={18} />
          주문 목록
        </a>
        {order ? (
          <>
            <div className="row title">
              <h1>{order.ref}</h1>
              <StatusTag value={order.status} />
            </div>
            <div className="adminCols">
              <section className="box">
                <h2>주문 상품</h2>
                {order.items.map((l, i) => (
                  <div className="line" key={i}>
                    <img src={l.image} alt={l.title} />
                    <div className="grow">
                      <small>{l.artist}</small>
                      <b>{l.title}</b>
                      <small>
                        {l.option} {l.option ? '· ' : ''}
                        {won(l.price)} × {l.qty}개
                      </small>
                    </div>
                    <b>{won(l.price * l.qty)}</b>
                  </div>
                ))}
                <div className="row amount">
                  상품 합계<b>{won(order.subtotal)}</b>
                </div>
              </section>
              <div className="stack">
                <form className="box" onSubmit={update}>
                  <h2>주문 처리</h2>
                  <p className="note">{date(order.created)} (한국 시간)</p>
                  <div className="row">
                    <select
                      aria-label="주문 상태"
                      defaultValue={order.status}
                      name="status"
                      onChange={() => {
                        fail('')
                        done(false)
                      }}
                    >
                      {Object.entries(statuses).map(([key, label]) => (
                        <option key={key} value={key}>
                          {label}
                        </option>
                      ))}
                    </select>
                    <button disabled={saving} className="btn">
                      저장
                    </button>
                  </div>
                  {saved ? (
                    <div className="good" role="status">
                      저장되었습니다.
                    </div>
                  ) : (
                    <ErrorBox message={problem} />
                  )}
                </form>
                <section className="box">
                  <h2>배송 정보</h2>
                  <dl>
                    <dt>받는 분</dt>
                    <dd>{order.name}</dd>
                    <dt>연락처</dt>
                    <dd>{order.phone}</dd>
                    <dt>주소</dt>
                    <dd>{order.address}</dd>
                    <dt>요청 사항</dt>
                    <dd>{order.comment || '없음'}</dd>
                  </dl>
                </section>
              </div>
            </div>
          </>
        ) : (
          <Empty icon="ListOrdered" title="주문을 찾을 수 없습니다." />
        )}
      </>
    )
  const list = data.filter(
    (o) =>
      (filter === 'all' || o.status === filter) &&
      (o.ref + o.name + o.phone).toLowerCase().includes(query.trim().toLowerCase())
  )
  return (
    <>
      <div className="row title">
        <h1>주문 관리</h1>
        <button className="btn outline" onClick={reload}>
          <I name="RefreshCw" size={17} />
          새로고침
        </button>
      </div>
      <div className="summaryRow">
        {Object.entries(statuses).map(([k]) => (
          <button
            key={k}
            className={'box ' + (k === filter ? 'selected' : '')}
            onClick={() => select(filter === k ? 'all' : k)}
          >
            <StatusTag value={k as Status} />
            <strong>{data.filter((o) => o.status === k).length}</strong>
          </button>
        ))}
      </div>
      <div className="box table">
        <div className="row tableTop">
          <h2>
            {filter === 'all' ? '전체 주문' : statuses[filter as Status]} ({list.length})
          </h2>
          <input
            type="search"
            placeholder="주문 번호, 이름, 연락처 검색"
            aria-label="주문 검색"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </div>
        <div className="orderRow head">
          <span>주문 번호 / 접수 일시 (한국 시간)</span>
          <span>주문자 / 연락처</span>
          <span>상품 합계</span>
          <span>처리 상태</span>
        </div>
        {list.map((o) => (
          <a href={'/admin/orders/' + o.ref} className="orderRow" key={o.ref}>
            <div>
              <b>{o.ref}</b>
              <small>{date(o.created)}</small>
            </div>
            <div>
              {o.name}
              <small>{o.phone}</small>
            </div>
            <b>{won(o.subtotal)}</b>
            <StatusTag value={o.status} />
            <I name="ChevronRight" size={17} />
          </a>
        ))}
        {!list.length && (
          <Empty
            icon="ListOrdered"
            title={data.length ? '검색 결과가 없습니다.' : '접수된 주문이 없습니다.'}
            desc={
              data.length
                ? '검색어나 상태 필터를 확인해 주세요.'
                : '새 주문을 접수하면 이곳에 표시됩니다.'
            }
          />
        )}
      </div>
    </>
  )
}
async function toImage(file: File) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 5 * 1024 * 1024)
    throw new Error('5MB 이하의 JPG, PNG, WebP 이미지를 선택해 주세요.')
  let bmp: ImageBitmap
  try {
    bmp = await createImageBitmap(file)
  } catch {
    throw new Error('이미지를 열 수 없습니다. 파일을 확인해 주세요.')
  }
  const scale = Math.min(1, 1200 / Math.max(bmp.width, bmp.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.round(bmp.width * scale))
  canvas.height = Math.max(1, Math.round(bmp.height * scale))
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height)
  bmp.close()
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('이미지를 처리하지 못했습니다.')
  return (await api<{ url: string }>('admin/images', blob)).url
}
function Editor({ item, categories }: { item?: Product; categories: Category[] }) {
  const [images, show] = useState(item?.images || []),
    [error, fail] = useState(''),
    [busy, loading] = useState(false)
  async function upload(input: HTMLInputElement) {
    const files = Array.from(input.files || [])
    input.value = ''
    if (files.length + images.length > 6) return fail('이미지는 최대 6장까지 등록할 수 있어요.')
    loading(true)
    fail('')
    try {
      for (const file of files) {
        const url = await toImage(file)
        show((list) => [...list, url])
      }
    } catch (e) {
      fail(message(e))
    } finally {
      loading(false)
    }
  }
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = Object.fromEntries(new FormData(e.currentTarget))
    const data = {
      ...form,
      price: Number(form.price),
      category: Number(form.category),
      options: String(form.options)
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
      images,
      available: !!form.available,
      enabled: !!form.enabled,
    }
    loading(true)
    fail('')
    try {
      await api('admin/products' + (item ? '/' + item.id : ''), data, item ? 'PUT' : 'POST')
      location.assign('/admin/products')
    } catch (err) {
      fail(message(err))
      loading(false)
    }
  }
  return (
    <>
      <a href="/admin/products" className="back">
        <I name="ArrowLeft" size={18} />
        상품 목록
      </a>
      <div className="row title">
        <h1>{item ? '상품 수정' : '상품 등록'}</h1>
      </div>
      <form onSubmit={submit}>
        <fieldset className="adminCols" disabled={busy}>
          <div className="box stack">
            <label>
              아티스트 / 브랜드
              <input name="artist" defaultValue={item?.artist} maxLength={60} required />
            </label>
            <label>
              상품명
              <input name="title" defaultValue={item?.title} maxLength={130} required />
            </label>
            <div className="two">
              <label>
                카테고리
                <select name="category" defaultValue={item?.category}>
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                가격 (원)
                <input
                  type="number"
                  min={1}
                  max={100000000}
                  step={1}
                  name="price"
                  defaultValue={item?.price}
                  required
                />
              </label>
            </div>
            <label>
              상품 설명
              <textarea
                name="description"
                defaultValue={item?.description}
                rows={5}
                maxLength={3500}
                required
              />
            </label>
            <label>
              옵션 (선택)
              <input
                name="options"
                defaultValue={item?.options.join(', ')}
                placeholder="쉼표로 구분해 주세요"
              />
            </label>
          </div>
          <div className="stack">
            <section className="box stack">
              <h2>상품 이미지 ({images.length}/6)</h2>
              <div className="pics">
                {images.map((s, i) => (
                  <div key={s}>
                    <button
                      type="button"
                      aria-label={'대표 이미지로 선택 ' + (i + 1)}
                      onClick={() => show([s, ...images.filter((x) => x !== s)])}
                    >
                      <img src={s} alt={'상품 이미지 ' + (i + 1)} />
                    </button>
                    <button
                      type="button"
                      aria-label={'이미지 삭제 ' + (i + 1)}
                      onClick={() => show(images.filter((x) => x !== s))}
                    >
                      <I name="X" size={16} />
                    </button>
                  </div>
                ))}
              </div>
              {images.length < 6 && (
                <label className="upload">
                  <I name="ImagePlus" />
                  이미지 추가
                  <input
                    type="file"
                    multiple
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => upload(e.target)}
                  />
                </label>
              )}
              <p className="note">
                장당 5MB 이하의 JPG, PNG, WebP 파일
                <br />
                이미지를 누르면 대표 이미지로 설정됩니다.
              </p>
            </section>
            <div className="box stack">
              <label className="row">
                스토어에 공개
                <input type="checkbox" name="enabled" defaultChecked={item?.enabled ?? true} />
              </label>
              <label className="row">
                구매 가능
                <input type="checkbox" name="available" defaultChecked={item?.available ?? true} />
              </label>
            </div>
            <ErrorBox message={error} />
            <button className="btn wide">{busy ? '처리 중…' : '상품 저장'}</button>
          </div>
        </fieldset>
      </form>
    </>
  )
}
function Categories({ data, reload }: { data: Catalog; reload: () => void }) {
  const [error, fail] = useState(''),
    [busy, set] = useState(false)
  async function save(e: React.FormEvent<HTMLFormElement>, c?: Category) {
    e.preventDefault()
    const el = e.currentTarget,
      form = new FormData(el)
    set(true)
    fail('')
    try {
      await api(
        'admin/categories' + (c ? '/' + c.id : ''),
        { name: form.get('name'), position: Number(form.get('position')) },
        c ? 'PUT' : 'POST'
      )
      if (!c) el.reset()
      reload()
    } catch (err) {
      fail(message(err))
    } finally {
      set(false)
    }
  }
  return (
    <>
      <div className="row title">
        <h1>카테고리</h1>
      </div>
      <div className="box cats">
        <h2>카테고리 추가</h2>
        <form className="row" onSubmit={(e) => save(e)}>
          <input
            aria-label="새 카테고리"
            name="name"
            maxLength={36}
            placeholder="새 카테고리 이름"
            required
          />
          <button disabled={busy} className="btn">
            <I name="Plus" size={18} />
            추가
          </button>
        </form>
        <ErrorBox message={error} />
        <div className="rule" />
        <h2>노출 순서 및 이름</h2>
        {data.categories.map((c) => (
          <form key={[c.id, c.name, c.position].join('/')} className="row" onSubmit={(e) => save(e, c)}>
            <select aria-label={c.name + ' 순서'} name="position" defaultValue={c.position}>
              {data.categories.map((k) => (
                <option key={k.id}>{k.position}</option>
              ))}
            </select>
            <input
              aria-label={c.name + ' 이름'}
              name="name"
              maxLength={36}
              defaultValue={c.name}
              required
            />
            <button className="btn outline" disabled={busy}>
              저장
            </button>
          </form>
        ))}
      </div>
    </>
  )
}
function Products() {
  const { data, error, reload } = useData<Catalog>('admin/catalog')
  const [q, search] = useState('')
  if (error) return <Failed message={error} />
  if (!data) return <Loading />
  if (section === 'categories') return <Categories data={data} reload={reload} />
  const { categories, products } = data
  const item = products.find((p) => p.id === Number(slug))
  if (slug)
    return item || slug === 'new' ? (
      <Editor item={item} categories={categories} />
    ) : (
      <Empty icon="Package" title="상품을 찾을 수 없습니다." />
    )
  const list = products.filter((p) =>
    (p.artist + ' ' + p.title).toLowerCase().includes(q.toLowerCase().trim())
  )
  return (
    <>
      <div className="row title">
        <h1>상품 관리</h1>
        <a href="/admin/products/new" className="btn">
          <I name="Plus" size={18} />
          상품 등록
        </a>
      </div>
      <div className="box table">
        <div className="row tableTop">
          <h2>전체 상품 ({list.length})</h2>
          <input
            type="search"
            aria-label="상품 검색"
            placeholder="상품명, 아티스트 검색"
            value={q}
            onChange={(e) => search(e.target.value)}
          />
        </div>
        <div className="prodRow head">
          <span>상품명</span>
          <span>카테고리</span>
          <span>가격</span>
          <span>판매 상태</span>
        </div>
        {list.map((p) => (
          <a className="prodRow" key={p.id} href={'/admin/products/' + p.id}>
            <div className="productName">
              <img src={p.images[0]} alt="" />
              <div>
                <small>{p.artist}</small>
                <b>{p.title}</b>
              </div>
            </div>
            <span>{categories.find((c) => c.id === p.category)?.name}</span>
            <b>{won(p.price)}</b>
            <span
              className={'status ' + (!p.enabled ? 'cancelled' : p.available ? 'completed' : 'new')}
            >
              {!p.enabled ? '비공개' : p.available ? '판매 중' : '품절'}
            </span>
            <I name="ChevronRight" size={17} />
          </a>
        ))}
        {!list.length && <Empty icon="Package" title="검색 결과가 없습니다." />}
      </div>
    </>
  )
}
function Admin() {
  const [error, fail] = useState('')
  useEffect(() => {
    const check = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload()
    }
    window.addEventListener('pageshow', check)
    return () => window.removeEventListener('pageshow', check)
  }, [])
  return (
    <div className="admin">
      <aside className="sidebar">
        <Logo />
        <nav>
          {menus.map(([key, label, icon]) => (
            <a className={section === key ? 'active' : ''} key={key} href={'/admin/' + key}>
              <I name={icon} size={20} />
              {label}
            </a>
          ))}
        </nav>
        <div className="bottom">
          <a href="/">
            <I name="ArrowUpRight" size={18} />
            스토어 보기
          </a>
          <button
            aria-label="로그아웃"
            onClick={async () => {
              try {
                await api('admin/logout', {})
                location.replace('/login')
              } catch (e) {
                fail(message(e))
              }
            }}
          >
            <I name="LogOut" size={18} />
            <span>로그아웃</span>
          </button>
        </div>
      </aside>
      <main>
        <ErrorBox message={error} />
        {section === 'orders' ? <Orders /> : <Products />}
      </main>
    </div>
  )
}
mount(<Admin />)
