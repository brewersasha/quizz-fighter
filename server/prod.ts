/**
 * Production server: serves the built app from dist/, the captains' room WebSocket and the password gate.
 * Run with `npm run build && npm start` (Node 22.18+ runs this TypeScript file directly).
 * Settings come from the environment or .env.local: QUIZ_PASSWORD, PORT, HOST, PUBLIC_URL, DATA_DIR.
 */
import { existsSync, readFileSync, statSync, createReadStream } from 'node:fs'
import { createServer } from 'node:http'
import { extname, join, normalize, resolve } from 'node:path'
import { INFO_PATH } from '../src/live/protocol.ts'
import { createAuth } from './auth.ts'
import { createProjectStore, dataDirFrom } from './projectStore.ts'
import { createRoomServer } from './rooms.ts'

const ROOT = resolve(import.meta.dirname, '..')
const DIST = join(ROOT, 'dist')

/** Minimal .env reader: KEY=value lines, # comments. Real environment variables win. */
function loadEnvFile(file: string) {
  if (!existsSync(file)) return
  for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/.exec(line)
    if (match && !line.trimStart().startsWith('#') && process.env[match[1]] === undefined) {
      process.env[match[1]] = match[2].replace(/^(['"])(.*)\1$/, '$2')
    }
  }
}
loadEnvFile(join(ROOT, '.env.local'))
loadEnvFile(join(ROOT, '.env'))

const PORT = Number(process.env.PORT ?? 5199)
const HOST = process.env.HOST ?? '127.0.0.1'

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
}

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('[quizz-fighter] dist/ не знайдено — спершу виконайте `npm run build`')
  process.exit(1)
}

const auth = createAuth(process.env.QUIZ_PASSWORD)
if (!auth.enabled) console.warn('[quizz-fighter] QUIZ_PASSWORD не задано — сайт відкритий без пароля')
const rooms = createRoomServer(auth, process.env.PUBLIC_URL)
const store = createProjectStore(dataDirFrom(ROOT))

/** One bad request must never take the server down. */
function fail(response: import('node:http').ServerResponse, status: number) {
  if (response.headersSent) response.destroy()
  else {
    response.statusCode = status
    response.end()
  }
}

const server = createServer((request, response) => {
  const handle = () => {
    const url = new URL(request.url ?? '/', 'http://local')
    if (url.pathname === INFO_PATH) {
      rooms.info(request, response)
      return
    }
    if (url.pathname === store.path) {
      store.handle(request, response).catch(() => fail(response, 500))
      return
    }
    if (request.method !== 'GET' && request.method !== 'HEAD') {
      response.statusCode = 405
      response.end()
      return
    }
    // Static files; anything unknown falls back to index.html (the app has no server routes).
    let path: string
    try {
      path = decodeURIComponent(url.pathname)
    } catch {
      fail(response, 400)
      return
    }
    const file = normalize(join(DIST, path))
    const isFile = file.startsWith(DIST) && existsSync(file) && statSync(file).isFile()
    const target = isFile ? file : join(DIST, 'index.html')
    response.setHeader('Content-Type', TYPES[extname(target)] ?? 'application/octet-stream')
    // Hashed build assets never change; the page itself is always revalidated.
    response.setHeader('Cache-Control', target.includes(`${join('dist', 'assets')}`) ? 'public, max-age=31536000, immutable' : 'no-cache')
    if (request.method === 'HEAD') {
      response.end()
      return
    }
    createReadStream(target)
      .on('error', () => fail(response, 500))
      .pipe(response)
  }
  Promise.resolve()
    .then(() => auth.middleware(request, response, handle))
    .catch((error: unknown) => {
      console.error('[quizz-fighter] request failed', error)
      fail(response, 500)
    })
})

server.on('upgrade', (request, socket, head) => {
  try {
    rooms.upgrade(request, socket, head)
  } catch {
    socket.destroy()
  }
})
server.on('clientError', (_error, socket) => socket.destroy())
server.listen(PORT, HOST, () => {
  console.log(`[quizz-fighter] http://${HOST}:${PORT}${process.env.PUBLIC_URL ? ` → ${process.env.PUBLIC_URL}` : ''}`)
})
