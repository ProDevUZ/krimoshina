import { useState } from 'react'
import { Check, Plus, Trash2 } from 'lucide-react'
import type { Category, Product } from '../types'
import { type Controls, request, SelectField, Spinner } from './ui'

export function Categories({
  list,
  products,
  remove,
  onUpdate,
  browse,
  controls,
}: {
  list: Category[]
  products: Product[]
  remove: (category: Category) => void
  browse: (id: string) => void
  onUpdate: (categories: Category[]) => void
  controls: Controls
}) {
  const { busy, run, dirty } = controls
  const counts = new Map(list.map((c) => [c.id, products.filter((p) => p.categoryId === c.id).length]))
  const [name, setName] = useState('')
  const [rows, setRows] = useState(list)
  function edit(next: Category[]) {
    setRows(next)
    dirty(name !== '' || changed(next))
  }
  function changed(next: Category[]) {
    return next.some((item, index) => item.id !== list[index]?.id || item.name !== list[index]?.name)
  }
  function move(from: number, to: number) {
    const next = [...rows]
    const [item] = next.splice(from, 1)
    next.splice(to, 0, item)
    edit(next)
  }
  return (
    <div className="adm-columns adm-categories">
      <form
        className="adm-panel"
        onSubmit={(event) => {
          event.preventDefault()
          if (!name.trim() || changed(rows)) return
          run(async () => {
            const created = await request<Category>('categories', 'POST', { name: name.trim() })
            const next = [created, ...list]
            onUpdate(next)
            setRows(next)
            setName('')
            dirty(false)
          }, 'Category added.')
        }}
      >
        <h2>Add category</h2>
        <div className="adm-actions">
          <input
            type="text"
            aria-label="New category name"
            placeholder="New category name"
            value={name}
            maxLength={40}
            disabled={busy}
            required
            onChange={(event) => {
              setName(event.target.value)
              dirty(!!event.target.value || changed(rows))
            }}
          />
          <button className="adm-btn" disabled={busy || !name.trim() || changed(rows)}>
            <Plus size={17} />
            Add
          </button>
        </div>
        {changed(rows) && <p className="adm-sub">Save your changes to the list first.</p>}
      </form>
      <form
        className="adm-panel"
        onSubmit={(event) => {
          event.preventDefault()
          if (!changed(rows)) return
          run(async () => {
            const categories = rows.map((item) => ({ ...item, name: item.name.trim() }))
            if (categories.some((item) => !item.name)) throw new Error('Enter a category name.')
            const result = await request<{ categories: Category[] }>('categories', 'PUT', { categories })
            onUpdate(result.categories)
            setRows(result.categories)
            dirty(!!name)
          }, 'Category names and order saved.')
        }}
      >
        <h2>Display order and names</h2>
        {rows.map((item, index) => (
          <div key={item.id} className="adm-actions">
            <SelectField
              label={'Position of ' + item.name}
              value={String(index)}
              disabled={busy}
              onChange={(next) => move(index, Number(next))}
            >
              {rows.map((row, position) => (
                <option value={position} key={row.id}>
                  {position + 1}
                </option>
              ))}
            </SelectField>
            <input
              type="text"
              aria-label={'Category name ' + (index + 1)}
              value={item.name}
              maxLength={40}
              required
              disabled={busy}
              onChange={(event) =>
                edit(rows.map((row) => (row === item ? { ...item, name: event.target.value } : row)))
              }
            />
            {counts.get(item.id) || rows.length === 1
              ? <button type="button" className="adm-count adm-more" disabled={busy} aria-label={'View products in ' + item.name}
                onClick={() => browse(item.id)}>{counts.get(item.id)}</button>
              : <button className="adm-danger" type="button" aria-label={'Delete ' + item.name}
                  disabled={busy || changed(rows) || !!name} onClick={() => remove(item)}><Trash2 size={16} /></button>}
          </div>
        ))}
        <button className="adm-btn adm-large" disabled={!changed(rows) || busy}>
          {busy ? <Spinner /> : <Check size={17} />}Save changes
        </button>
      </form>
    </div>
  )
}
