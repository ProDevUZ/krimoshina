import legacy from '../server/archive/demo-100.json' with { type: 'json' }
import catalog from '../server/seed.json' with { type: 'json' }
import { check } from '../server/errors.mjs'
import { createWorker } from './index.js'
import { hash, json, read } from './http.js'

const media = Object.fromEntries([...legacy.products, ...catalog.products].flatMap((p) => p.images.map((src) => [src, true])))
const cookie = '__Host-onbeat'
const lifetime = 8 * 60 * 60

async function guard(req, env, scope) {
  const key = scope + ':' + (req.headers.get('CF-Connecting-IP') || 'local')
  const { success } = await env.REQUEST_LIMIT.limit({ key })
  check(success, '잠시 후 다시 시도해 주세요.', 429)
}

function sessionResponse(token) {
  const response = json({ ok: true })
  response.headers.set('Set-Cookie', cookie + '=' + token +
    '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + (token ? lifetime : 0))
  return response
}

async function authorize(req, env, path) {
  const login = path === '/api/admin/login' && req.method === 'POST'
  const logout = path === '/api/admin/logout' && req.method === 'POST'
  const digest = env.ONBEAT_ADMIN_HASH
  check(typeof digest === 'string' && /^[0-9a-f]{64}$/.test(digest),
    '관리자 계정 설정이 필요합니다.', login ? 503 : 401)

  const db = env.DB
  // Rotating the admin secret invalidates grants, even when a cookie hasn't expired.
  const key = (token) => hash('onbeat-session:' + digest + ':' + token)
  const current = req.headers.get('cookie')?.split(';').map((v) => v.trim())
    .find((v) => v.startsWith(cookie + '='))?.slice(cookie.length + 1)
  const identity = current && /^[a-f0-9]{64}$/.test(current) ? await key(current) : null
  const now = Date.now()

  if (login) {
    await guard(req, env, 'login')
    const body = await read(req)
    const candidate = await hash(typeof body.password === 'string' ? body.password : '')
    let diff = 0
    for (let i = 0; i < digest.length; i++) diff |= digest.charCodeAt(i) ^ candidate.charCodeAt(i)
    check(!diff && body.username === 'admin', '아이디 또는 비밀번호를 확인해 주세요.', 401)
    const token = crypto.randomUUID().replaceAll('-', '') + crypto.randomUUID().replaceAll('-', '')
    await db.prepare('DELETE FROM admin_grants WHERE expires<=? OR identity=?').bind(now, identity).run()
    await db.prepare('INSERT INTO admin_grants(identity,expires,attempts,since) VALUES(?,?,0,?)')
      .bind(await key(token), now + lifetime * 1000, now).run()
    return sessionResponse(token)
  }
  if (logout) {
    if (identity) await db.prepare('DELETE FROM admin_grants WHERE identity=?').bind(identity).run()
    return sessionResponse('')
  }
  const grant = identity && await db.prepare('SELECT expires FROM admin_grants WHERE identity=?').bind(identity).first()
  check(grant?.expires > now, '관리자 로그인이 필요합니다.', 401)
}

export default createWorker(media, catalog, {
  authorize,
  guardOrder: (req, env) => guard(req, env, 'order'),
})
