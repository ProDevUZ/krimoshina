import { type Line, type Catalog, brand } from './model.js'
import { I } from './ui.js'
const { useState, useRef } = React
function useSaved<T>(key: string, initial: T): [T, (value: T) => void] {
  const [data, set] = useState<T>(() => {
    try {
      return JSON.parse(localStorage.getItem(brand + key) ?? 'null') ?? initial
    } catch {
      return initial
    }
  })
  return [
    data,
    (v: T) => {
      set(v)
      localStorage.setItem(brand + key, JSON.stringify(v))
    },
  ]
}
function useShop(catalog: Catalog) {
  const [cart, write] = useSaved<Line[]>('cart', [])
  const [likes, like] = useSaved<number[]>('likes', [])
  const [notice, say] = useState('')
  const toastTimer = useRef<number>(0)
  function toast(s: string) {
    say(s)
    clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => say(''), 3200)
  }
  const setCart = (v: Line[]) => {
    write(v)
    localStorage.removeItem(brand + 'attempt')
  }
  const count = cart.reduce((n, l) => n + l.qty, 0)
  const lines = cart.map((l) => ({ ...l, p: catalog.products.find((p) => p.id === l.id) }))
  const total = lines.reduce((n, l) => n + (l.p?.price || 0) * l.qty, 0)
  const invalid = (l: (typeof lines)[number]) =>
    !l.p?.available || !(l.p.options.length ? l.p.options.includes(l.option) : l.option === '')
  return { ...catalog, cart, setCart, count, lines, total, likes, like, notice, toast, invalid }
}
type Store = ReturnType<typeof useShop>
const Context = React.createContext<Store>(null!)
const useStore = () => React.useContext(Context)
function Browse() {
  return (
    <a href="/catalog" className="btn">
      쇼핑 계속하기 <I name="ArrowRight" size={17} />
    </a>
  )
}
function Counter({ qty, set }: { qty: number; set: (n: number) => void }) {
  return (
    <div className="counter">
      <button aria-label="수량 줄이기" disabled={qty <= 1} onClick={() => set(qty - 1)}>
        <I name="Minus" size={16} />
      </button>
      <b>{qty}</b>
      <button aria-label="수량 늘리기" disabled={qty >= 99} onClick={() => set(qty + 1)}>
        <I name="Plus" size={16} />
      </button>
    </div>
  )
}

export { Browse, Counter, Context, useShop, useStore }
