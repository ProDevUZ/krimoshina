import { useEffect, useState } from 'react'
import {
  ChartColumn,
  GalleryHorizontal,
  LayoutDashboard,
  SlidersHorizontal,
  Trash2,
  Users,
  Check,
  ChevronLeft,
  Disc3,
  Eye,
  EyeOff,
  ExternalLink,
  ListOrdered,
  LockKeyhole,
  LogOut,
  Plus,
  RefreshCw,
  Store,
  Tags,
  X,
} from 'lucide-react'
import type { Catalog, Order } from '../types'
import { productUrl, url } from '../nav'
import { Categories } from './Categories'
import { type Filters, OrderDetail, Orders } from './Orders'
import type { CatalogChange } from '../management'
import { Banners } from './Banners'
import { Reports } from './Analytics'
import { Dashboard, Customers } from './Insights'
import { allProducts, ProductList } from './ProductList'
import { Display } from './Display'
import { ProductEditor } from './Products'
import { ApiError, type Controls, Empty, Heading, message, request, Spinner } from './ui'
import { storefront, useAdminRoute } from './navigation'
import './admin.css'
import './workspace.css'
import './studio.css'

const sections = [
  { id: 'dashboard', label: '대시보드', short: '홈', icon: LayoutDashboard },
  { id: 'orders', label: '주문 관리', short: '주문', icon: ListOrdered },
  { id: 'products', label: '상품 관리', short: '상품', icon: Disc3 },
  { id: 'categories', label: '카테고리', short: '분류', icon: Tags },
  { id: 'banners', label: '배너 관리', short: '배너', icon: GalleryHorizontal },
  { id: 'customers', label: '고객 내역', short: '고객', icon: Users },
  { id: 'reports', label: '판매 분석', short: '분석', icon: ChartColumn },
  { id: 'display', label: '스토어 설정', short: '설정', icon: SlidersHorizontal },
] as const

type Data = { catalog: Catalog; orders: Order[] }
type Notice = { kind: 'alert' | 'status'; text: string }

async function loadData(signal?: AbortSignal): Promise<Data> {
  const catalog = await request<Catalog>('catalog', 'GET', undefined, signal)
  const { orders } = await request<{ orders: Order[] }>('orders', 'GET', undefined, signal)
  return { catalog, orders }
}

function Brand() {
  return (
    <a href={storefront} className="adm-brand">
      <img src="/wordmark.svg" alt="ONBEAT" />
    </a>
  )
}

function Login({ onSuccess, expired }: { onSuccess: (data: Data) => void; expired: boolean }) {
  const [busy, setBusy] = useState(false)
  const [visible, setVisible] = useState(false)
  const [error, setError] = useState(expired ? '로그인 시간이 만료되었습니다. 다시 로그인해 주세요.' : '')
  return (
    <main className="adm-login">
      <div className="adm-sleeve" aria-hidden="true">
        <div className="adm-vinyl">
          <div>
            <img src="/wordmark.svg" alt="" />
          </div>
        </div>
      </div>
      <form
        className="adm-login-form adm-fields"
        onSubmit={async (event) => {
          event.preventDefault()
          if (busy) return
          const form = new FormData(event.currentTarget)
          setError('')
          setBusy(true)
          try {
            await request('login', 'POST', { username: form.get('username'), password: form.get('password') })
            onSuccess(await loadData())
          } catch (err) {
            setError(message(err))
          } finally {
            setBusy(false)
          }
        }}
      >
        <Brand />
        <h1>관리자 로그인</h1>
        {error && (
          <p className="adm-problem" role="alert">
            {error}
          </p>
        )}
        <label>
          아이디
          <input name="username" autoComplete="username" required />
        </label>
        <div className="adm-password">
          <label>
            비밀번호
            <input
              type={visible ? 'text' : 'password'}
              name="password"
              autoComplete="current-password"
              required
            />
          </label>
          <button
            type="button"
            onClick={() => setVisible(!visible)}
            aria-label={visible ? '비밀번호 숨기기' : '비밀번호 표시'}
          >
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        <button className="adm-btn adm-large" disabled={busy}>
          {busy ? <Spinner /> : <LockKeyhole size={17} />} 로그인
        </button>
        <a className="adm-back" href={storefront}>
          <Store size={16} />
          스토어로 돌아가기
        </a>
      </form>
    </main>
  )
}

function Workspace({ initial, leave }: { initial: Data; leave: (expired: boolean) => void }) {
  const [{ catalog, orders }, setData] = useState(initial)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [busy, setBusy] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [orderFilters, setOrderFilters] = useState<Filters>({ status: 'all', text: '' })
  const [productFilters, setProductFilters] = useState(allProducts)
  const { page, mayLeave, navigate, afterSave } = useAdminRoute(busy, dirty, () => {
    setDirty(false)
    setNotice(null)
  })
  const activeOrder = page.tab === 'orders' ? orders.find((row) => row.id === page.slug) : undefined
  const product = page.tab === 'products' ? catalog.products.find((row) => row.id === page.slug) : undefined

  useEffect(() => {
    if (notice?.kind !== 'status') return
    const id = window.setTimeout(() => setNotice(null), 3600)
    return () => window.clearTimeout(id)
  }, [notice])

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [page])

  // Keep live order totals fresh without replacing an editor or an in-flight save.
  useEffect(() => {
    if (busy || dirty || page.slug || !['dashboard', 'orders', 'customers', 'reports'].includes(page.tab)) return
    const controller = new AbortController()
    let loading = false
    async function refresh() {
      if (document.hidden || loading) return
      loading = true
      try {
        const data = await loadData(controller.signal)
        if (!controller.signal.aborted) setData(data)
      } catch (error) {
        if (controller.signal.aborted) return
        if (error instanceof ApiError && error.status === 401) leave(true)
        else setNotice({ kind: 'alert', text: '자동 새로고침에 실패했습니다. 다시 시도해 주세요.' })
      } finally {
        loading = false
      }
    }
    const interval = window.setInterval(refresh, 90_000)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      controller.abort()
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [busy, dirty, page, leave])

  const controls: Controls = {
    busy,
    dirty: setDirty,
    async run(operation, success) {
      if (busy) return
      setBusy(true)
      setNotice(null)
      try {
        await operation()
        if (success) setNotice({ kind: 'status', text: success })
      } catch (error) {
        if (error instanceof ApiError && error.status === 401) return leave(true)
        setNotice({ kind: 'alert', text: message(error) })
      } finally {
        setBusy(false)
      }
    },
  }

  function update(body: CatalogChange, done?: () => void) {
    controls.run(async () => {
      const next = await request<Catalog>('catalog', 'PATCH', body)
      setData({ catalog: next, orders })
      setDirty(false)
      done?.()
    }, '변경 사항을 저장했습니다.')
  }
  const seeDay = (date: string) => {
    setOrderFilters({ status: 'all', text: '', from: date, until: date })
    navigate({ tab: 'orders' })
  }
  const openOrder = (slug: string) => navigate({ tab: 'orders', slug })
  const openProduct = (slug: string) => navigate({ tab: 'products', slug })
  const refresh = (
    <button className="adm-btn adm-outline" aria-label="새로고침" title="새로고침" disabled={busy}
      onClick={() => controls.run(async () => setData(await loadData()), '새로고침했습니다.')}>
      {busy ? <Spinner /> : <RefreshCw size={16} />}
    </button>
  )
  const add = <button className="adm-btn" disabled={busy} onClick={() => openProduct('new')}>
    <Plus size={17} />상품 등록
  </button>
  const pending = orders.filter((order) => order.status === 'new').length
  return (
    <div className="adm-shell">
      <header className="adm-head">
        <div className="adm-wrap">
          <Brand />
          <nav aria-label="관리자 메뉴">
            {sections.map(({ id, label, short, icon: Icon }) => (
              <button
                key={id}
                aria-label={label}
                disabled={busy}
                aria-current={page.tab === id ? 'page' : undefined}
                onClick={() => {
                  if (page.tab !== id || page.slug) navigate({ tab: id })
                }}
              >
                <Icon size={18} aria-hidden="true" />
                <span>{label}</span><span>{short}</span>
                {id === 'orders' && pending > 0 && <b>{pending}</b>}
              </button>
            ))}
          </nav>
          <div className="adm-quick">
            <a
              href={storefront}
              target={storefront === '/' ? '_blank' : undefined}
              rel="noopener"
              aria-label="스토어 보기"
            >
              <Store size={18} />
              스토어 보기
            </a>
            <button
              aria-label="로그아웃"
              title="로그아웃"
              disabled={busy}
              onClick={() => {
                if (mayLeave())
                  controls.run(async () => {
                    await request('logout', 'POST')
                    leave(false)
                  })
              }}
            >
              <LogOut size={18} />
              <span>로그아웃</span>
            </button>
          </div>
        </div>
      </header>
      <main className="adm-wrap adm-content">
        {page.tab === 'dashboard' && (
          <>
            <Heading title="운영 현황">
              <div className="adm-tools">
                <time>{new Date().toLocaleDateString('ko-KR', { timeZone: 'Asia/Seoul', dateStyle: 'full' })}</time>
                {refresh}{add}
              </div>
            </Heading>
            <Dashboard banners={() => navigate({ tab: 'banners' })} seeDay={seeDay} catalog={catalog} orders={orders} open={openOrder} edit={openProduct}
              display={() => navigate({ tab: 'display' })} reports={() => navigate({ tab: 'reports' })}
              seeProducts={(patch) => {
                setProductFilters({ ...allProducts, ...patch })
                navigate({ tab: 'products' })
              }}
              seeOrders={(onlyNew) => {
                setOrderFilters({ text: '', status: onlyNew ? 'new' : 'all' })
                navigate({ tab: 'orders' })
              }}
            />
          </>
        )}
        {page.tab === 'customers' && <>
          <Heading title="고객 내역">{refresh}</Heading>
          <Customers orders={orders} open={openOrder} />
        </>}
        {page.tab === 'reports' && <>
          <Heading title="판매 분석">{refresh}</Heading>
          <Reports orders={orders} catalog={catalog} seeDay={seeDay} />
        </>}
        {page.tab === 'banners' && <Banners catalog={catalog} controls={controls}
          save={(banners) => update({ action: 'banners', banners })} />}
        {page.tab === 'display' && <Display
          key={JSON.stringify(catalog.settings)}
          catalog={catalog} controls={controls}
          save={(settings) => update({ action: 'settings', settings })}
        />}
        {page.tab === 'missing' && (
          <Empty>
            페이지를 찾을 수 없습니다.
            <button className="adm-link" onClick={() => navigate({ tab: 'orders' })}>
              주문 목록
            </button>
          </Empty>
        )}
        {page.tab === 'orders' &&
          (page.slug ? (
            <>
              <button className="adm-back" onClick={() => navigate({ tab: 'orders' })}>
                <ChevronLeft size={16} />
                {orderFilters.history ? '변경 이력' : '주문 목록'}
              </button>
              {activeOrder ? (
                <OrderDetail
                  key={activeOrder.id}
                  order={activeOrder}
                  controls={controls}
                  onSave={async (next) => {
                    const updatedOrders = orders.map((row) => row.id === next.id ? next : row)
                    setData({ catalog, orders: updatedOrders })
                    if ((next.status === 'cancelled') !== (activeOrder.status === 'cancelled'))
                      setData({ catalog: await request<Catalog>('catalog'), orders: updatedOrders })
                  }}
                />
              ) : (
                <Empty>주문을 찾을 수 없습니다.</Empty>
              )}
            </>
          ) : (
            <>
              <Heading title="주문 관리">
                <button
                  className="adm-btn adm-outline"
                  disabled={busy}
                  onClick={() =>
                    controls.run(async () => setData(await loadData()), '주문 목록을 새로고침했습니다.')
                  }
                >
                  {busy ? <Spinner /> : <RefreshCw size={16} />}새로고침
                </button>
              </Heading>
              <Orders
                orders={orders}
                filters={orderFilters}
                onFilter={setOrderFilters}
                onOpen={openOrder}
              />
            </>
          ))}
        {page.tab === 'products' &&
          (page.slug ? (
            <>
              <button className="adm-back" onClick={() => navigate({ tab: 'products' })}>
                <ChevronLeft size={16} />
                상품 목록
              </button>
              {product || page.slug === 'new' ? (
                <>
                  <Heading title={product ? '상품 수정' : '상품 등록'}>
                    {product && <div className="adm-tools">
                      {product.visible && <a className="adm-more" target="_blank" rel="noopener"
                        href={url(productUrl(product.id))}><ExternalLink size={15} />상품 보기</a>}
                      <button className="adm-danger" disabled={busy} onClick={() => {
                        if (window.confirm('‘' + product.name + '’ 상품을 영구 삭제할까요? 기존 주문 내역은 유지됩니다.'))
                          update({ action: 'remove', ids: [product.id] }, () => afterSave({ tab: 'products' }))
                      }}><Trash2 size={16} />상품 삭제</button>
                    </div>}
                  </Heading>
                  <ProductEditor
                    key={page.slug}
                    categories={catalog.categories}
                    product={product}
                    controls={controls}
                    onSave={(saved) => {
                      const products = product
                        ? catalog.products.map((entry) => (entry.id === saved.id ? saved : entry))
                        : [saved, ...catalog.products]
                      setData({ catalog: { ...catalog, products }, orders })
                      if (!product) setProductFilters(allProducts)
                      afterSave({ tab: 'products' })
                    }}
                  />
                </>
              ) : (
                <Empty>상품을 찾을 수 없습니다.</Empty>
              )}
            </>
          ) : (
            <>
              <Heading title="상품 관리">{add}</Heading>
              <ProductList catalog={catalog} filters={productFilters} onFilter={setProductFilters}
                onOpen={openProduct} update={update} busy={busy} />
            </>
          ))}
        {page.tab === 'categories' && (
          <>
            <Heading title="카테고리" />
            <Categories
              key={catalog.categories.length}
              browse={(category) => {
                setProductFilters({ ...allProducts, category })
                navigate({ tab: 'products' })
              }}
              list={catalog.categories}
              products={catalog.products}
              remove={(category) => {
                if (window.confirm('‘' + category.name + '’ 카테고리를 삭제할까요?'))
                  update({ action: 'removeCategory', id: category.id }, () => setProductFilters(allProducts))
              }}
              controls={controls}
              onUpdate={(categories) => setData({ catalog: { ...catalog, categories }, orders })}
            />
          </>
        )}
      </main>
      {notice && (
        <div className="adm-toast" role={notice.kind}>
          {notice.kind === 'status' && <Check size={18} />}
          {notice.text}
          <button onClick={() => setNotice(null)} aria-label="닫기">
            <X size={18} />
          </button>
        </div>
      )}
    </div>
  )
}

export default function Admin() {
  const [session, setSession] = useState<Data | null | undefined>(undefined)
  const [expired, setExpired] = useState(false)
  const [error, setError] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    function revalidate(event: PageTransitionEvent) {
      if (!event.persisted) return
      setSession(undefined)
      setError('')
      setExpired(false)
      setAttempt((value) => value + 1)
    }
    window.addEventListener('pageshow', revalidate)
    const previous = document.title
    document.title = '관리자 · ONBEAT'
    const controller = new AbortController()
    loadData(controller.signal)
      .then(setSession)
      .catch((err) => {
        if (controller.signal.aborted) return
        if (err instanceof ApiError && err.status === 401) setSession(null)
        else setError(message(err))
      })
    return () => {
      window.removeEventListener('pageshow', revalidate)
      document.title = previous
      controller.abort()
    }
  }, [attempt])

  return (
    <div className="adm" lang="ko">
      {session === undefined ? (
        <main className="adm-loading">
          {error ? (
            <>
              <p role="alert">{error}</p>
              <button
                className="adm-btn"
                onClick={() => {
                  setError('')
                  setAttempt(attempt + 1)
                }}
              >
                다시 시도
              </button>
              <a href={storefront}>스토어 보기</a>
            </>
          ) : (
            <div role="status">
              <Spinner /> 불러오는 중
            </div>
          )}
        </main>
      ) : session === null ? (
        <Login onSuccess={setSession} expired={expired} />
      ) : (
        <Workspace
          initial={session}
          leave={(didExpire) => {
            setSession(null)
            setExpired(didExpire)
          }}
        />
      )}
    </div>
  )
}
