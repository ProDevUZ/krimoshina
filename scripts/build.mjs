import fs from 'node:fs'
import { join } from 'node:path'
const meta = JSON.parse(fs.readFileSync('.openai/hosting.json', 'utf8'))
if (!meta.project_id || meta.static || meta.d1 !== 'DB' || meta.r2 !== 'BUCKET')
  throw Error('Invalid Worker manifest')
const bundle = {}
function read(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, e.name)
    if (e.isDirectory()) read(path)
    else if (e.isFile() && /\.(?:js|css|txt|svg|woff2|webp)$/.test(e.name)) {
      bundle['/' + path.slice(7).replaceAll('\\', '/')] = fs.readFileSync(path).toString('base64')
    }
  }
}
read('public')
const catalog = JSON.parse(fs.readFileSync('worker/demo.json'))
for (const p of catalog.products)
  for (const key of p.images) if (!bundle[key]) throw Error('Missing asset ' + key)
for (const key of ['/js/shop.js', '/js/admin.js', '/js/login.js', '/vendor/pretendard.woff2'])
  if (!bundle[key]) throw Error(key)
const model = fs.readFileSync('public/js/model.js', 'utf8').replaceAll('export ', '')
const code = fs.readFileSync('worker/index.js', 'utf8')
fs.mkdirSync('dist/server', { recursive: true })
fs.mkdirSync('dist/.openai', { recursive: true })
fs.writeFileSync(
  'dist/server/index.js',
  'const assets=' +
    JSON.stringify(bundle) +
    ';\nconst demo=' +
    JSON.stringify(catalog) +
    ';\n' +
    model +
    '\n' +
    code
)
fs.copyFileSync('.openai/hosting.json', 'dist/.openai/hosting.json')
console.log('Built ONBEAT Worker with', Object.keys(bundle).length, 'assets')
