import { useLayoutEffect, useMemo, useRef } from 'react'
import { useLocation } from '../nav'

export type Page = {
  tab: 'dashboard' | 'orders' | 'products' | 'categories' | 'customers' | 'reports' | 'display' | 'banners' | 'missing'
  slug?: string
}
const offline = location.protocol === 'file:' || document.documentElement.dataset.demo === 'true'
export const storefront = offline ? '#/' : '/'

function readPage(path: string): Page {
  const [, section, tab, slug, extra] = path.replace(/\/+$/, '').split('/')
  if (section === 'login' || (section === 'admin' && !tab)) return { tab: 'dashboard' }
  if (section === 'admin' && !slug && !extra &&
    (tab === 'dashboard' || tab === 'categories' || tab === 'customers' || tab === 'reports' || tab === 'display' || tab === 'banners'))
    return { tab }
  if (
    section !== 'admin' ||
    extra ||
    (tab !== 'products' && tab !== 'orders')
  )
    return { tab: 'missing' }
  try {
    return { tab, slug: slug ? decodeURIComponent(slug) : undefined }
  } catch {
    return { tab: 'missing' }
  }
}

function pageURL({ tab, slug }: Page) {
  return (offline ? '#' : '') + '/admin/' + tab + (slug ? '/' + encodeURIComponent(slug) : '')
}

function snapshot() {
  return { href: location.href, state: history.state }
}

export function useAdminRoute(busy: boolean, dirty: boolean, clearDraft: () => void) {
  // Use the same location subscription as the storefront, including Back/Forward.
  const { pathname } = useLocation()
  const page = useMemo(() => readPage(pathname), [pathname])
  const current = useRef(snapshot())
  const reverting = useRef(false)

  function mayLeave() {
    return (
      !busy && (!dirty || window.confirm('Discard your unsaved changes?'))
    )
  }

  function commit(next: Page, replace: boolean, day?: string) {
    const position = (history.state?.adminPosition ?? 0) + (replace ? 0 : 1)
    const fromList = page.tab === 'orders' && !page.slug && next.tab === 'orders' && !!next.slug
    const daily = day
      ? { date: day, source: page.tab, key: crypto.randomUUID() }
      : fromList ? history.state?.daily : undefined
    const data = { adminPosition: position, daily, fromList }
    if (replace) history.replaceState(data, '', pageURL(next))
    else history.pushState(data, '', pageURL(next))
    current.current = snapshot()
    clearDraft()
    window.dispatchEvent(new Event('onbeat:navigate'))
    window.scrollTo(0, 0)
  }

  useLayoutEffect(() => {
    if (history.state?.adminPosition == null) {
      history.replaceState({ ...history.state, adminPosition: 0 }, '')
      current.current = snapshot()
    }
    function sync(event: Event) {
      const previous = current.current
      if (previous.href === location.href) {
        current.current = snapshot()
        reverting.current = false
        return
      }
      // Popstate can be followed by hashchange for the same traversal in the demo.
      if (reverting.current || !mayLeave()) {
        event.stopImmediatePropagation()
        if (reverting.current) return
        const delta = previous.state?.adminPosition - history.state?.adminPosition
        if (Number.isInteger(delta) && delta !== 0) {
          reverting.current = true
          history.go(delta)
        } else {
          history.pushState(previous.state, '', previous.href)
        }
        return
      }
      current.current = snapshot()
      clearDraft()
    }
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault()
      event.returnValue = true
    }
    if (dirty || busy) window.addEventListener('beforeunload', warn)
    window.addEventListener('popstate', sync, true)
    window.addEventListener('hashchange', sync, true)
    window.addEventListener('onbeat:navigate', sync, true)
    return () => {
      window.removeEventListener('beforeunload', warn)
      window.removeEventListener('popstate', sync, true)
      window.removeEventListener('hashchange', sync, true)
      window.removeEventListener('onbeat:navigate', sync, true)
    }
  })

  return {
    page,
    daily: history.state?.daily as { date: string; source: 'reports' | 'dashboard'; key: string } | undefined,
    fromList: !!history.state?.fromList,
    mayLeave,
    openDay(day: string) {
      if (mayLeave()) commit({ tab: 'orders' }, false, day)
    },
    navigate(next: Page) {
      if (mayLeave()) commit(next, false)
    },
    afterSave(next: Page) {
      commit(next, true)
    },
  }
}
