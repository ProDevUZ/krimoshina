import { useLayoutEffect, useRef, useState } from 'react'

export type Page = {
  tab: 'dashboard' | 'orders' | 'products' | 'categories' | 'customers' | 'reports' | 'display' | 'banners' | 'missing'
  slug?: string
}
const offline = location.protocol === 'file:' || document.documentElement.dataset.demo === 'true'
export const storefront = offline ? '#/' : '/'

function readPage(): Page {
  const path = offline ? location.hash.slice(1).split('?')[0] : location.pathname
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
  const [page, setPage] = useState(readPage)
  const current = useRef(snapshot())
  const reverting = useRef(false)

  function mayLeave() {
    return (
      !busy && (!dirty || window.confirm('저장하지 않은 변경 사항이 있습니다. 변경 사항을 버리시겠습니까?'))
    )
  }

  function commit(next: Page, replace: boolean) {
    const position = (history.state?.adminPosition ?? 0) + (replace ? 0 : 1)
    const data = { ...history.state, adminPosition: position }
    if (replace) history.replaceState(data, '', pageURL(next))
    else history.pushState(data, '', pageURL(next))
    current.current = snapshot()
    clearDraft()
    setPage(next)
    window.dispatchEvent(new Event('onbeat:navigate'))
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
      setPage(readPage())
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
    mayLeave,
    navigate(next: Page) {
      if (mayLeave()) commit(next, false)
    },
    afterSave(next: Page) {
      commit(next, true)
    },
  }
}
