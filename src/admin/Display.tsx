import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, X } from 'lucide-react'
import type { Catalog, StoreSettings } from '../types'
import { defaults, shelf } from '../display'
import { type Controls, Heading, SelectField, Spinner } from './ui'

export function Display({ catalog, controls, save }: {
  catalog: Catalog
  controls: Controls
  save: (settings: StoreSettings) => void
}) {
  const initial = catalog.settings ?? defaults
  const { busy, dirty } = controls
  const [draft, setDraft] = useState(initial)
  const changed = (next: StoreSettings) => JSON.stringify(next) !== JSON.stringify(initial)
  function update(patch: Partial<StoreSettings>) {
    const next = { ...draft, ...patch }
    setDraft(next)
    dirty(changed(next))
  }
  const products = new Map(catalog.products.map((p) => [p.id, p]))
  const { featuredIds } = draft
  function row(id: string) {
    const index = featuredIds.indexOf(id)
    const product = products.get(id)!
    function move(to: number) {
      const next = [...featuredIds]
      next.splice(index, 1)
      next.splice(to, 0, id)
      update({ featuredIds: next })
    }
    return <div className="adm-placement" key={id}>
      <img src={product.images[0]} alt="" />
      <span><b>{product.name}</b><small>{product.visible ? product.artist : 'Hidden'}</small></span>
      <button type="button" disabled={busy || !index} aria-label={'Move ' + product.name + ' up'} onClick={() => move(index - 1)}><ArrowUp size={16} /></button>
      <button type="button" disabled={busy || index === featuredIds.length - 1} aria-label={'Move ' + product.name + ' down'} onClick={() => move(index + 1)}><ArrowDown size={16} /></button>
      <button type="button" disabled={busy} aria-label={'Remove ' + product.name}
        onClick={() => update({ featuredIds: featuredIds.filter((item) => item !== id) })}><X size={16} /></button>
    </div>
  }
  return (
    <form className="adm-settings" onSubmit={(e) => {
      e.preventDefault()
      const clean = { ...draft, notice: draft.notice.trim(), delivery: draft.delivery.trim() }
      if (changed(clean) && clean.delivery) save(clean)
      else update(clean)
    }}>
      <Heading title="Store settings">
        <div className="adm-tools">
          {changed(draft) && <button className="adm-link" type="button" disabled={busy}
            onClick={() => update(initial)}>Revert</button>}
          <button className="adm-btn" disabled={busy || !changed(draft) || !draft.delivery.trim()}>
            {busy ? <Spinner /> : <Check size={17} />}Save
          </button>
        </div>
      </Heading>
      <div className="adm-columns adm-display">
        <div className="adm-stack">
          <section className="adm-panel adm-fields">
            <h2>Store information</h2>
            <label>Announcement
              <input placeholder="Leave blank to hide" value={draft.notice} disabled={busy}
                maxLength={120} onChange={(e) => update({ notice: e.target.value })} />
            </label>
            <label>Shipping information
              <textarea required value={draft.delivery} disabled={busy}
                maxLength={240} onChange={(e) => update({ delivery: e.target.value })} />
            </label>
          </section>
          <section className="adm-panel">
            <h2>Store preview</h2>
            {draft.notice && <p className="studio-notice">{draft.notice}</p>}
            <div className="studio-shelf">{shelf(catalog.products, featuredIds).slice(0, 5).map((p) =>
              <img key={p.id} alt={p.name} src={p.images[0]} />)}</div>
            <p className="adm-sub">{draft.delivery}</p>
          </section>
        </div>
        <section className="adm-panel">
          <h2>New Drops</h2>
          <p className="adm-sub">Pin up to 10 products. The newest products fill the remaining slots.</p>
          <SelectField label="Add a featured product" value="" disabled={busy || featuredIds.length >= 10}
            onChange={(id) => update({ featuredIds: [...featuredIds, id] })}>
            <option value="" disabled>+ Add product ({featuredIds.length}/10)</option>
            {catalog.products.filter((p) => p.visible && !featuredIds.includes(p.id)).map((p) =>
              <option key={p.id} value={p.id}>{p.artist} · {p.name}</option>)}
          </SelectField>
          {featuredIds.map(row)}
        </section>
      </div>
    </form>
  )
}
