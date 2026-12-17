import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { Catalog, CartLine, Product } from './types'
import { defaults } from './display'
import { isDemo } from './nav'

export function won(n: number) {
  return n.toLocaleString('ko-KR') + '원'
}
export const key = isDemo ? 'ONBEAT.preview.v2.' : 'ONBEAT.v2.'
const volatile = new Map<string, string>()
export function read(k: string) {
  try {
    return localStorage.getItem(k) ?? volatile.get(k)
  } catch {
    return volatile.get(k)
  }
}
export function write(k: string, v: string) {
  volatile.set(k, v)
  try {
    localStorage.setItem(k, v)
  } catch {
    /* This tab can still shop without permanent storage. */
  }
}
function saved(k: string): unknown[] {
  try {
    const a = JSON.parse(read(k) || '[]')
    return Array.isArray(a) ? a : []
  } catch {
    return []
  }
}
function loadCart({ products }: Catalog): CartLine[] {
  const legacy = !isDemo && read(key + 'cart') == null
  return saved(legacy ? 'ONBEATcart' : key + 'cart').flatMap((entry) => {
    if (!entry || typeof entry !== 'object') return []
    const item = entry as Record<string, unknown>
    const productId = String(legacy ? item.id : item.productId)
    const quantity = Number(legacy ? item.qty : item.quantity)
    const price = Number(legacy ? products.find((p) => p.id === productId)?.price : item.price)
    const option = item.option
    if (
      typeof option !== 'string' ||
      !Number.isSafeInteger(quantity) ||
      quantity < 1 ||
      quantity > 99 ||
      !Number.isSafeInteger(price) ||
      price <= 0 ||
      !productId
    )
      return []
    return [{ productId, quantity, option, price }]
  })
}
function loadLikes() {
  return saved(!isDemo && read(key + 'likes') == null ? 'ONBEATlikes' : key + 'likes').map(String)
}
export function matches(p: Product, q: string) {
  const clean = (s: string) =>
    s
      .normalize('NFD')
      .replace(/[\u0300-\u036f\s-]/g, '')
      .toLowerCase()
  return clean([p.artist, p.name, p.edition, p.releaseDate, p.description].join(' ')).includes(clean(q))
}
function useShop(catalog: Catalog) {
  const [likes, setLikes] = useState(loadLikes)
  const [cart, saveCart] = useState(() => loadCart(catalog))
  const [message, show] = useState<{ text: string; link?: string } | null>(null)
  const timer = useRef<number>(0)
  function toast(text: string, link?: string) {
    clearTimeout(timer.current)
    show({ text, link })
    timer.current = window.setTimeout(() => show(null), 2600)
  }
  function toggle(id: string) {
    const exists = likes.includes(id)
    const next = exists ? likes.filter((x) => x !== id) : [id, ...likes]
    setLikes(next)
    write(key + 'likes', JSON.stringify(next))
    toast(exists ? '찜한 상품에서 삭제했어요.' : '찜한 상품에 추가했어요.', '/wishlist')
  }
  function setCart(lines: CartLine[]) {
    saveCart(lines)
    write(key + 'cart', JSON.stringify(lines))
    write(key + 'attempt', '')
  }
  function inCart(id: string) {
    return cart.reduce((n, line) => line.productId === id ? n + line.quantity : n, 0)
  }
  function add(p: Product, option: string, quantity: number) {
    if (p.stock !== undefined && inCart(p.id) + quantity > p.stock) {
      toast('구매 가능한 재고는 총 ' + p.stock + '개입니다.', '/cart')
      return false
    }
    const line = cart.find((l) => l.productId === p.id && l.option === option)
    if (!p.available || (line?.quantity || 0) + quantity > 99) {
      toast('같은 옵션은 최대 99개까지 담을 수 있어요.')
      return false
    }
    setCart(
      line
        ? cart.map((l) => (l === line ? { ...l, quantity: l.quantity + quantity } : l))
        : [...cart, { productId: p.id, option, quantity, price: p.price }],
    )
    return true
  }
  useEffect(() => {
    function sync(e: StorageEvent) {
      if (e.key === key + 'likes') setLikes(loadLikes())
      if (e.key === key + 'cart') saveCart(loadCart(catalog))
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [catalog])
  useEffect(() => () => clearTimeout(timer.current), [])
  const count = cart.reduce((n, l) => n + l.quantity, 0)
  const lines = cart.map((l) => {
    const p = catalog.products.find((item) => item.id === l.productId)
    return {
      ...l,
      p,
      shortage: p?.stock !== undefined && inCart(p.id) > p.stock,
      limit: p?.stock === undefined ? 99 : p.stock - inCart(p.id) + l.quantity,
      invalid: !p?.available || (p.options.length ? !p.options.includes(l.option) : !!l.option),
      changed: !!p && p.price !== l.price,
    }
  })
  const blocked = lines.some((l) => l.invalid || l.changed || l.shortage)
  const total = lines.reduce((n, l) => n + (l.p?.price || 0) * l.quantity, 0)
  const settings = catalog.settings ?? defaults
  return { ...catalog, settings, delivery: settings.delivery, likes, toggle, cart, setCart, count, add, lines, total, blocked, message, toast, show }
}
const Shop = createContext<ReturnType<typeof useShop> | null>(null)
export function StoreProvider({ catalog, children }: { catalog: Catalog; children: ReactNode }) {
  return <Shop.Provider value={useShop(catalog)}>{children}</Shop.Provider>
}
export function useStore() {
  const s = useContext(Shop)
  if (!s) throw new Error('StoreProvider missing')
  return s
}
