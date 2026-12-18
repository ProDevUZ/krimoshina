import { lazy, Suspense, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { useLocation } from './nav'
import { StoreProvider } from './state'
import { Shop } from './Shop'
import type { Catalog } from './types'
import './base.css'
import './shop.css'
import './hero.css'
const Admin = lazy(() => import('./admin/Admin'))

function Loading() {
  return (
    <div role="status" className="loading">
      불러오는 중입니다.
    </div>
  )
}

function App() {
  const page = useLocation()
  const admin = page.pathname === '/login' || /^\/admin(\/|$)/.test(page.pathname)
  const [catalog, setCatalog] = useState<Catalog>()
  const [failed, fail] = useState(false)
  useEffect(() => {
    if (admin) {
      const language = document.documentElement.lang
      document.documentElement.lang = 'en'
      document.title = 'Admin | ONBEAT'
      setCatalog(undefined)
      return () => { document.documentElement.lang = language }
    }
    let alive = true
    let seq = 0
    async function load() {
      const current = ++seq
      try {
        const response = await fetch('/api/catalog', { cache: 'no-store' })
        if (!response.ok) throw Error()
        const data = await response.json()
        if (alive && current === seq) {
          setCatalog(data)
          fail(false)
        }
      } catch {
        if (alive && current === seq) fail(true)
      }
    }
    function onShow(e: PageTransitionEvent) {
      if (e.persisted) load()
    }
    load()
    window.addEventListener('pageshow', onShow)
    window.addEventListener('focus', load)
    return () => {
      alive = false
      window.removeEventListener('pageshow', onShow)
      window.removeEventListener('focus', load)
    }
  }, [admin])
  if (admin)
    return (
      <Suspense fallback={<div role="status" className="loading" lang="en">Loading…</div>}>
        <Admin />
      </Suspense>
    )
  if (!catalog)
    return failed ? (
      <div className="empty">
        <h2>상품을 불러오지 못했어요.</h2>
        <button className="btn" onClick={() => location.reload()}>
          다시 시도
        </button>
      </div>
    ) : (
      <Loading />
    )
  return (
    <StoreProvider catalog={catalog}>
      <Shop page={page} />
    </StoreProvider>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
