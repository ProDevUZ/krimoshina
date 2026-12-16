import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { extname, resolve, sep } from 'node:path'
import { pipeline } from 'node:stream/promises'

import { check, HttpError } from './errors.mjs'
export { check, HttpError }

export function localRequest(req) {
  const host = req.headers.host?.toLowerCase()
  check(/^(?:127\.0\.0\.1|localhost|\[::1\])(:\d+)?$/.test(host), '허용되지 않은 호스트입니다.', 403)
  // The preview and Vite proxy both preserve Host. Do not trust forwarded headers.
  if (!['GET', 'HEAD'].includes(req.method)) {
    const { origin } = req.headers
    check(!origin || origin === 'http://' + host, '같은 스토어에서만 요청할 수 있습니다.', 403)
    check(
      !req.headers['sec-fetch-site'] || ['none', 'same-origin'].includes(req.headers['sec-fetch-site']),
      '외부 사이트의 요청은 허용되지 않습니다.',
      403,
    )
  }
}

export function contentType(req) {
  return req.headers['content-type']?.split(';')[0].trim().toLowerCase()
}

export async function bytes(req, limit) {
  const message = '파일 또는 요청이 너무 큽니다.'
  check(!(Number(req.headers['content-length']) > limit), message, 413)
  const parts = []
  let size = 0
  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.length
    check(size <= limit, message, 413)
    parts.push(chunk)
  }
  return Buffer.concat(parts, size)
}

export async function jsonBody(req) {
  check(contentType(req) === 'application/json', 'JSON 형식이 필요합니다.', 415)
  const body = await bytes(req, 128 * 1024)
  let data
  try {
    data = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body))
  } catch {
    throw new HttpError(400, '요청 내용을 읽을 수 없습니다.')
  }
  check(data && typeof data === 'object' && !Array.isArray(data), '잘못된 요청입니다.')
  return data
}

export function json(res, data, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
  res.end(JSON.stringify(data))
}

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.webmanifest': 'application/manifest+json',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.avif': 'image/avif',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.gif': 'image/gif',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.otf': 'font/otf',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.webm': 'video/webm',
  '.mp4': 'video/mp4',
  '.wasm': 'application/wasm',
}

export function requestPath(req) {
  try {
    const url = new URL(req.url, 'http://localhost')
    const path = decodeURIComponent(url.pathname)
    if (!path.includes('\0') && !path.includes('\\') && !path.split('/').includes('..')) return path
  } catch {
    /* invalid escape sequence */
  }
  throw new HttpError(400, '잘못된 경로입니다.')
}

export async function serveStatic(req, res, dist, path) {
  check(['GET', 'HEAD'].includes(req.method), '허용되지 않은 요청입니다.', 405)
  // The hosting build may share dist/ with the local client.
  const first = path.split('/').find(Boolean)?.toLowerCase()
  check(first !== 'server' && !first?.startsWith('.'), '페이지를 찾을 수 없습니다.', 404)
  let file = resolve(dist, '.' + path)
  check(file === dist || file.startsWith(dist + sep), '페이지를 찾을 수 없습니다.', 404)
  // Client-side routes are extensionless. A missing asset must not return HTML.
  if (!extname(path)) file = resolve(dist, 'index.html')
  const info = await stat(file, { throwIfNoEntry: false })
  check(info?.isFile(), '페이지를 찾을 수 없습니다.', 404)
  const type = extname(file).toLowerCase()
  res.writeHead(200, {
    'Content-Type': types[type] || 'application/octet-stream',
    'Content-Length': info.size,
    'Cache-Control': path.startsWith('/assets/') ? 'public, max-age=31536000, immutable' : 'no-cache',
  })
  if (req.method === 'HEAD') return res.end()
  await pipeline(createReadStream(file), res)
}
