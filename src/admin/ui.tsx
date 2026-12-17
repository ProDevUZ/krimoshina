import { type CSSProperties, type ReactNode } from 'react'
import { ChevronDown, LoaderCircle, Search, X } from 'lucide-react'
import { adminError } from './english'

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export async function request<T>(
  path: string,
  method = 'GET',
  data?: unknown,
  signal?: AbortSignal,
): Promise<T> {
  const response = await fetch('/api/admin/' + path, {
    method,
    signal,
    credentials: 'same-origin',
    cache: 'no-store',
    headers:
      data === undefined
        ? undefined
        : {
            'Content-Type': data instanceof File ? data.type : 'application/json',
          },
    body: data instanceof File ? data : JSON.stringify(data),
  })
  const payload = await response.json().catch(() => null)
  if (!response.ok) {
    throw new ApiError(response.status, adminError(response.status, payload?.error))
  }
  if (payload === null && response.status !== 204) {
    throw new Error('The server returned an invalid response.')
  }
  return payload as T
}

export function message(error: unknown) {
  return error instanceof Error && !(error instanceof TypeError)
    ? error.message
    : 'Could not reach the server. Check your connection.'
}

export function money(price: number) {
  return '₩' + price.toLocaleString('en-US')
}

export function MetricValue({ value }: { value: string | number }) {
  const length = String(value).length
  return (
    <strong className={length > 13 ? 'adm-wide-value' : undefined}
      style={{ '--metric-chars': length } as CSSProperties}>
      {value}
    </strong>
  )
}

export function normalized(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f\s-]/g, '')
}

export type Controls = {
  busy: boolean
  dirty: (value: boolean) => void
  run: (operation: () => Promise<void>, success?: string) => void
}

export function Spinner() {
  return <LoaderCircle aria-hidden="true" className="adm-spin" size={18} />
}

export function Heading({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="adm-heading">
      <h1>{title}</h1>
      {children}
    </div>
  )
}

export function SearchField({
  value,
  onChange,
  placeholder,
}: {
  value: string
  onChange: (value: string) => void
  placeholder: string
}) {
  return (
    <label className="adm-search">
      <Search size={18} aria-hidden="true" />
      <input
        type="search"
        aria-label={placeholder}
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      />
      {value && (
        <button type="button" onClick={() => onChange('')} aria-label="Clear search">
          <X size={17} />
        </button>
      )}
    </label>
  )
}

export function SelectField({
  label,
  value,
  onChange,
  children,
  disabled = false,
}: {
  label: string
  value: string
  onChange: (value: string) => void
  children: ReactNode
  disabled?: boolean
}) {
  return (
    <span className="adm-select">
      <select
        aria-label={label}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      >
        {children}
      </select>
      <ChevronDown size={16} aria-hidden="true" />
    </span>
  )
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="adm-empty">{children}</div>
}

export function Pagination({ page, total, onPage }: {
  page: number
  total: number
  onPage: (page: number) => void
}) {
  if (total < 2) return null
  const start = Math.max(1, Math.min(page - 2, total - 4))
  const go = (n: number) => {
    onPage(n)
    window.scrollTo(0, 0)
  }
  return (
    <nav aria-label="Pagination" className="adm-pages">
      <button disabled={page === 1} onClick={() => go(page - 1)}>Prev</button>
      {Array.from({ length: Math.min(total, 5) }, (_, i) => start + i).map((n) => (
        <button key={n} aria-current={page === n ? 'page' : undefined} onClick={() => go(n)}>{n}</button>
      ))}
      <button disabled={page === total} onClick={() => go(page + 1)}>Next</button>
    </nav>
  )
}
