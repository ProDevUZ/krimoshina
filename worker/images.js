import { check } from '../server/errors.mjs'
import { authorize } from './auth.js'
import { bytes, json, mime, reply } from './http.js'
import { load, uploadedPath } from './store.js'

const types = { png: 'image/png', jpg: 'image/jpeg', webp: 'image/webp' }
function imageType(data) {
  const view = new DataView(data.buffer, data.byteOffset, data.byteLength)
  const chars = (offset, length) => String.fromCharCode(...data.subarray(offset, offset + length))
  if (
    data.length >= 45 &&
    view.getUint32(0) === 0x89504e47 &&
    view.getUint32(4) === 0x0d0a1a0a &&
    chars(12, 4) === 'IHDR' &&
    chars(data.length - 8, 4) === 'IEND'
  )
    return 'png'
  if (
    data.length >= 30 &&
    chars(0, 4) === 'RIFF' &&
    chars(8, 7) === 'WEBPVP8' &&
    view.getUint32(4, true) + 8 === data.length
  )
    return 'webp'
  if (
    data.length > 24 &&
    view.getUint16(0) === 0xffd8 &&
    data[2] === 255 &&
    view.getUint16(data.length - 2) === 0xffd9
  )
    return 'jpg'
}

export async function upload(req, bucket) {
  const data = await bytes(req, 5 * 1024 * 1024)
  const extension = imageType(data)
  check(extension && types[extension] === mime(req), '올바른 JPG, PNG, WebP 파일을 선택해 주세요.', 415)
  const key = crypto.randomUUID() + '.' + extension
  await bucket.put(key, data, { httpMetadata: { contentType: types[extension] } })
  return json({ url: '/uploads/' + key }, 201)
}

export async function image(req, env, path, seed) {
  const match = uploadedPath.exec(path)
  check(match, '이미지를 찾을 수 없습니다.', 404)
  // Draft images and unpublished products are readable only by authorized administrators.
  const { catalog } = await load(env.DB, seed)
  if (!catalog.products.some((p) => p.visible && p.images.includes(path))) {
    await authorize(req, env, path)
  }
  const object = await env.BUCKET.get(path.slice(9))
  check(object, '이미지를 찾을 수 없습니다.', 404)
  return reply(req.method === 'HEAD' ? null : object.body, types[match[1]])
}
