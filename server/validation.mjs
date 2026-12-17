import { releaseFields } from '../src/release.ts'
import { stockField } from '../src/inventory.ts'
import { validCoverIndexes } from '../src/variantCover.ts'
import { check } from './errors.mjs'

function text(value, label, max, optional = false) {
  check(
    typeof value === 'string' && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(value),
    `${label} 항목을 확인해 주세요.`,
  )
  const trimmed = value.trim()
  check(optional || trimmed.length > 0, `${label} 항목을 입력해 주세요.`)
  check(trimmed.length <= max, `${label} 항목은 ${max}자까지 입력할 수 있습니다.`)
  return trimmed
}

function price(value) {
  check(Number.isSafeInteger(value) && value > 0 && value <= 999999999, '상품 가격을 확인해 주세요.')
  return value
}

export function categoryName(value) {
  return text(value, '카테고리 이름', 40)
}

export function productInput(body, id) {
  const { price: amount, images, options, visible, available } = body
  check(typeof visible === 'boolean' && typeof available === 'boolean', '판매 설정을 확인해 주세요.')
  check(Array.isArray(images) && images.length > 0 && images.length <= 6, '이미지는 1~6장 등록해 주세요.')
  check(
    images.every(
      (src) =>
        typeof src === 'string' &&
        src.length <= 256 &&
        /^\/(media|uploads)\/(?:[\w-]+\/)*[\w.-]+\.(?:png|jpe?g|webp|avif)$/i.test(src),
    ),
    '스토어에 등록된 이미지만 사용할 수 있습니다.',
  )
  check(Array.isArray(options) && options.length <= 50, '옵션은 50개까지 등록할 수 있습니다.')
  const names = options.map((item) => text(item, '옵션', 100))
  check(new Set(names).size === names.length, '중복된 옵션을 삭제해 주세요.')
  const covers = body.optionCoverIndexes
  check(covers === undefined || validCoverIndexes(covers, names, images.length), '옵션별 표지 이미지를 확인해 주세요.')
  return {
    id,
    name: text(body.name, '상품명', 150),
    artist: text(body.artist, '아티스트', 80),
    description: text(body.description ?? '', '상품 설명', 4000, true),
    price: price(amount),
    images,
    options: names,
    ...(covers !== undefined && { optionCoverIndexes: covers }),
    categoryId: text(body.categoryId, '카테고리', 128),
    visible,
    available,
    ...stockField(body.stock),
    ...releaseFields(body),
  }
}

export function orderInput(body) {
  check(
    typeof body.requestId === 'string' && /^[a-zA-Z0-9_.:-]{8,128}$/.test(body.requestId),
    '주문 요청 번호를 확인해 주세요.',
  )
  const customer = {
    name: text(body.name, '받는 분', 60),
    phone: text(body.phone, '연락처', 24),
    address: text(body.address, '배송 주소', 300),
    note: text(body.note ?? '', '요청 사항', 500, true),
  }
  check(customer.address.length >= 5, '상세 주소를 5자 이상 입력해 주세요.')
  const digits = customer.phone.replace(/\D/g, '')
  check(
    /^\+?[\d ()-]+$/.test(customer.phone) && digits.length >= 8 && digits.length <= 15,
    '올바른 연락처를 입력해 주세요.',
  )
  check(
    Array.isArray(body.items) && body.items.length >= 1 && body.items.length <= 100,
    '한 번에 1~100개 상품을 주문할 수 있습니다.',
  )
  const lines = new Map()
  for (const item of body.items) {
    const productId = text(item?.productId, '상품 번호', 128)
    const option = text(item.option, '옵션', 100, true)
    const key = JSON.stringify([productId, option])
    const previous = lines.get(key)
    const amount = price(item.price)
    check(!previous || previous.price === amount, '상품 가격이 변경되었습니다.', 409)
    const { quantity } = item
    check(
      Number.isInteger(quantity) && quantity >= 1 && quantity + (previous?.quantity ?? 0) <= 99,
      '수량은 상품 옵션별로 1~99개까지 가능합니다.',
    )
    lines.set(key, { productId, option, quantity: quantity + (previous?.quantity ?? 0), price: amount })
  }
  return { ...customer, items: [...lines.values()] }
}

// Accept browser image uploads only. Never infer a media type from a filename.
export function imageExtension(data, type) {
  const validPNG =
    data.length >= 45 &&
    data.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) &&
    data.toString('latin1', 12, 16) === 'IHDR' &&
    data.subarray(-8, -4).toString('latin1') === 'IEND'
  const validJPEG =
    data.length > 24 && data.readUIntBE(0, 3) === 0xffd8ff && data.readUInt16BE(data.length - 2) === 0xffd9
  const validWebP =
    data.length >= 30 &&
    data.toString('latin1', 0, 4) === 'RIFF' &&
    data.toString('latin1', 8, 15) === 'WEBPVP8' &&
    data.readUInt32LE(4) + 8 === data.length
  if (type === 'image/png' && validPNG) return 'png'
  if (type === 'image/jpeg' && validJPEG) return 'jpg'
  if (type === 'image/webp' && validWebP) return 'webp'
  check(false, '올바른 JPG, PNG, WebP 파일을 선택해 주세요.', 415)
}
