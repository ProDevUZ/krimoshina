import { icons } from './icons.js'
import { brand } from './model.js'
export type SymbolName = keyof typeof icons
export function I({
  name,
  size = 21,
  filled = false,
}: {
  name: SymbolName
  size?: number
  filled?: boolean
}) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? 'currentColor' : 'none'}
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {icons[name].map(([tag, attr], i) => React.createElement(tag, { ...attr, key: i }))}
    </svg>
  )
}
export function Spark({ size = 28 }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 40 40" fill="currentColor">
      <path d="M20 0C22.6 15 25 17.4 40 20 25 22.6 22.6 25 20 40 17.4 25 15 22.6 0 20 15 17.4 17.4 15 20 0Z" />
    </svg>
  )
}
export function Logo() {
  return (
    <a className="logo" href="/" aria-label={brand + ' 홈'}>
      {brand}
      <Spark size={23} />
    </a>
  )
}
export function Empty({
  icon,
  title,
  desc,
  children,
}: {
  icon: SymbolName
  title: string
  desc?: string
  children?: React.ReactNode
}) {
  return (
    <section className="empty">
      <I name={icon} size={36} />
      <h2>{title}</h2>
      {desc && <p>{desc}</p>}
      {children}
    </section>
  )
}
export function Loading() {
  return (
    <div className="empty" role="status">
      <span className="loader" />
      <p>불러오는 중입니다.</p>
    </div>
  )
}
export function ErrorBox({ message }: { message: string }) {
  return message ? (
    <div className="error" role="alert">
      <I name="OctagonAlert" size={18} />
      {message}
    </div>
  ) : null
}
export function Failed({ message }: { message: string }) {
  return (
    <Empty icon="RefreshCw" title={message}>
      <button className="btn" onClick={() => location.reload()}>
        다시 시도
      </button>
    </Empty>
  )
}
export async function api<T>(
  url: string,
  data?: unknown,
  method = data === undefined ? 'GET' : 'POST'
): Promise<T> {
  try {
    const result = await fetch('/api/' + url, {
      method,
      headers: { 'Content-Type': data instanceof Blob ? 'image/png' : 'application/json' },
      body: data instanceof Blob ? data : JSON.stringify(data),
      signal: AbortSignal.timeout(20000),
    })
    if (result.status === 401 && location.pathname.startsWith('/admin')) location.replace('/login')
    const json = await result.json()
    if (!result.ok) throw new Error(json.error || '처리 중 오류가 발생했습니다.')
    return json
  } catch (e) {
    if (e instanceof TypeError || e instanceof DOMException || e instanceof SyntaxError)
      throw new Error('서버에 연결할 수 없습니다. 연결을 확인하고 다시 시도해 주세요.')
    throw e
  }
}
export const message = (e: unknown) => (e instanceof Error ? e.message : '잠시 후 다시 시도해 주세요.')
export function useData<T>(url: string) {
  const [data, set] = React.useState<T>()
  const [error, fail] = React.useState('')
  const reload = React.useCallback(() => {
    api<T>(url)
      .then((v) => {
        set(v)
        fail('')
      })
      .catch((e) => fail(message(e)))
  }, [url])
  React.useEffect(reload, [reload])
  return { data, error, reload, set }
}
export function mount(content: React.ReactNode) {
  const { createRoot } = ReactDOM as unknown as {
    createRoot: (el: Element) => { render: (node: React.ReactNode) => void }
  }
  createRoot(document.getElementById('app')!).render(content)
}
