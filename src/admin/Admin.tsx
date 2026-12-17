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
  { id: 'dashboard', label: 'Dashboard', short: 'Home', icon: LayoutDashboard },
  { id: 'orders', label: 'Orders', short: 'Orders', icon: ListOrdered },
  { id: 'products', label: 'Products', short: 'Products', icon: Disc3 },
  { id: 'categories', label: 'Categories', short: 'Categories', icon: Tags },
  { id: 'banners', label: 'Banners', short: 'Banners', icon: GalleryHorizontal },
  { id: 'customers', label: 'Customers', short: 'Customers', icon: Users },
  { id: 'reports', label: 'Analytics', short: 'Analytics', icon: ChartColumn },
  { id: 'display', label: 'Store settings', short: 'Settings', icon: SlidersHorizontal },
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
  const [error, setError] = useState(expired ? 'Your session expired. Sign in again.' : '')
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
        <h1>Admin sign in</h1>
        {error && (
          <p className="adm-problem" role="alert">
            {error}
          </p>
        )}
        <label>
          Username
          <input name="username" autoComplete="username" required />
        </label>
        <div className="adm-password">
          <label>
            Password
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
            aria-label={visible ? 'Hide password' : 'Show password'}
          >
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        <button className="adm-btn adm-large" disabled={busy}>
          {busy ? <Spinner /> : <LockKeyhole size={17} />} Sign in
        </button>
        <a className="adm-back" href={storefront}>
          <Store size={16} />
          Back to store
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
  const [listFilters, setListFilters] = useState<Filters>({ status: 'all', text: '' })
  const [dayFilters, setDayFilters] = useState<Record<string, Filters>>({})
  const [productFilters, setProductFilters] = useState(allProducts)
  const { page, daily, openDay, fromList, mayLeave, navigate, afterSave } = useAdminRoute(busy, dirty, () => {
    setDirty(false)
    setNotice(null)
  })
  // Keep searches in memory and separate a day's orders from the main order list.
  const orderFilters: Filters = daily
    ? dayFilters[daily.key] ?? { status: 'all', text: '', from: daily.date, until: daily.date }
    : listFilters
  function filterOrders(filters: Filters) {
    if (daily) setDayFilters((values) => ({ ...values, [daily.key]: filters }))
    else setListFilters(filters)
  }
  const activeOrder = page.tab === 'orders' ? orders.find((row) => row.id === page.slug) : undefined
  const product = page.tab === 'products' ? catalog.products.find((row) => row.id === page.slug) : undefined

  useEffect(() => {
    if (notice?.kind !== 'status') return
    const id = window.setTimeout(() => setNotice(null), 3600)
    return () => window.clearTimeout(id)
  }, [notice])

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
        else setNotice({ kind: 'alert', text: 'Auto-refresh failed. Try refreshing manually.' })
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
    }, 'Changes saved.')
  }
  const openOrder = (slug: string) => navigate({ tab: 'orders', slug })
  const openProduct = (slug: string) => navigate({ tab: 'products', slug })
  const refresh = (
    <button className="adm-btn adm-outline" aria-label="Refresh" title="Refresh" disabled={busy}
      onClick={() => controls.run(async () => setData(await loadData()), 'Data refreshed.')}>
      {busy ? <Spinner /> : <RefreshCw size={16} />}
    </button>
  )
  const add = <button className="adm-btn" disabled={busy} onClick={() => openProduct('new')}>
    <Plus size={17} />Add product
  </button>
  const pending = orders.filter((order) => order.status === 'new').length
  return (
    <div className="adm-shell">
      <header className="adm-head">
        <div className="adm-wrap">
          <Brand />
          <nav aria-label="Admin navigation">
            {sections.map(({ id, label, short, icon: Icon }) => (
              <button
                key={id}
                aria-label={label}
                disabled={busy}
                aria-current={page.tab === id ? 'page' : undefined}
                onClick={() => {
                  if (daily?.source === id && !page.slug) history.back()
                  else if (page.tab !== id || page.slug) navigate({ tab: id })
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
              aria-label="View store"
            >
              <Store size={18} />
              View store
            </a>
            <button
              aria-label="Sign out"
              title="Sign out"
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
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </header>
      <main className="adm-wrap adm-content">
        {page.tab === 'dashboard' && (
          <>
            <Heading title="Dashboard">
              <div className="adm-tools">
                <time>{new Date().toLocaleDateString('en-US', { timeZone: 'Asia/Seoul', dateStyle: 'full' })}</time>
                {refresh}{add}
              </div>
            </Heading>
            <Dashboard banners={() => navigate({ tab: 'banners' })} seeDay={openDay} catalog={catalog} orders={orders} open={openOrder} edit={openProduct}
              display={() => navigate({ tab: 'display' })} reports={() => navigate({ tab: 'reports' })}
              seeProducts={(patch) => {
                setProductFilters({ ...allProducts, ...patch })
                navigate({ tab: 'products' })
              }}
              seeOrders={(onlyNew) => {
                setListFilters({ text: '', status: onlyNew ? 'new' : 'all' })
                navigate({ tab: 'orders' })
              }}
            />
          </>
        )}
        {page.tab === 'customers' && <>
          <Heading title="Customers">{refresh}</Heading>
          <Customers orders={orders} open={openOrder} />
        </>}
        {page.tab === 'reports' && <>
          <Heading title="Analytics">{refresh}</Heading>
          <Reports orders={orders} catalog={catalog} seeDay={openDay} />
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
            Page not found.
            <button className="adm-link" onClick={() => navigate({ tab: 'orders' })}>
              Order list
            </button>
          </Empty>
        )}
        {page.tab === 'orders' &&
          (page.slug ? (
            <>
              <button className="adm-back" onClick={() => fromList ? history.back() : navigate({ tab: 'orders' })}>
                <ChevronLeft size={16} />
                {orderFilters.history ? 'Order history' : 'Order list'}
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
                <Empty>Order not found.</Empty>
              )}
            </>
          ) : (
            <>
              {daily && <button className="adm-back" onClick={() => history.back()}>
                <ChevronLeft size={16} />Back to {daily.source === 'reports' ? 'Analytics' : 'Dashboard'}
              </button>}
              <Heading title="Orders">
                <button
                  className="adm-btn adm-outline"
                  disabled={busy}
                  onClick={() =>
                    controls.run(async () => setData(await loadData()), 'Orders refreshed.')
                  }
                >
                  {busy ? <Spinner /> : <RefreshCw size={16} />}Refresh
                </button>
              </Heading>
              <Orders
                orders={orders}
                filters={orderFilters}
                onFilter={filterOrders}
                onOpen={openOrder}
              />
            </>
          ))}
        {page.tab === 'products' &&
          (page.slug ? (
            <>
              <button className="adm-back" onClick={() => navigate({ tab: 'products' })}>
                <ChevronLeft size={16} />
                Product list
              </button>
              {product || page.slug === 'new' ? (
                <>
                  <Heading title={product ? 'Edit product' : 'Add product'}>
                    {product && <div className="adm-tools">
                      {product.visible && <a className="adm-more" target="_blank" rel="noopener"
                        href={url(productUrl(product.id))}><ExternalLink size={15} />View product</a>}
                      <button className="adm-danger" disabled={busy} onClick={() => {
                        if (window.confirm('Permanently delete “' + product.name + '”? Existing orders will stay in your records.'))
                          update({ action: 'remove', ids: [product.id] }, () => afterSave({ tab: 'products' }))
                      }}><Trash2 size={16} />Delete product</button>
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
                <Empty>Product not found.</Empty>
              )}
            </>
          ) : (
            <>
              <Heading title="Products">{add}</Heading>
              <ProductList catalog={catalog} filters={productFilters} onFilter={setProductFilters}
                onOpen={openProduct} update={update} busy={busy} />
            </>
          ))}
        {page.tab === 'categories' && (
          <>
            <Heading title="Categories" />
            <Categories
              key={catalog.categories.length}
              browse={(category) => {
                setProductFilters({ ...allProducts, category })
                navigate({ tab: 'products' })
              }}
              list={catalog.categories}
              products={catalog.products}
              remove={(category) => {
                if (window.confirm('Delete the category “' + category.name + '”?'))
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
          <button onClick={() => setNotice(null)} aria-label="Dismiss">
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
      controller.abort()
    }
  }, [attempt])

  return (
    <div className="adm" lang="en">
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
                Try again
              </button>
              <a href={storefront}>View store</a>
            </>
          ) : (
            <div role="status">
              <Spinner /> Loading…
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
