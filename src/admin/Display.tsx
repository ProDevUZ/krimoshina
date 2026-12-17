import { useState } from 'react'
import { ArrowDown, ArrowUp, Check, Eye, EyeOff, X } from 'lucide-react'
import type { Catalog, StoreSettings } from '../types'
import { activeBanners, defaults, releases } from '../display'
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
  const active = activeBanners({ ...catalog, settings: draft })
  const products = new Map(catalog.products.map((p) => [p.id, p]))
  const { featuredIds, bannerIds } = draft
  function row(id: string, field: 'featuredIds' | 'bannerIds') {
    const ids = draft[field]
    const index = ids.indexOf(id)
    const product = products.get(id)
    const banner = field === 'bannerIds'
    const name = banner ? releases.find((r) => r.id === id)?.name : product?.name
    const enabled = index >= 0
    const live = banner ? active.some((r) => r.id === id) : product?.visible
    function move(to: number) {
      const next = [...ids]
      next.splice(index, 1)
      next.splice(to, 0, id)
      update({ [field]: next })
    }
    const action = !banner ? '제거' : enabled ? '숨기기' : '보이기'
    return <div className="adm-placement" key={id}>
      {product ? <img src={product.images[0]} alt="" /> : <div />}
      <span><b>{name}</b><small>{!enabled ? '숨김' : !live ? '노출 불가' : product?.artist}</small></span>
      {enabled && <>
        <button type="button" disabled={busy || !index} aria-label={name + ' 위로'} onClick={() => move(index - 1)}><ArrowUp size={16} /></button>
        <button type="button" disabled={busy || index === ids.length - 1} aria-label={name + ' 아래로'} onClick={() => move(index + 1)}><ArrowDown size={16} /></button>
      </>}
      <button type="button" disabled={busy} aria-label={name + ' ' + action} title={action}
        onClick={() => update({ [field]: enabled ? ids.filter((item) => item !== id) : [...ids, id] })}>
        {!banner ? <X size={16} /> : enabled ? <Eye size={17} /> : <EyeOff size={17} />}
      </button>
    </div>
  }
  return (
    <form className="adm-settings" onSubmit={(e) => {
      e.preventDefault()
      const clean = { ...draft, notice: draft.notice.trim(), delivery: draft.delivery.trim() }
      if (changed(clean) && clean.delivery) save(clean)
      else update(clean)
    }}>
      <Heading title="스토어 설정">
        <div className="adm-tools">
          {changed(draft) && <button className="adm-link" type="button" disabled={busy}
            onClick={() => update(initial)}>되돌리기</button>}
          <button className="adm-btn" disabled={busy || !changed(draft) || !draft.delivery.trim()}>
            {busy ? <Spinner /> : <Check size={17} />}저장
          </button>
        </div>
      </Heading>
      <div className="adm-columns adm-display">
        <div className="adm-stack">
          <section className="adm-panel adm-fields">
            <h2>스토어 안내</h2>
            <label>상단 공지
              <input placeholder="비워 두면 표시되지 않습니다" value={draft.notice} disabled={busy}
                maxLength={120} onChange={(e) => update({ notice: e.target.value })} />
            </label>
            <label>배송 안내
              <textarea required value={draft.delivery} disabled={busy}
                maxLength={240} onChange={(e) => update({ delivery: e.target.value })} />
            </label>
          </section>
          <section className="adm-panel">
            <h2>메인 배너</h2>
            <p className="adm-sub">전용 배너가 있는 판매 중인 상품만 노출됩니다. 현재 {active.length}개 노출 예정</p>
            {[...bannerIds, ...defaults.bannerIds.filter((id) => !bannerIds.includes(id))].map((id) => row(id, 'bannerIds'))}
          </section>
        </div>
        <section className="adm-panel">
          <h2>New Drops</h2>
          <p className="adm-sub">상단에 고정할 상품을 최대 10개까지 선택하세요. 나머지는 최신 등록순으로 채워집니다.</p>
          <SelectField label="진열할 상품 추가" value="" disabled={busy || featuredIds.length >= 10}
            onChange={(id) => update({ featuredIds: [...featuredIds, id] })}>
            <option value="" disabled>+ 상품 추가 ({featuredIds.length}/10)</option>
            {catalog.products.filter((p) => p.visible && !featuredIds.includes(p.id)).map((p) =>
              <option key={p.id} value={p.id}>{p.artist} · {p.name}</option>)}
          </SelectField>
          {featuredIds.map((id) => row(id, 'featuredIds'))}
        </section>
      </div>
    </form>
  )
}
