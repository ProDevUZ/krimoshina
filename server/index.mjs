import { publicImage } from '../src/display.ts'
import { randomBytes } from 'node:crypto'
import { createServer } from 'node:http'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { adminSessions } from './auth.mjs'
import {
  bytes,
  check,
  contentType,
  HttpError,
  json,
  jsonBody,
  localRequest,
  requestPath,
  serveStatic,
} from './http.mjs'
import { openStore } from './store.mjs'

const root = fileURLToPath(new URL('../', import.meta.url))

async function api(req, res, path, store, auth) {
  const { method } = req
  if (path === '/api/catalog' && method === 'GET') return json(res, store.catalog())
  if (path === '/api/orders' && method === 'POST')
    return json(res, store.createOrder(await jsonBody(req)), 201)
  if (path === '/api/admin/login' && method === 'POST') {
    auth.login(req, res, await jsonBody(req))
    return json(res, { ok: true })
  }
  if (path === '/api/admin/logout' && method === 'POST') {
    auth.logout(req, res)
    return json(res, { ok: true })
  }
  check(path.startsWith('/api/admin/'), '요청한 기능을 찾을 수 없습니다.', 404)
  auth.require(req)
  const route = path.slice('/api/admin/'.length)
  if (route === 'catalog' && method === 'GET') return json(res, store.catalog(true))
  if (route === 'catalog' && method === 'PATCH') return json(res, store.editCatalog(await jsonBody(req)))
  if (route === 'orders' && method === 'GET') return json(res, store.listOrders())
  if (/^orders\/[^/]+$/.test(route) && method === 'PATCH') {
    return json(res, store.updateOrder(route.split('/')[1], await jsonBody(req)))
  }
  if (route === 'categories' && method === 'POST')
    return json(res, store.addCategory(await jsonBody(req)), 201)
  if (route === 'categories' && method === 'PUT')
    return json(res, store.changeCategories(await jsonBody(req)))
  if (route === 'products' && method === 'POST') return json(res, store.saveProduct(await jsonBody(req)), 201)
  if (/^products\/[^/]+$/.test(route) && method === 'PUT') {
    return json(res, store.saveProduct(await jsonBody(req), route.split('/')[1]))
  }
  if (route === 'images' && method === 'POST') {
    const data = await bytes(req, 5 * 1024 * 1024)
    return json(res, store.saveImage(data, contentType(req)), 201)
  }
  throw new HttpError(404, '요청한 기능을 찾을 수 없습니다.')
}

export function createStoreServer({
  directory = process.env.ONBEAT_DATA_DIR || resolve(root, 'data'),
  seed = resolve(root, 'server/seed.json'),
  dist = resolve(root, 'dist'),
  username = process.env.ADMIN_USER || 'admin',
  password = process.env.ADMIN_PASSWORD,
} = {}) {
  if (!password) {
    password = randomBytes(16).toString('base64url')
    console.log('Local admin login (valid until restart):', username, '/', password)
  }
  const auth = adminSessions(username, password)
  const store = openStore(directory, seed)
  const server = createServer({ requestTimeout: 30_000 }, async (req, res) => {
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'same-origin')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' data: blob:; object-src 'none'; base-uri 'none'; form-action 'self'",
    )
    try {
      localRequest(req)
      const path = requestPath(req)
      if (path === '/api' || path.startsWith('/api/')) {
        await api(req, res, path, store, auth)
      } else if (path.startsWith('/uploads/')) {
        check(['GET', 'HEAD'].includes(req.method), '허용되지 않은 요청입니다.', 405)
        const file = store.image(path)
        if (!publicImage(store.catalog(true), path)) auth.require(req)
        res.writeHead(200, {
          'Content-Type': file.content_type,
          'Content-Length': file.data.length,
          'Cache-Control': 'no-store',
        })
        res.end(req.method === 'HEAD' ? undefined : file.data)
      } else {
        await serveStatic(req, res, dist, path)
      }
    } catch (error) {
      req.resume()
      if (res.headersSent) return res.destroy()
      if (error instanceof HttpError) return json(res, { error: error.message }, error.status)
      console.error('Request failed:', error.code || error.name)
      json(res, { error: '요청을 처리할 수 없습니다. 잠시 후 다시 시도해 주세요.' }, 500)
    }
  })
  server.once('close', () => store.close())
  return server
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const server = createStoreServer()
  server.listen(Number(process.env.PORT ?? 4173), '127.0.0.1', () => {
    console.log('ONBEAT http://127.0.0.1:' + server.address().port + '/')
  })
  process.once('SIGINT', () => server.close())
  process.once('SIGTERM', () => server.close())
}
