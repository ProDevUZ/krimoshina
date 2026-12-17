import { useSyncExternalStore, type ComponentProps } from 'react'

export const isDemo = document.documentElement.dataset.demo === 'true'
export const url = (path: string) => (isDemo ? '#' + path : path)
export const productUrl = (id: string, version = '') =>
  '/product/' + encodeURIComponent(id) + (version ? '?' + new URLSearchParams({ version }) : '')
export const listing = (category = '', q = '') => {
  const params = new URLSearchParams()
  if (category) params.set('category', category)
  if (q) params.set('q', q)
  return '/catalog' + (params.size ? '?' + params : '')
}

function current() {
  return isDemo ? location.hash.slice(1) || '/' : location.pathname + location.search
}
function observe(listener: () => void) {
  window.addEventListener('popstate', listener)
  window.addEventListener('hashchange', listener)
  window.addEventListener('onbeat:navigate', listener)
  return () => {
    window.removeEventListener('popstate', listener)
    window.removeEventListener('hashchange', listener)
    window.removeEventListener('onbeat:navigate', listener)
  }
}
export function useLocation() {
  const value = useSyncExternalStore(observe, current)
  return new URL(value.startsWith('/') && !value.startsWith('//') ? value : '/', 'https://onbeat.local/')
}
export function navigate(path: string, replace = false) {
  if (replace || current() === path) history.replaceState(null, '', url(path))
  else history.pushState(null, '', url(path))
  window.dispatchEvent(new Event('onbeat:navigate'))
  window.scrollTo(0, 0)
}

export function Link({ to, onClick, ...props }: Omit<ComponentProps<'a'>, 'href'> & { to: string }) {
  return (
    <a
      {...props}
      href={url(to)}
      onClick={(event) => {
        onClick?.(event)
        if (
          event.defaultPrevented ||
          event.button ||
          event.shiftKey ||
          event.ctrlKey ||
          event.metaKey ||
          event.altKey
        )
          return
        event.preventDefault()
        navigate(to)
      }}
    />
  )
}
