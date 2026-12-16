const encoder = new TextEncoder()
const limits = { json: 65536, image: 6 * 1024 * 1024 }
function ensure(ok, error = '입력 내용을 확인해 주세요.', status = 400) {
  if (!ok) throw Object.assign(new Error(error), { status })
}
function text(s, max, min = 1) {
  ensure(typeof s === 'string' && s.trim().length >= min && s.length <= max && !s.includes('\0'))
  return s.trim()
}
function num(v, max = 100000000) {
  ensure(Number.isSafeInteger(v) && v > 0 && v <= max)
  return v
}
async function digest(s) {
  const d = new Uint8Array(await crypto.subtle.digest('SHA-256', encoder.encode(s)))
  return Array.from(d, (n) => n.toString(16).padStart(2, '0')).join('')
}
function reply(s, type, status = 200, cache = 'no-store') {
  return new Response(s, {
    status,
    headers: {
      'content-type': type,
      'cache-control': cache,
      'x-content-type-options': 'nosniff',
      'referrer-policy': 'same-origin',
      'content-security-policy':
        "default-src 'self'; img-src 'self' blob:; style-src 'self' 'unsafe-inline'; base-uri 'none'; object-src 'none'; form-action 'self'",
    },
  })
}
function json(s, status = 200) {
  return reply(JSON.stringify(s), 'application/json; charset=utf-8', status)
}
function page(app) {
  const style = app === 'shop' ? 'shop' : 'admin'
  return reply(
    `<!doctype html><html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><title>${brand}</title><link rel="icon" href="/mark.svg"><link rel="preload" href="/vendor/pretendard.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/base.css"><link rel="stylesheet" href="/${style}.css"></head><body><div id="app"><div class="empty" role="status">불러오는 중입니다.</div></div><script src="/vendor/react.js"></script><script src="/vendor/react-dom.js"></script><script type="module" src="/js/${app}.js"></script></body></html>`,
    'text/html; charset=utf-8'
  )
}
function resource(path) {
  const types = {
    js: 'text/javascript; charset=utf-8',
    css: 'text/css; charset=utf-8',
    svg: 'image/svg+xml',
    txt: 'text/plain; charset=utf-8',
    woff2: 'font/woff2',
    webp: 'image/webp',
  }
  ensure(Object.hasOwn(assets, path), '파일이 없습니다.', 404)
  const encoded = assets[path]
  const out = new Uint8Array((encoded.length * 3) / 4)
  let j = 0
  for (let k = 0; k < encoded.length; k += 32768) {
    const bytes = atob(encoded.slice(k, k + 32768))
    for (let i = 0; i < bytes.length; i++) out[j++] = bytes.charCodeAt(i)
  }
  return reply(
    out.subarray(0, j),
    types[path.split('.').pop()],
    200,
    /^\/(media|vendor)\//.test(path) ? 'private, max-age=86400' : 'no-store'
  )
}
async function readBody(req, image = false) {
  const upper = image ? limits.image : limits.json
  ensure(
    req.headers.get('content-type')?.split(';')[0] === (image ? 'image/png' : 'application/json'),
    '요청 형식이 올바르지 않습니다.',
    415
  )
  ensure(Number(req.headers.get('content-length') || 0) <= upper, '파일이 너무 큽니다.', 413)
  const reader = req.body?.getReader()
  ensure(reader)
  let size = 0
  const chunks = []
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    size += value.length
    ensure(size <= upper, '파일이 너무 큽니다.', 413)
    chunks.push(value)
  }
  const bytes = new Uint8Array(size)
  let at = 0
  for (const chunk of chunks) {
    bytes.set(chunk, at)
    at += chunk.length
  }
  if (image) return bytes
  let b
  try {
    b = JSON.parse(new TextDecoder().decode(bytes))
  } catch {
    ensure(false)
  }
  ensure(b && typeof b === 'object' && !Array.isArray(b))
  return b
}
async function load(db) {
  let row = await db.prepare('SELECT revision,payload FROM catalog WHERE id=1').first()
  if (!row) {
    await db
      .prepare('INSERT OR IGNORE INTO catalog (id,revision,payload) VALUES (1,1,?)')
      .bind(JSON.stringify(demo))
      .run()
    row = await db.prepare('SELECT revision,payload FROM catalog WHERE id=1').first()
  }
  return { revision: row.revision, data: JSON.parse(row.payload) }
}
async function edit(db, bucket, kind, id, b) {
  const { revision, data } = await load(db)
  const list = data[kind]
  const idx = list.findIndex((x) => x.id === id)
  ensure(!id || idx >= 0, '항목을 찾을 수 없습니다.', 404)
  const key = id || Math.max(0, ...list.map((x) => x.id)) + 1
  if (kind === 'categories') {
    const name = text(b.name, 36)
    ensure(!list.some((c) => c.id !== id && c.name === name), '이미 등록된 카테고리입니다.', 409)
    const pos = id ? num(b.position, list.length) : list.length + 1
    if (id) list.splice(idx, 1)
    list.splice(pos - 1, 0, { id: key, name })
    list.forEach((item, i) => (item.position = i + 1))
  } else {
    ensure(
      data.categories.some((c) => c.id === b.category),
      '카테고리를 선택해 주세요.'
    )
    ensure(
      Array.isArray(b.images) && b.images.length > 0 && b.images.length <= 6,
      '이미지를 1~6장 등록해 주세요.'
    )
    ensure(Array.isArray(b.options) && b.options.length <= 20, '옵션을 확인해 주세요.')
    ensure(typeof b.enabled === 'boolean' && typeof b.available === 'boolean')
    const images = [...new Set(b.images.map((v) => text(v, 120)))]
    for (const path of images) {
      if (path.startsWith('/media/') && Object.hasOwn(assets, path)) continue
      ensure(
        /^\/uploads\/[0-9a-f-]{36}\.png$/.test(path) && (await bucket.head(path.slice(9))),
        '등록된 이미지만 사용할 수 있습니다.'
      )
    }
    const record = {
      id: key,
      category: b.category,
      title: text(b.title, 130),
      artist: text(b.artist, 60),
      description: text(b.description, 3500),
      price: num(b.price),
      options: [...new Set(b.options.map((v) => text(v, 60)))],
      images,
      enabled: b.enabled,
      available: b.available,
    }
    if (id) list[idx] = record
    else list.unshift(record)
  }
  const result = await db
    .prepare('UPDATE catalog SET payload=?, revision=revision+1 WHERE id=1 AND revision=?')
    .bind(JSON.stringify(data), revision)
    .run()
  ensure(result.meta.changes === 1, '카탈로그가 변경되었습니다. 새로고침 후 다시 시도해 주세요.', 409)
  return json({ id: key })
}
async function order(db, b) {
  const token = text(b.token, 36)
  ensure(/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(token))
  const customer = {
    name: text(b.name, 60, 0),
    phone: text(b.phone, 24, 0),
    address: text(b.address, 300, 0),
    comment: text(b.comment ?? '', 500, 0),
  }
  const errors = Object.values(customerErrors(customer))
  ensure(!errors.length, errors[0])
  ensure(Array.isArray(b.items) && b.items.length && b.items.length <= 100)
  const seen = new Set()
  const lines = b.items.map((l) => {
    ensure(l && typeof l === 'object')
    const line = { id: num(l.id), qty: num(l.qty, 99), option: text(l.option ?? '', 60, 0) }
    const key = JSON.stringify([line.id, line.option])
    ensure(!seen.has(key))
    seen.add(key)
    return line
  })
  const fingerprint = await digest(JSON.stringify([customer, lines]))
  const read = () => db.prepare('SELECT ref,fingerprint FROM orders WHERE token=?').bind(token).first()
  const receipt = (row) => {
    ensure(row?.fingerprint === fingerprint, '같은 주문 번호의 주문 내용을 확인해 주세요.', 409)
    return json({ ref: row.ref }, 201)
  }
  const existing = await read()
  if (existing) return receipt(existing)
  const { data, revision } = await load(db)
  const items = lines.map((line, i) => {
    const p = data.products.find((p) => p.id === line.id && p.enabled && p.available)
    ensure(p, '구매할 수 없는 상품이 있습니다. 장바구니를 확인해 주세요.', 409)
    ensure(
      p.options.length ? p.options.includes(line.option) : !line.option,
      '상품 옵션을 다시 확인해 주세요.',
      409
    )
    ensure(
      b.items[i].expectedPrice === undefined || b.items[i].expectedPrice === p.price,
      '가격이 변경되었습니다. 장바구니에서 확인해 주세요.',
      409
    )
    return { ...line, price: p.price, title: p.title, artist: p.artist, image: p.images[0] }
  })
  const subtotal = items.reduce((s, l) => s + l.price * l.qty, 0)
  const ref = 'OB-' + crypto.randomUUID().replaceAll('-', '').slice(0, 12).toUpperCase()
  // The complete immutable order, including all lines, is written atomically against the priced revision.
  await db
    .prepare(
      'INSERT INTO orders (ref,token,fingerprint,created,snapshot) SELECT ?,?,?,?,? FROM catalog WHERE id=1 AND revision=? ON CONFLICT(token) DO NOTHING'
    )
    .bind(
      ref,
      token,
      fingerprint,
      Date.now(),
      JSON.stringify({ ...customer, subtotal, items }),
      revision
    )
    .run()
  const row = await read()
  ensure(row, '상품 정보가 변경되었습니다. 장바구니를 확인해 주세요.', 409)
  return receipt(row)
}
const pngError = '올바른 PNG 이미지를 선택해 주세요.'
async function png(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  ensure(
    bytes.length >= 45 && view.getUint32(0) === 0x89504e47 && view.getUint32(4) === 0x0d0a1a0a,
    pngError
  )
  const width = view.getUint32(16),
    height = view.getUint32(20)
  ensure(
    width > 0 &&
      height > 0 &&
      width <= 1400 &&
      height <= 1400 &&
      bytes[24] === 8 &&
      [2, 6].includes(bytes[25]) &&
      !bytes[26] &&
      !bytes[27] &&
      !bytes[28],
    pngError
  )
  const data = [],
    safe = [bytes.slice(0, 8)]
  const table = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    table[n] = c
  }
  let complete = false
  for (let pos = 8; pos < bytes.length; ) {
    ensure(pos + 12 <= bytes.length, pngError)
    const len = view.getUint32(pos),
      end = pos + 12 + len
    ensure(end <= bytes.length, pngError)
    const kind = String.fromCharCode(...bytes.subarray(pos + 4, pos + 8))
    let crc = 0xffffffff
    for (let j = pos + 4; j < end - 4; j++) crc = table[(crc ^ bytes[j]) & 255] ^ (crc >>> 8)
    ensure((crc ^ 0xffffffff) >>> 0 === view.getUint32(end - 4), pngError)
    if (pos === 8) ensure(kind === 'IHDR' && len === 13, pngError)
    else if (kind === 'IDAT') {
      ensure(data.length < 4096, pngError)
      data.push(bytes.subarray(pos + 8, end - 4))
    } else if (kind === 'IEND') {
      ensure(len === 0 && end === bytes.length, pngError)
      complete = true
    } else {
      ensure(/^[a-z][a-zA-Z]{3}$/.test(kind), pngError)
      pos = end
      continue
    }
    safe.push(bytes.subarray(pos, end))
    pos = end
  }
  ensure(complete && data.length, pngError)
  const stride = width * (bytes[25] === 6 ? 4 : 3) + 1
  const reader = new Blob(data).stream().pipeThrough(new DecompressionStream('deflate')).getReader()
  let count = 0
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (done) break
      ensure(value.length + count <= stride * height, pngError)
      for (let i = (stride - (count % stride)) % stride; i < value.length; i += stride)
        ensure(value[i] <= 4, pngError)
      count += value.length
    }
    ensure(count === stride * height, pngError)
  } catch {
    ensure(false, pngError)
  }
  return new Blob(safe).arrayBuffer()
}
async function admin(req, env, path, url) {
  const id = req.headers.get('oai-authenticated-user-id')
  const get = req.method === 'GET',
    post = req.method === 'POST',
    put = req.method === 'PUT'
  const redirect = (to) => Response.redirect(new URL(to, url), 303)
  if (!id && get && (path.startsWith('/admin') || path === '/login'))
    return redirect('/signin-with-chatgpt?return_to=%2Flogin')
  ensure(id, '로그인이 필요합니다.', 401)
  const db = env.DB
  const identity = await digest(id)
  const grant = await db
    .prepare('SELECT expires,attempts,since FROM admin_grants WHERE identity=?')
    .bind(identity)
    .first()
  const now = Date.now()
  const valid = grant?.expires > now
  if (get && path === '/login') return valid ? redirect('/admin') : page('login')
  if (post && path === '/api/login') {
    const password = env.ONBEAT_ADMIN_PASSWORD
    ensure(
      typeof password === 'string' && password.length >= 12,
      '관리자 비밀번호 설정이 필요합니다.',
      503
    )
    const b = await readBody(req)
    const attempt = await db
      .prepare(
        'INSERT INTO admin_grants (identity,expires,attempts,since) VALUES (?,0,1,?) ON CONFLICT(identity) DO UPDATE SET attempts=CASE WHEN since<? THEN 1 ELSE attempts+1 END, since=CASE WHEN since<? THEN ? ELSE since END RETURNING attempts'
      )
      .bind(identity, now, now - 60000, now - 60000, now)
      .first()
    ensure(attempt.attempts <= 6, '시도 횟수가 많습니다. 1분 후 다시 시도해 주세요.', 429)
    const a = await digest(text(b.password, 256, 0)),
      expected = await digest(password)
    let diff = 0
    for (let j = 0; j < a.length; j++) diff |= a.charCodeAt(j) ^ expected.charCodeAt(j)
    ensure(!diff && b.username === 'admin', '아이디 또는 비밀번호가 올바르지 않습니다.', 401)
    await db
      .prepare('UPDATE admin_grants SET expires=?, attempts=0 WHERE identity=?')
      .bind(now + 28800000, identity)
      .run()
    return json({ ok: true })
  }
  if (!valid && get && path.startsWith('/admin')) return redirect('/login')
  ensure(valid, '관리자 로그인이 필요합니다.', 401)
  if (get && path.startsWith('/admin')) return page('admin')
  if (get && path === '/js/admin.js') return resource(path)
  if (post && path === '/api/admin/logout') {
    await db.prepare('DELETE FROM admin_grants WHERE identity=?').bind(identity).run()
    return json({ ok: true })
  }
  if (get && path === '/api/admin/catalog') return json((await load(db)).data)
  if (get && path === '/api/admin/orders') {
    const rows = await db
      .prepare('SELECT ref,created,status,snapshot FROM orders ORDER BY created DESC')
      .all()
    return json(rows.results.map(({ snapshot, ...o }) => ({ ...o, ...JSON.parse(snapshot) })))
  }
  const ref = /^\/api\/admin\/orders\/(OB-[0-9A-F]{12})$/.exec(path)
  if (put && ref) {
    const b = await readBody(req)
    ensure(typeof b.status === 'string' && Object.hasOwn(statuses, b.status))
    const r = await db.prepare('UPDATE orders SET status=? WHERE ref=?').bind(b.status, ref[1]).run()
    ensure(r.meta.changes, '주문을 찾을 수 없습니다.', 404)
    return json({ ok: true })
  }
  const m = /^\/api\/admin\/(products|categories)(?:\/([1-9]\d*))?$/.exec(path)
  if (m && ((post && !m[2]) || (put && m[2])))
    return edit(db, env.BUCKET, m[1], Number(m[2] || 0), await readBody(req))
  if (post && path === '/api/admin/images') {
    const bytes = await png(await readBody(req, true))
    const key = crypto.randomUUID() + '.png'
    await env.BUCKET.put(key, bytes, { httpMetadata: { contentType: 'image/png' } })
    return json({ url: '/uploads/' + key }, 201)
  }
  ensure(false, '페이지를 찾을 수 없습니다.', 404)
}
async function route(req, env) {
  const url = new URL(req.url),
    path = url.pathname
  const get = req.method === 'GET'
  if (!get) {
    ensure(['POST', 'PUT'].includes(req.method), '지원하지 않는 요청입니다.', 405)
    ensure(req.headers.get('origin') === url.origin, '같은 사이트에서 다시 시도해 주세요.', 403)
  }
  if (
    path === '/login' ||
    path === '/api/login' ||
    path === '/admin' ||
    path.startsWith('/admin/') ||
    path.startsWith('/api/admin') ||
    path === '/js/admin.js'
  )
    return admin(req, env, path, url)
  if (get && Object.hasOwn(assets, path)) return resource(path)
  if (get && /^\/uploads\/[a-f0-9-]{36}\.png$/.test(path)) {
    const file = await env.BUCKET.get(path.slice(9))
    ensure(file, '파일을 찾을 수 없습니다.', 404)
    return reply(file.body, 'image/png', 200, 'private, max-age=86400')
  }
  if (get && path === '/api/catalog') {
    const { data } = await load(env.DB)
    return json({ ...data, products: data.products.filter((p) => p.enabled) })
  }
  if (req.method === 'POST' && path === '/api/orders') return order(env.DB, await readBody(req))
  if (
    get &&
    (['/', '/catalog', '/wishlist', '/cart', '/checkout', '/received'].includes(path) ||
      /^\/product\/\d+$/.test(path))
  )
    return page('shop')
  ensure(false, '페이지를 찾을 수 없습니다.', 404)
}
export default {
  async fetch(request, env) {
    try {
      return await route(request, env)
    } catch (e) {
      return json({ error: e.status ? e.message : '잠시 후 다시 시도해 주세요.' }, e.status || 500)
    }
  },
}
