import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Check, Eye, EyeOff, ImagePlus, Monitor, Plus, Smartphone, Trash2, X } from 'lucide-react'
import { bannerList, bannerView } from '../display'
import { selling } from '../inventory'
import type { Banner, Catalog } from '../types'
import { type Controls, Empty, Heading, request, SelectField, Spinner } from './ui'

export function BannerPreview({ view, mobile = false }: {
  view: ReturnType<typeof bannerView>; mobile?: boolean
}) {
  return <div className={'campaign ' + (mobile ? 'vertical' : '')} data-art={view.art} data-theme={view.theme}>
    <img src={mobile && view.mobile ? view.mobile : view.image} alt="" />
    <div>
      <span>{view.artist}{view.tag && ' · ' + view.tag}</span>
      <strong>{view.name}</strong>
    </div>
  </div>
}

export function Banners({ catalog, controls, save }: {
  catalog: Catalog
  controls: Controls
  save: (banners: Banner[]) => void
}) {
  const initial = bannerList(catalog)
  const [list, setList] = useState(initial)
  const [index, select] = useState(0)
  const [mobile, preview] = useState(false)
  const [add, choose] = useState('')
  const { busy, dirty, run } = controls
  const lineup = useRef<HTMLDivElement>(null)
  const current = list[index]
  useLayoutEffect(() => {
    const el = lineup.current
    const active = el?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')
    if (el && active) {
      const top = active.getBoundingClientRect().top - el.getBoundingClientRect().top
      if (top < 0 || top + active.offsetHeight > el.clientHeight) el.scrollTop += top
    }
  }, [index])
  const products = new Map(catalog.products.map((p) => [p.id, p]))
  const available = catalog.products.filter((p) => !list.some((b) => b.productId === p.id))
  const product = products.get(current?.productId)
  const changed = (rows: Banner[]) => {
    const values = (b: Banner) => [b.productId, b.title, b.tag, b.enabled, b.image, b.mobile]
    return JSON.stringify(rows.map(values)) !== JSON.stringify(initial.map(values))
  }
  useLayoutEffect(() => {
    if (catalog.settings?.banners) setList(catalog.settings.banners)
  }, [catalog.settings?.banners])
  const stateOf = (b: Banner) => {
    const p = products.get(b.productId)
    return !b.enabled ? 'Hidden' : !p?.visible ? 'Product hidden' : !selling(p) ? 'Sold out' : 'Live'
  }
  function update(next: Banner[], focus = index) {
    setList(next)
    select(focus)
    dirty(changed(next))
  }
  function edit(patch: Partial<Banner>) {
    update(list.map((b, i) => i === index ? { ...b, ...patch } : b))
  }
  function move(to: number) {
    const rows = [...list]
    rows.splice(index, 1)
    rows.splice(to, 0, current)
    update(rows, to)
  }
  function upload(field: 'image' | 'mobile', file: File) {
    run(async () => {
      if (file.size > 5 * 1024 * 1024) throw new Error('Choose an image up to 5 MB.')
      const { url } = await request<{ url: string }>('images', 'POST', file)
      edit({ [field]: url })
      preview(field === 'mobile')
    })
  }
  return <div className="adm-settings">
    <Heading title="Banners">
      <div className="adm-tools">
        {changed(list) && <button className="adm-link" disabled={busy} onClick={() => update(initial, 0)}>Revert</button>}
        <button className="adm-btn" disabled={busy || !changed(list) || list.some((b) => !b.title.trim())}
          onClick={() => save(list)}>{busy ? <Spinner /> : <Check size={17} />}Save</button>
      </div>
    </Heading>
    <fieldset disabled={busy} className="campaign-grid">
      <section className="campaign-lineup">
        <h2>Store banners <span>{list.length} / 12</span></h2>
        <p className="adm-sub">Banners appear in this order. Hidden and sold-out products are skipped.</p>
        <div className="campaign-add">
          <SelectField value={add} onChange={choose} label="Product to feature" disabled={list.length >= 12}>
            <option value="">Select a product</option>
            {available.map((p) => <option key={p.id} value={p.id}>{p.artist} · {p.name}</option>)}
          </SelectField>
          <button className="adm-btn" disabled={!add || list.length >= 12} onClick={() => {
            const p = products.get(add)!
            update([...list, { productId: p.id, title: p.name.slice(0, 45), tag: '', enabled: true }], list.length)
            choose('')
          }}><Plus size={16} />Add</button>
        </div>
        <div ref={lineup} className="campaign-list">
          {list.map((b, i) => {
            const p = products.get(b.productId)!
            const view = bannerView(b, p)
            return <button key={b.productId} aria-pressed={i === index} onClick={() => select(i)}>
              <span>{String(i + 1).padStart(2, '0')}</span>
              <img alt="" src={view.mobile || view.image} />
              <span><b>{b.title || 'Untitled'}</b><small>{stateOf(b)} · {p.artist}</small></span>
              {b.enabled ? <Eye size={17} /> : <EyeOff size={17} />}
            </button>
          })}
        </div>
      </section>
      {current && product ? <section className="campaign-editor">
        <div className="adm-section-title">
          <h2>Preview</h2>
          <div className="studio-switch">
            <button aria-pressed={!mobile} onClick={() => preview(false)}><Monitor size={16} />Desktop</button>
            <button aria-pressed={mobile} onClick={() => preview(true)}><Smartphone size={16} />Mobile</button>
          </div>
        </div>
        <BannerPreview view={bannerView(current, product)} mobile={mobile} />
        <div className="campaign-actions">
          <button onClick={() => move(index - 1)} disabled={!index} aria-label="Move up"><ArrowUp size={18} /></button>
          <button onClick={() => move(index + 1)} disabled={index === list.length - 1} aria-label="Move down"><ArrowDown size={18} /></button>
          <button onClick={() => edit({ enabled: !current.enabled })}>
            {current.enabled ? <EyeOff size={17} /> : <Eye size={17} />}{current.enabled ? 'Hide' : 'Publish'}
          </button>
          <button className="adm-danger" onClick={() => {
            if (window.confirm('Delete this banner? The linked product will stay in the catalog.'))
              update(list.filter((b) => b !== current), Math.max(0, index - 1))
          }}><Trash2 size={16} />Delete</button>
        </div>
        <div className="adm-fields">
          <label>Linked product
            <SelectField label="Change linked product" value={product.id} onChange={(id) => {
              const p = products.get(id)!
              edit({ productId: id, title: p.name.slice(0, 45), tag: '' })
              choose('')
            }}>
              {[product, ...available].map((p) => <option key={p.id} value={p.id}>{p.artist} · {p.name}</option>)}
            </SelectField>
          </label>
          <label>Banner title<input required maxLength={45} value={current.title} onChange={(e) => edit({ title: e.target.value })} /></label>
          <label>Subtitle<input maxLength={35} placeholder="e.g. 4th Mini Album" value={current.tag} onChange={(e) => edit({ tag: e.target.value })} /></label>
        </div>
        <div className="campaign-images">
          {(['image', 'mobile'] as const).map((field) => {
            const label = field === 'image' ? 'Desktop' : 'Mobile'
            return <div key={field}>
              <label>
                <ImagePlus size={18} /> {current[field] ? 'Replace' : 'Add'} {label.toLowerCase()} image
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) upload(field, file)
                  e.target.value = ''
                }} />
              </label>
              {current[field] && <button aria-label={'Restore default ' + label.toLowerCase() + ' image'} onClick={() => edit({ [field]: undefined })}><X size={16} /></button>}
            </div>
          })}
        </div>
        <p className="adm-sub">JPG, PNG or WebP up to 5 MB each. Leave blank to use the default banner or product cover.</p>
      </section> : <Empty>Select a product to add a banner.</Empty>}
    </fieldset>
  </div>
}
