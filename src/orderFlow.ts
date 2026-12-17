import type { OrderStatus } from './types'

// Self transitions are metadata edits. Completed orders can be corrected
// without counting an order twice or reserving the items a second time.
export const transitions: Record<OrderStatus, OrderStatus[]> = {
  new: ['new', 'confirmed', 'cancelled'],
  confirmed: ['confirmed', 'completed', 'cancelled'],
  completed: ['completed', 'confirmed', 'cancelled'],
  cancelled: ['cancelled', 'new', 'confirmed'],
}
