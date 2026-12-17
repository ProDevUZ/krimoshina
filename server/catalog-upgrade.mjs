import legacy from './archive/demo-100.json' with { type: 'json' }

// Only replace the exact, untouched demonstration dataset. Product counts alone
// would overwrite price edits, a hidden item, or a merchant's custom gallery.
const previous = JSON.stringify(legacy)
export function canUpgrade(catalog, seed) {
  return seed.products.length === 400 && catalog.products.length === legacy.products.length &&
    JSON.stringify(catalog) === previous
}
