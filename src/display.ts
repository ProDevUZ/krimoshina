import { selling } from './inventory.ts'
import type { Banner, Catalog, Product, StoreSettings } from './types'
import portraits from '../docs/hero-sources.json' with { type: 'json' }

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

export function bannerList({ products, settings = defaults }: Catalog): Banner[] {
  if (settings.banners) return settings.banners
  const ids = [...settings.bannerIds, ...defaults.bannerIds.filter((id) => !settings.bannerIds.includes(id))]
  return ids.flatMap((id) => {
    const r = releases.find((item) => item.id === id)
    const p = products.find((item) => item.id === id)
    if (!r || !p?.name.toLowerCase().includes(r.name.toLowerCase())) return []
    return [{ productId: id, title: r.name, tag: r.tag, enabled: settings.bannerIds.includes(id) }]
  })
}

export function bannerView(b: Banner, p: Product) {
  // A merchant upload always takes precedence over the built-in photo set.
  const portrait = !b.image && !b.mobile
    ? portraits.find((item) => item.productId === p.id && item.artist === p.artist)
    : undefined
  const r = releases.find((item) => item.id === p.id && item.name === b.title)
  const photo = r && p.images.find((src) => src.endsWith('/' + r.art + '.webp'))
  const art = portrait ? 'artist-hero' : r && photo && !b.image && !b.mobile ? r.art : 'custom'
  const mobile = b.mobile || portrait?.mobile || (!b.image && r ? p.images.find((src) => src.endsWith('/' + r.art + '-mobile.webp')) : undefined)
  return {
    theme: portrait?.slug,
    compact: portrait && (b.title.length > 14 || !p.name.toLowerCase().includes(b.title.toLowerCase())),
    album: art !== 'custom' && p.categoryId === '1',
    pairedCover: !b.image && !b.mobile && art === 'custom' && p.optionCoverIndexes ? p.images[1] : undefined,
    useCover: !b.image && !b.mobile && art === 'custom',
    id: p.id, name: b.title, tag: b.tag, artist: p.artist, cover: p.images[0], art,
    image: b.image || portrait?.image || photo || p.images[0], mobile,
  }
}

export function activeBanners(catalog: Catalog) {
  return bannerList(catalog).flatMap((b) => {
    const p = catalog.products.find((p) => p.id === b.productId)
    return b.enabled && p?.visible && selling(p) ? [bannerView(b, p)] : []
  })
}

export function publicImage(catalog: Catalog, path: string) {
  return catalog.products.some((p) => p.visible && p.images.includes(path)) ||
    activeBanners(catalog).some((b) => b.image === path || b.mobile === path)
}

export function shelf(products: Product[], ids: string[]) {
  const selected = ids.flatMap((id) => products.find((p) => p.id === id) ?? [])
  return [...selected, ...products.filter((p) => !ids.includes(p.id))].filter((p) => p.visible)
}

export function publicCatalog({ products, categories, settings }: Catalog): Catalog {
  const visible = products.filter((p) => p.visible).map((p) => p.stock === 0 ? { ...p, available: false } : p)
  const ids = new Set(visible.map((p) => p.id))
  return {
    products: visible,
    categories,
    ...(settings && { settings: {
      ...settings,
      ...(settings.banners && { banners: settings.banners.filter((b) =>
        b.enabled && visible.some((p) => p.id === b.productId && selling(p))) }),
      featuredIds: settings.featuredIds.filter((id) => ids.has(id)),
      bannerIds: settings.bannerIds.filter((id) => ids.has(id)),
    } }),
  }
}
