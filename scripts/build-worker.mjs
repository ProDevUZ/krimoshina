import { build } from 'esbuild'
import { copyFileSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync } from 'node:zlib'

const root = fileURLToPath(new URL('../', import.meta.url))
const readJSON = (path) => JSON.parse(readFileSync(path, 'utf8'))

export async function buildWorker(dist = join(root, 'dist')) {
  const manifest = join(root, '.openai/hosting.json')
  const meta = readJSON(manifest)
  if (!meta.project_id || meta.static || meta.d1 !== 'DB' || meta.r2 !== 'BUCKET') {
    throw new Error('Expected a Sites Worker manifest with DB and BUCKET bindings')
  }
  const catalog = readJSON(join(root, 'server/seed.json'))
  const assets = {}
  function collect(directory, prefix) {
    for (const entry of readdirSync(directory, { withFileTypes: true })) {
      if (entry.name.startsWith('.') || entry.name === 'server') continue
      const file = join(directory, entry.name)
      const path = prefix + '/' + entry.name
      if (entry.isDirectory()) collect(file, path)
      else if (
        entry.isFile() &&
        (path === '/index.html' ||
          /\.(?:js|mjs|css|json|svg|png|jpe?g|webp|avif|ico|woff2?|ttf|otf|txt|mp3|wav|webm|mp4|gif|webmanifest|wasm)$/i.test(
            path,
          ))
      ) {
        assets[path] = readFileSync(file).toString('base64')
      }
    }
  }
  collect(dist, '')
  if (!assets['/index.html']) throw new Error('Run the Vite build before packaging a Worker')
  for (const product of catalog.products) {
    for (const image of product.images) if (!assets[image]) throw new Error('Missing product asset ' + image)
  }
  const { outputFiles } = await build({
    stdin: {
      contents:
        "import { createWorker } from './worker/index.js'; export default createWorker(siteAssets, siteSeed)",
      resolveDir: root,
      sourcefile: 'worker-entry.js',
    },
    banner: { js: `const siteAssets=${JSON.stringify(assets)};\nconst siteSeed=${JSON.stringify(catalog)};` },
    bundle: true,
    platform: 'browser',
    target: 'es2022',
    format: 'esm',
    write: false,
  })
  const output = join(dist, 'server/index.js')
  const script = outputFiles[0].contents
  mkdirSync(join(dist, 'server'), { recursive: true })
  mkdirSync(join(dist, '.openai'), { recursive: true })
  writeFileSync(output, script)
  copyFileSync(manifest, join(dist, '.openai/hosting.json'))
  return { output, assets: Object.keys(assets).length, bytes: script.length, gzip: gzipSync(script).length }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const info = await buildWorker()
  console.log('ONBEAT Worker:', info.assets, 'assets,', info.bytes, 'bytes,', info.gzip, 'bytes gzipped')
}
