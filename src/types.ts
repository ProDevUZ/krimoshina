export interface Category {
  id: string
  name: string
}
export interface Product {
  id: string
  name: string
  artist: string
  description: string
  price: number
  images: string[]
  options: string[]
  optionCoverIndexes?: Record<string, number>
  categoryId: string
  visible: boolean
  available: boolean
  edition?: string
  releaseDate?: string
  stock?: number
}
export interface Catalog {
  categories: Category[]
  products: Product[]
  settings?: StoreSettings
}
export interface Banner {
  productId: string
  title: string
  tag: string
  enabled: boolean
  image?: string
  mobile?: string
}
export interface StoreSettings {
  banners?: Banner[]
  notice: string
  delivery: string
  bannerIds: string[]
  featuredIds: string[]
}
export interface CartLine {
  productId: string
  option: string
  quantity: number
  price: number
}
export interface Customer {
  name: string
  phone: string
  address: string
  note: string
}
export type OrderStatus = 'new' | 'confirmed' | 'completed' | 'cancelled'
export interface OrderItem extends CartLine {
  name: string
  artist: string
  image: string
}
export interface OrderEvent {
  at: string
  from: OrderStatus
  status: OrderStatus
  fields: ('memo' | 'carrier' | 'tracking')[]
}
export interface Order extends Customer {
  history?: OrderEvent[]
  reserved?: string[]
  memo?: string
  carrier?: string
  tracking?: string
  id: string
  createdAt: string
  status: OrderStatus
  total: number
  items: OrderItem[]
}
