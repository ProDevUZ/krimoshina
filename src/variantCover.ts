import type { Product } from './types'

export function variantCover(product: Product, option: string): string | undefined {
  const covers = product.optionCoverIndexes
  if (!covers || !Object.hasOwn(covers, option)) return undefined
  return product.images[covers[option]]
}

export function validCoverIndexes(
  covers: unknown,
  options: string[],
  imageCount: number,
): covers is Record<string, number> {
  if (!covers || typeof covers !== 'object' || Array.isArray(covers)) return false
  return Object.entries(covers).every(
    ([option, index]) => options.includes(option) && Number.isInteger(index) && index >= 0 && index < imageCount,
  )
}

// Older clients have no cover field. Keep known associations by image identity,
// even when an editor has changed the gallery order or removed an option.
export function inheritCovers(product: Product, previous?: Product): Product {
  if (product.optionCoverIndexes !== undefined || !previous?.optionCoverIndexes) return product
  const entries: [string, number][] = []
  for (const option of product.options) {
    const cover = variantCover(previous, option)
    const index = cover === undefined ? -1 : product.images.indexOf(cover)
    if (index >= 0) entries.push([option, index])
  }
  return entries.length ? { ...product, optionCoverIndexes: Object.fromEntries(entries) } : product
}

// The new edition photographs were appended to the bundled galleries. Upgrade
// intact earlier galleries without adding pictures to a merchant's custom set.
export function upgradeSeedCovers(product: Product, seed?: Product): Product {
  if (product.optionCoverIndexes !== undefined || !seed?.optionCoverIndexes) return product
  const oldGallery =
    product.images.length === seed.images.length - 1 &&
    product.images.every((src, i) => src === seed.images[i])
  const last = seed.images.length - 1
  const needsNewCover = product.options.some((option) => seed.optionCoverIndexes?.[option] === last)
  const updated = oldGallery && needsNewCover ? { ...product, images: [...seed.images] } : product
  return inheritCovers(updated, seed)
}
