import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'
import { check } from './http.mjs'

const lifetime = 8 * 60 * 60
const cookie = 'onbeat_sid'
const attributes = 'HttpOnly; SameSite=Strict; Path=/api/admin'
const digest = (text) => createHash('sha256').update(text).digest()

function sessionId(req) {
  const token = req.headers.cookie
    ?.split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(cookie + '='))
    ?.slice(cookie.length + 1)
  return token && digest(token).toString('hex')
}

export function adminSessions(username, password) {
  const credential = digest(JSON.stringify([username, password]))
  const sessions = new Map()
  let failures = []
  return {
    login(req, res, body) {
      const now = Date.now()
      failures = failures.filter((time) => time > now - 5 * 60_000)
      check(failures.length < 12, '잠시 후에 다시 로그인해 주세요.', 429)
      const valid = typeof body.username === 'string' && typeof body.password === 'string'
      const supplied = digest(valid ? JSON.stringify([body.username, body.password]) : '')
      if (!timingSafeEqual(supplied, credential)) {
        failures.push(now)
        check(false, '아이디 또는 비밀번호를 확인해 주세요.', 401)
      }
      failures = []
      for (const [id, expiry] of sessions) if (expiry <= now) sessions.delete(id)
      sessions.delete(sessionId(req))
      const token = randomBytes(32).toString('hex')
      sessions.set(digest(token).toString('hex'), now + lifetime * 1000)
      res.setHeader('Set-Cookie', `${cookie}=${token}; Max-Age=${lifetime}; ${attributes}`)
    },
    require(req) {
      const expiry = sessions.get(sessionId(req))
      check(expiry && expiry > Date.now(), '관리자 로그인이 필요합니다.', 401)
    },
    logout(req, res) {
      sessions.delete(sessionId(req))
      res.setHeader('Set-Cookie', `${cookie}=; Max-Age=0; ${attributes}`)
    },
  }
}
