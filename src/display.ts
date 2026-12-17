import type { Catalog, Product, StoreSettings } from './types'

export const releases = [
  { id: '9', name: 'Pink Rush', art: 'rush', tag: '4th Mini Album' },
  { id: '2', name: 'VOLT', art: 'volt', tag: '2nd Full Album' },
  { id: '1', name: 'Blue Hour', art: 'sky', tag: '3rd Mini Album' },
  { id: '6', name: 'Love Letter', art: 'love', tag: '1st Single Album' },
]

export const defaults: StoreSettings = {
  delivery: '배송비는 주문 확인 시 별도로 안내해 드립니다.',
  notice: '',
  bannerIds: releases.map((r) => r.id),
  featuredIds: [],
}

export function activeBanners({ products, settings = defaults }: Catalog) {
  return settings.bannerIds.flatMap((id) => {
    const r = releases.find((r) => r.id === id)
    const p = products.find((item) => item.id === id)
    if (!r || !p?.visible || !p.available || !p.name.toLowerCase().includes(r.name.toLowerCase())) return []
    const image = p.images.find((src) => src.endsWith('/' + r.art + '.webp'))
    const mobile = p.images.find((src) => src.endsWith('/' + r.art + '-mobile.webp'))
    return image ? [{ ...r, artist: p.artist, cover: p.images[0], image, mobile }] : []
  })
}

export function shelf(products: Product[], ids: string[]) {
  const selected = ids.flatMap((id) => products.find((p) => p.id === id) ?? [])
  return [...selected, ...products.filter((p) => !ids.includes(p.id))].filter((p) => p.visible)
}

export function publicCatalog({ products, categories, settings }: Catalog): Catalog {
  const visible = products.filter((p) => p.visible)
  const ids = new Set(visible.map((p) => p.id))
  return {
    products: visible,
    categories,
    ...(settings && { settings: {
      ...settings,
      featuredIds: settings.featuredIds.filter((id) => ids.has(id)),
      bannerIds: settings.bannerIds.filter((id) => ids.has(id)),
    } }),
  }
}
