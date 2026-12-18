// Build the file:// edition independently of both server builds.
import { build } from 'esbuild'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, extname, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '..')
const output = resolve(process.argv[2] ?? resolve(root, 'preview/ONBEAT.html'))
const read = (path) => readFileSync(resolve(root, path), 'utf8')
const seed = JSON.parse(read('server/seed.json'))
const types = { '.jpg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.avif': 'image/avif', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' }

function dataUrl(path) {
  const type = types[extname(path)]
  if (!type || !/^\/(?:[\w-]+\/)*[\w-]+\.\w+$/.test(path)) throw new Error('Unsupported asset: ' + path)
  const bytes = readFileSync(resolve(root, 'public' + path))
  return 'data:' + type + ';base64,' + bytes.toString('base64')
}

// Repeated catalog photos share one encoded string. The URL fragment retains
// the file name used by the featured release carousel to find its wide image.
const paths = new Set(seed.products.flatMap((product) => product.images))
const media = Object.fromEntries([...paths].map((path) => [path, dataUrl(path) + '#' + path]))
const { outputFiles } = await build({
  absWorkingDir: root,
  stdin: {
    resolveDir: root,
    contents: `
      import { installDemo } from './src/demo.ts'
      const media = ${JSON.stringify(media)}
      const seed = ${JSON.stringify(seed)}
      for (const p of seed.products) p.images = p.images.map(path => media[path])
      installDemo(seed)
      require('./src/main.tsx')
    `,
  },
  bundle: true,
  write: false,
  outfile: 'preview/demo.js',
  platform: 'browser',
  format: 'iife',
  target: 'es2022',
  jsx: 'automatic',
  minify: true,
  legalComments: 'inline',
  external: ['/fonts/*', '/media/*', '/wordmark.svg', '/mark.svg'],
  define: { 'process.env.NODE_ENV': '"production"' },
})
const js = outputFiles
  .find((file) => file.path.endsWith('.js'))
  .text.replaceAll('/wordmark.svg', dataUrl('/wordmark.svg'))
  .replaceAll('/mark.svg', dataUrl('/mark.svg'))
  .replace(/\/media\/hero\/[a-z-]+\.jpg/g, dataUrl)
const css = (outputFiles.find((file) => file.path.endsWith('.css'))?.text ?? '').replace(
  /url\(\s*['"]?(\/[^'"\s)]+)['"]?\s*\)/g,
  (_, path) => 'url("' + dataUrl(path) + '")',
)
const licenses = ['Inter', 'Pretendard'].map((name) => read('public/fonts/' + name + '-LICENSE.txt'))
licenses.push(read('public/THIRD-PARTY-NOTICES.txt'))
const html = read('index.html')
  .replace('<html ', '<html data-demo="true" ')
  .replace(/<link\b[^>]*rel="(?:module)?preload"[^>]*>/g, '')
  .replace('/mark.svg', dataUrl('/mark.svg'))
  .replace('</head>', () => '<style>' + css + '</style></head>')
  .replace(/<script\b[^>]*src="\/src\/main\.tsx"[^>]*><\/script>/, () => '<script>' + js + '</script>')
  .replace('</body>', () => '<!--\n' + licenses.join('\n').replaceAll('--', '—') + '\n-->\n</body>')
if (
  !html.includes('<script>') ||
  !html.includes('id="root"') ||
  /<(?:script|link)\b[^>]*(?:src|href)="\//.test(html)
) {
  throw new Error('Unexpected entry HTML. Update the demo bundler for the new index.html.')
}
mkdirSync(dirname(output), { recursive: true })
writeFileSync(output, html)
console.log('Standalone preview:', output, '(' + Buffer.byteLength(html) + ' bytes)')
