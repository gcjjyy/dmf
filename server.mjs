import { createDuelServer } from './src/duel-server.js'
import { createServer } from 'node:http'
import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
}

// Keep the current build available during a rebuild. Restart to pick up changes.
// Requests only look up exact URLs in this table and never access the filesystem.
const files = new Map()
function loadBuild(dir, prefix) {
  if (!lstatSync(dir).isDirectory()) throw new Error(`Invalid build directory: ${dir}`)
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (entry.name.startsWith('.') || entry.isSymbolicLink()) continue
    const file = join(dir, entry.name)
    const url = prefix + '/' + entry.name
    if (entry.isDirectory()) loadBuild(file, url)
    if (!entry.isFile()) continue
    const body = readFileSync(file)
    const hashed = /^\/assets\/[^/]+-[\w-]{8}\.[\w]+$/.test(url)
    files.set(url, { body, headers: {
      'Content-Type': types[extname(file).toLowerCase()] ?? 'application/octet-stream',
      'Content-Length': body.length,
      'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
    } })
  }
}
loadBuild(join(import.meta.dirname, 'dist'), '')
if (!files.has('/index.html')) throw new Error('Build dist/index.html before starting the server')

const duel=createDuelServer()
function serve(req, res) {
  if(duel.handle(req,res))return
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.writeHead(405, { Allow: 'GET, HEAD' }).end()
  }
  let path
  try {
    path = decodeURIComponent(req.url.split('?', 1)[0])
  } catch {
    return res.writeHead(400).end()
  }
  const file = files.get(path === '/' ? '/index.html' : path)
  if (!file) return res.writeHead(404).end()
  res.writeHead(200, file.headers)
  res.end(req.method === 'HEAD' ? undefined : file.body)
}

// nginx proxies to localhost, which resolves to both IPv4 and IPv6 here.
const hosts = process.env.HOST ? [process.env.HOST] : ['127.0.0.1', '::1']
const port = Number(process.env.PORT || 7253)
for (const host of hosts) {
  const server=createServer(serve)
  duel.attach(server)
  server.listen(port, host, () => console.log('Serving DMF on', host, port))
}
