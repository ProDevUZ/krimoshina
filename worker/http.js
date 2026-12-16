import { check } from '../server/errors.mjs'

const encoder = new TextEncoder()
export async function hash(text) {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(text)))
  return Array.from(bytes, (n) => n.toString(16).padStart(2, '0')).join('')
}

export function reply(body, type, status = 200, cache = 'no-store') {
  return new Response(body, {
    status,
    headers: {
      'Content-Type': type,
      'Cache-Control': cache,
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'same-origin',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'Content-Security-Policy':
        "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; font-src 'self' data:; media-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'",
    },
  })
}

export const json = (data, status) => reply(JSON.stringify(data), 'application/json; charset=utf-8', status)
export const mime = (req) => req.headers.get('content-type')?.split(';')[0].trim().toLowerCase()

export async function bytes(req, limit) {
  check(Number(req.headers.get('content-length') || 0) <= limit, '파일이 너무 큽니다.', 413)
  const reader = req.body?.getReader()
  check(reader, '요청 내용을 입력해 주세요.')
  const parts = []
  let total = 0
  for (;;) {
    const { value, done } = await reader.read()
    if (done) break
    total += value.length
    if (total > limit) {
      await reader.cancel()
      check(false, '파일이 너무 큽니다.', 413)
    }
    parts.push(value)
  }
  const result = new Uint8Array(total)
  let offset = 0
  for (const part of parts) {
    result.set(part, offset)
    offset += part.length
  }
  return result
}

export async function read(req) {
  check(mime(req) === 'application/json', 'JSON 형식이 필요합니다.', 415)
  const data = await bytes(req, 128 * 1024)
  let body
  try {
    body = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data))
  } catch {
    check(false, '요청 내용을 읽을 수 없습니다.')
  }
  check(body && typeof body === 'object' && !Array.isArray(body), '잘못된 요청입니다.')
  return body
}

const types = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript; charset=utf-8',
  mjs: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  json: 'application/json',
  txt: 'text/plain; charset=utf-8',
  ico: 'image/x-icon',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  png: 'image/png',
  avif: 'image/avif',
  gif: 'image/gif',
  woff2: 'font/woff2',
  woff: 'font/woff',
  ttf: 'font/ttf',
  otf: 'font/otf',
  mp3: 'audio/mpeg',
  wav: 'audio/wav',
  mp4: 'video/mp4',
  webm: 'video/webm',
  webmanifest: 'application/manifest+json',
  wasm: 'application/wasm',
}

export function resource(assets, path, head) {
  check(Object.hasOwn(assets, path), '파일을 찾을 수 없습니다.', 404)
  const base64 = assets[path]
  const result = new Uint8Array(head ? 0 : (base64.length * 3) / 4)
  let pos = 0
  if (!head) {
    for (let k = 0; k < base64.length; k += 32768) {
      const chunk = atob(base64.slice(k, k + 32768))
      for (let i = 0; i < chunk.length; i++) result[pos++] = chunk.charCodeAt(i)
    }
  }
  const type = types[path.split('.').pop().toLowerCase()] || 'application/octet-stream'
  const cache = path.startsWith('/assets/') ? 'private, max-age=31536000, immutable' : 'no-cache'
  return reply(head ? null : result.subarray(0, pos), type, 200, cache)
}
