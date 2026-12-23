import { warm } from './src/combat.js'
import { createGameServer } from './src/game-server.js'
import { oversized, refuse } from './src/http.js'
import { version as source } from './tools/version.mjs'
import { createServer } from 'node:http'
import { lstatSync, readdirSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import { brotliCompressSync, constants, gzipSync } from 'node:zlib'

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

// Text shrinks to under a third. Fonts and pictures are compressed already.
const compressible = new Set(['.html', '.css', '.js', '.mjs', '.json', '.svg'])
const packers = {
  br: body => brotliCompressSync(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 9 } }),
  gzip: body => gzipSync(body, { level: 9 }),
}
const accepts = (req, name) => (req.headers['accept-encoding'] || '').split(',')
  .some(part => part.split(';', 1)[0].trim() === name && !/;\s*q=0(\.0*)?\s*$/.test(part))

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
    const type = extname(file).toLowerCase()
    const packed = compressible.has(type) ? Object.entries(packers).map(([name, pack]) => ({ name, body: pack(body) })) : []
    files.set(url, { packed, body, headers: {
      'Content-Type': types[type] ?? 'application/octet-stream',
      'Cache-Control': hashed ? 'public, max-age=31536000, immutable' : 'no-cache',
      'X-Content-Type-Options': 'nosniff',
      ...(packed.length && { Vary: 'Accept-Encoding' }),
    } })
  }
}
loadBuild(join(import.meta.dirname, 'dist'), '')
if (!files.has('/index.html')) throw new Error('Build dist/index.html before starting the server')
// The rules the pages were built with. A build that is older than the source
// makes both sides disagree about blows.
const version = files.get('/version.txt')?.body.toString()
if (version !== source()) console.warn('dist was not built from this source, run npm run build')

warm()
const game = createGameServer({
  database: process.env.DMF_DB || join(import.meta.dirname, 'data', 'dmf.db'), version,
})
function serve(req, res) {
  if (oversized(req, res) || game.handle(req, res)) return
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return res.writeHead(405, { Allow: 'GET, HEAD' }).end()
  }
  const [address] = req.url.split('?', 1)
  let path
  try {
    path = decodeURIComponent(address)
  } catch {
    return res.writeHead(400).end()
  }
  // Links from before the game moved to the root keep their query. None was
  // long, and nginx takes 4 kB of headers for a sign of a broken server.
  if (path === '/battle.html') {
    const query = req.url.slice(address.length)
    return res.writeHead(302, { Location: '/' + (query.length < 1000 ? query : ''), 'Cache-Control': 'no-cache' }).end()
  }
  const file = files.get(path === '/' ? '/index.html' : path)
  if (!file) return res.writeHead(404).end()
  const packed = file.packed.find(({ name }) => accepts(req, name))
  const { body } = packed ?? file
  res.writeHead(200, { ...file.headers, 'Content-Length': body.length, ...(packed && { 'Content-Encoding': packed.name }) })
  res.end(req.method === 'HEAD' ? undefined : body)
}

// nginx proxies to localhost, which resolves to both IPv4 and IPv6 here.
const hosts = process.env.HOST ? [process.env.HOST] : ['127.0.0.1', '::1']
const port = Number(process.env.PORT || 7253)
for (const host of hosts) {
  const server = createServer(serve)
  // Left to itself Node hangs up on both of these, see refuse().
  server.on('connect', (req, socket) => refuse(socket, 405))
  server.on('clientError', ({ code }, socket) => {
    if (socket.writable) refuse(socket, code === 'HPE_HEADER_OVERFLOW' ? 431 : 400)
  })
  // A machine without IPv6 has no ::1. The other address is enough there.
  server.on('error', error => {
    if (host !== '::1' || !['EADDRNOTAVAIL', 'EAFNOSUPPORT'].includes(error.code)) throw error
    console.log('No IPv6 here, serving on 127.0.0.1 only')
  })
  game.attach(server)
  server.listen(port, host, () => console.log('Serving DMF on', host, server.address().port))
}

// Running matches end without a result. Accounts and results are on disk.
for (const signal of ['SIGTERM', 'SIGINT']) process.once(signal, () => {
  game.close()
  process.exit(0)
})
