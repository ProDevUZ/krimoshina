import { HttpError, check } from '../server/errors.mjs'
import { publicCatalog } from '../src/display.ts'
import { orderMetadata } from '../src/management.ts'
import { authorize as authorizeSites } from './auth.js'
import { json, read, resource } from './http.js'
import { image, upload } from './images.js'
import { createOrder, edit, load, unpack } from './store.js'

async function admin(req, env, path, seed, assets, authorize) {
  const session = await authorize(req, env, path)
  if (session) return session
  const db = env.DB
  const route = path.slice('/api/admin/'.length)
  const { method } = req
  if (route === 'catalog' && method === 'GET') return json((await load(db, seed)).catalog)
  if (route === 'catalog' && method === 'PATCH')
    return json(await edit(env, seed, assets, 'catalog', null, await read(req)))
  if (route === 'orders' && method === 'GET') {
    const rows = await db
      .prepare('SELECT ref, created, status, snapshot FROM orders ORDER BY created DESC, rowid DESC')
      .all()
    return json({ orders: rows.results.map(unpack) })
  }
  if (/^orders\/OB-[A-F0-9]{12}$/.test(route) && method === 'PATCH') {
    const body = await read(req)
    const { status } = body
    check(['new', 'confirmed', 'completed', 'cancelled'].includes(status), '주문 처리 상태를 확인해 주세요.')
    const row = await db
      .prepare('UPDATE orders SET status=?,snapshot=json_patch(snapshot,?) WHERE ref=? RETURNING ref,created,status,snapshot')
      .bind(status, JSON.stringify(orderMetadata(body)), route.split('/')[1])
      .first()
    check(row, '주문을 찾을 수 없습니다.', 404)
    return json(unpack(row))
  }
  if (route === 'images' && method === 'POST') return upload(req, env.BUCKET)
  if (route === 'categories' && ['POST', 'PUT'].includes(method)) {
    const add = method === 'POST'
    return json(
      await edit(env, seed, assets, add ? 'add' : 'replace', null, await read(req)),
      add ? 201 : 200,
    )
  }
  if ((route === 'products' && method === 'POST') || (/^products\/[^/]+$/.test(route) && method === 'PUT')) {
    return json(
      await edit(env, seed, assets, 'products', route.split('/')[1], await read(req)),
      method === 'POST' ? 201 : 200,
    )
  }
  throw new HttpError(404, '요청한 기능을 찾을 수 없습니다.')
}

export function createWorker(assets, seed, standalone) {
  // The public Workers endpoint has no trusted upstream identity provider.
  const authorize = standalone ? standalone.authorize : authorizeSites
  async function route(req, env) {
    const { origin, pathname: path } = new URL(req.url)
    const get = req.method === 'GET' || req.method === 'HEAD'
    if (!get) {
      check(['POST', 'PUT', 'PATCH'].includes(req.method), '허용되지 않은 요청입니다.', 405)
      check(req.headers.get('origin') === origin, '같은 스토어에서만 요청할 수 있습니다.', 403)
    }
    if (path.startsWith('/api/admin/')) return admin(req, env, path, seed, assets, authorize)
    if (path === '/api/orders' && req.method === 'POST') {
      if (standalone) await standalone.guardOrder(req, env)
      return json(await createOrder(env.DB, seed, await read(req)), 201)
    }
    if (path === '/api/catalog' && req.method === 'GET') {
      const { catalog } = await load(env.DB, seed)
      return json(publicCatalog(catalog))
    }
    check(get && !/^\/api(\/|$)/.test(path), '페이지를 찾을 수 없습니다.', 404)
    if (path.startsWith('/uploads/')) return image(req, env, path, seed, authorize)
    if (path === '/login') return Response.redirect(new URL('/admin', origin), 303)
    if (standalone) return env.ASSETS.fetch(req)
    if (/^\/admin(\/|$)/.test(path) && !req.headers.get('oai-authenticated-user-id')) {
      return Response.redirect(new URL('/signin-with-chatgpt?return_to=%2Fadmin', origin), 303)
    }
    const file = Object.hasOwn(assets, path) || path.split('/').pop().includes('.') ? path : '/index.html'
    return resource(assets, file, req.method === 'HEAD')
  }
  return {
    async fetch(req, env) {
      try {
        return await route(req, env)
      } catch (error) {
        if (error instanceof HttpError) return json({ error: error.message }, error.status)
        return json({ error: '요청을 처리할 수 없습니다. 잠시 후 다시 시도해 주세요.' }, 500)
      }
    },
  }
}
