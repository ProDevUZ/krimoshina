import { createLucideIcon } from 'lucide-react'

// Repeat the four-point star in the ONBEAT wordmark at icon scale.
export const ShoppingBag = createLucideIcon('OnbeatBag', [
  ['path', { d: 'M8 8V6a4 4 0 0 1 8 0v2', key: 'handle' }],
  ['path', { d: 'M6.5 7h11a2.5 2.5 0 0 1 2.5 2.3l.9 9.4A3 3 0 0 1 18 22H6a3 3 0 0 1-2.9-3.3L4 9.3A2.5 2.5 0 0 1 6.5 7Z', key: 'bag' }],
  ['path', { d: 'M12 10q.6 3.9 4.5 4.5Q12.6 15.1 12 19q-.6-3.9-4.5-4.5Q11.4 13.9 12 10Z', fill: 'currentColor', stroke: 'none', key: 'star' }],
])

export const Categories = createLucideIcon('OnbeatCategories', [
  ['rect', { x: '2.5', y: '2.5', width: '7.5', height: '7.5', rx: '2.5', key: 'top' }],
  ['rect', { x: '2.5', y: '14', width: '7.5', height: '7.5', rx: '2.5', key: 'left' }],
  ['rect', { x: '14', y: '14', width: '7.5', height: '7.5', rx: '2.5', key: 'right' }],
  ['path', { d: 'M18 1Q19 5 23 6Q19 7 18 11Q17 7 13 6Q17 5 18 1Z', fill: 'currentColor', stroke: 'none', key: 'star' }],
])
