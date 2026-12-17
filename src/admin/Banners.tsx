import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, Check, Eye, EyeOff, ImagePlus, Monitor, Plus, Smartphone, Trash2, X } from 'lucide-react'
import { bannerList, bannerView } from '../display'
import { selling } from '../inventory'
import type { Banner, Catalog } from '../types'
import { type Controls, Empty, Heading, request, SelectField, Spinner } from './ui'

export function BannerPreview({ view, mobile = false }: {
  view: ReturnType<typeof bannerView>; mobile?: boolean
}) {
  return <div className={'campaign ' + (mobile ? 'vertical' : '')} data-art={view.art}>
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
    return !b.enabled ? '숨김' : !p?.visible ? '상품 비공개' : !selling(p) ? '품절' : '게시 중'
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
      if (file.size > 5 * 1024 * 1024) throw new Error('5MB 이하의 이미지를 선택해 주세요.')
      const { url } = await request<{ url: string }>('images', 'POST', file)
      edit({ [field]: url })
      preview(field === 'mobile')
    })
  }
  return <div className="adm-settings">
    <Heading title="배너 관리">
      <div className="adm-tools">
        {changed(list) && <button className="adm-link" disabled={busy} onClick={() => update(initial, 0)}>되돌리기</button>}
        <button className="adm-btn" disabled={busy || !changed(list) || list.some((b) => !b.title.trim())}
          onClick={() => save(list)}>{busy ? <Spinner /> : <Check size={17} />}저장</button>
      </div>
    </Heading>
    <fieldset disabled={busy} className="campaign-grid">
      <section className="campaign-lineup">
        <h2>메인 배너 <span>{list.length} / 12</span></h2>
        <p className="adm-sub">위에서부터 순서대로 표시됩니다. 비공개·품절 상품은 자동으로 숨겨집니다.</p>
        <div className="campaign-add">
          <SelectField value={add} onChange={choose} label="배너에 연결할 상품" disabled={list.length >= 12}>
            <option value="">상품 선택</option>
            {available.map((p) => <option key={p.id} value={p.id}>{p.artist} — {p.name}</option>)}
          </SelectField>
          <button className="adm-btn" disabled={!add || list.length >= 12} onClick={() => {
            const p = products.get(add)!
            update([...list, { productId: p.id, title: p.name.slice(0, 45), tag: '', enabled: true }], list.length)
            choose('')
          }}><Plus size={16} />추가</button>
        </div>
        <div ref={lineup} className="campaign-list">
          {list.map((b, i) => {
            const p = products.get(b.productId)!
            return <button key={b.productId} aria-pressed={i === index} onClick={() => select(i)}>
              <span>{String(i + 1).padStart(2, '0')}</span>
              <img alt="" src={bannerView(b, p).image} />
              <span><b>{b.title || '제목 없음'}</b><small>{stateOf(b)} · {p.artist}</small></span>
              {b.enabled ? <Eye size={17} /> : <EyeOff size={17} />}
            </button>
          })}
        </div>
      </section>
      {current && product ? <section className="campaign-editor">
        <div className="adm-section-title">
          <h2>미리보기</h2>
          <div className="studio-switch">
            <button aria-pressed={!mobile} onClick={() => preview(false)}><Monitor size={16} />PC</button>
            <button aria-pressed={mobile} onClick={() => preview(true)}><Smartphone size={16} />모바일</button>
          </div>
        </div>
        <BannerPreview view={bannerView(current, product)} mobile={mobile} />
        <div className="campaign-actions">
          <button onClick={() => move(index - 1)} disabled={!index} aria-label="위로 이동"><ArrowUp size={18} /></button>
          <button onClick={() => move(index + 1)} disabled={index === list.length - 1} aria-label="아래로 이동"><ArrowDown size={18} /></button>
          <button onClick={() => edit({ enabled: !current.enabled })}>
            {current.enabled ? <EyeOff size={17} /> : <Eye size={17} />}{current.enabled ? '숨기기' : '게시하기'}
          </button>
          <button className="adm-danger" onClick={() => {
            if (window.confirm('배너를 삭제할까요? 연결된 상품은 유지됩니다.'))
              update(list.filter((b) => b !== current), Math.max(0, index - 1))
          }}><Trash2 size={16} />삭제</button>
        </div>
        <div className="adm-fields">
          <label>연결 상품
            <SelectField label="연결 상품 변경" value={product.id} onChange={(id) => {
              const p = products.get(id)!
              edit({ productId: id, title: p.name.slice(0, 45), tag: '' })
              choose('')
            }}>
              {[product, ...available].map((p) => <option key={p.id} value={p.id}>{p.artist} — {p.name}</option>)}
            </SelectField>
          </label>
          <label>배너 제목<input required maxLength={45} value={current.title} onChange={(e) => edit({ title: e.target.value })} /></label>
          <label>보조 문구<input maxLength={35} placeholder="예시 · 4th Mini Album" value={current.tag} onChange={(e) => edit({ tag: e.target.value })} /></label>
        </div>
        <div className="campaign-images">
          {(['image', 'mobile'] as const).map((field) => {
            const label = field === 'image' ? 'PC' : '모바일'
            return <div key={field}>
              <label>
                <ImagePlus size={18} /> {label} 이미지 {current[field] ? '교체' : '추가'}
                <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => {
                  const file = e.target.files?.[0]
                  if (file) upload(field, file)
                  e.target.value = ''
                }} />
              </label>
              {current[field] && <button aria-label={label + ' 기본 이미지로 복원'} onClick={() => edit({ [field]: undefined })}><X size={16} /></button>}
            </div>
          })}
        </div>
        <p className="adm-sub">JPG, PNG, WebP · 각 5MB 이하. 이미지가 없으면 기본 배너 또는 상품 표지를 사용합니다.</p>
      </section> : <Empty>상품을 선택해 메인 배너를 추가하세요.</Empty>}
    </fieldset>
  </div>
}
