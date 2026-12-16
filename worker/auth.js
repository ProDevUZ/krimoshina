import { check } from '../server/errors.mjs'
import { hash, json, read } from './http.js'

// Sites signs this identity. Never use a client-supplied username as the grant key.
export async function authorize(req, env, path) {
  const id = req.headers.get('oai-authenticated-user-id')
  check(id, 'ChatGPT 로그인이 필요합니다.', 401)
  const db = env.DB
  const password = env.ONBEAT_ADMIN_PASSWORD
  const login = req.method === 'POST' && path === '/api/admin/login'
  // A missing secret disables both new and existing grants.
  check(
    typeof password === 'string' && password.length >= 12 && password.length <= 128,
    '관리자 비밀번호 설정이 필요합니다.',
    login ? 503 : 401,
  )
  const identity = await hash(JSON.stringify([id, password]))
  const now = Date.now()
  if (login) {
    const body = await read(req)
    const attempt = await db
      .prepare(
        `INSERT INTO admin_grants (identity, expires, attempts, since)
        VALUES (?,0,1,?) ON CONFLICT(identity) DO UPDATE SET
        attempts=CASE WHEN since<? THEN 1 ELSE attempts+1 END,
        since=CASE WHEN since<? THEN ? ELSE since END RETURNING attempts`,
      )
      .bind(identity, now, now - 60_000, now - 60_000, now)
      .first()
    check(attempt.attempts <= 6, '1분 후 다시 시도해 주세요.', 429)
    const expected = await hash(password)
    const supplied = await hash(typeof body.password === 'string' ? body.password : '')
    let diff = 0
    for (let i = 0; i < supplied.length; i++) diff |= supplied.charCodeAt(i) ^ expected.charCodeAt(i)
    check(!diff && body.username === 'admin', '아이디 또는 비밀번호를 확인해 주세요.', 401)
    await db
      .prepare('UPDATE admin_grants SET expires=?, attempts=0 WHERE identity=?')
      .bind(now + 8 * 3600_000, identity)
      .run()
    return json({ ok: true })
  }
  if (req.method === 'POST' && path === '/api/admin/logout') {
    await db.prepare('DELETE FROM admin_grants WHERE identity=?').bind(identity).run()
    return json({ ok: true })
  }
  const grant = await db.prepare('SELECT expires FROM admin_grants WHERE identity=?').bind(identity).first()
  check(grant?.expires > now, '관리자 로그인이 필요합니다.', 401)
}
