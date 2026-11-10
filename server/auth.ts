import { createHash, timingSafeEqual } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'

/**
 * Site-wide password gate. The password lives in `.env.local` (QUIZ_PASSWORD) and never
 * reaches the browser: a successful login stores a derived token in an HttpOnly cookie.
 * Captains' phones get the same token inside the QR link (`?key=…`), so they never type it.
 */

export const LOGIN_PATH = '/qf-login'
const COOKIE = 'qf_auth'
const MONTH = 60 * 60 * 24 * 30

export type Auth = {
  enabled: boolean
  /** Token phones can carry in the join link; null when the gate is off. */
  token: string | null
  isAuthorized(request: IncomingMessage): boolean
  middleware(request: IncomingMessage, response: ServerResponse, next: () => void): void
}

const sameText = (a: string, b: string) => {
  const left = Buffer.from(a)
  const right = Buffer.from(b)
  return left.length === right.length && timingSafeEqual(left, right)
}

function readCookie(request: IncomingMessage, name: string) {
  for (const part of (request.headers.cookie ?? '').split(';')) {
    const [key, ...rest] = part.trim().split('=')
    if (key === name) return decodeURIComponent(rest.join('='))
  }
  return null
}

function loginPage(error: string | null, next: string) {
  const safeNext = next.replace(/[^\w\-./?=&%]/g, '')
  return `<!doctype html>
<html lang="uk">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Quizz Fighter — вхід</title>
<link href="https://fonts.googleapis.com/css2?family=Exo+2:wght@500;800&family=Russo+One&display=swap" rel="stylesheet" />
<style>
  * { box-sizing: border-box; }
  body {
    display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 16px;
    background: radial-gradient(900px 500px at 50% 0%, rgb(224 33 138 / 0.3), transparent 70%), #070a22;
    color: #f2f4ff; font-family: 'Exo 2', system-ui, sans-serif;
  }
  form {
    display: flex; flex-direction: column; gap: 14px; width: min(360px, 100%); padding: 28px;
    border: 3px solid #3d7bff; border-radius: 12px; background: #0f1641;
    box-shadow: 0 0 0 3px #02030c, 0 0 30px rgb(61 123 255 / 0.45);
  }
  h1 {
    margin: 0 0 6px; text-align: center; font: italic 2rem 'Russo One', sans-serif; text-transform: uppercase;
    color: transparent; background: linear-gradient(180deg, #fffbd0, #ffe14a 30%, #ff9d00 62%, #e8262f);
    -webkit-background-clip: text; background-clip: text; -webkit-text-stroke: 1px #1a0505;
  }
  label { font-weight: 800; letter-spacing: 0.05em; text-transform: uppercase; font-size: 0.85rem; color: #8f9ad6; }
  input {
    height: 50px; padding: 0 14px; border: 3px solid #02030c; border-radius: 8px;
    background: #fff; color: #02030c; font: 600 1.1rem 'Exo 2', sans-serif;
  }
  button {
    height: 50px; border: 3px solid #02030c; border-radius: 8px; cursor: pointer;
    background: linear-gradient(180deg, #ffe766, #ffd21f 55%, #f0a800); color: #140c00;
    font: 800 1.1rem 'Exo 2', sans-serif; text-transform: uppercase; letter-spacing: 0.05em;
    box-shadow: 3px 3px 0 #02030c;
  }
  .error { margin: 0; color: #ff3b4f; font-weight: 800; text-align: center; }
</style>
</head>
<body>
<form method="post" action="${LOGIN_PATH}?next=${encodeURIComponent(safeNext)}">
  <h1>Quizz Fighter</h1>
  <label for="password">Пароль</label>
  <input id="password" name="password" type="password" autocomplete="current-password" autofocus required />
  ${error ? `<p class="error">${error}</p>` : ''}
  <button type="submit">Увійти</button>
</form>
</body>
</html>`
}

function readBody(request: IncomingMessage) {
  return new Promise<string>((resolve) => {
    let body = ''
    request.on('data', (chunk: Buffer) => {
      body += chunk.toString()
      if (body.length > 4096) request.destroy()
    })
    request.on('end', () => resolve(body))
    // A destroyed (oversized) request never ends: settle anyway so nothing hangs.
    request.on('close', () => resolve(body))
  })
}

export function createAuth(password: string | undefined): Auth {
  const secret = password?.trim()
  if (!secret) {
    return { enabled: false, token: null, isAuthorized: () => true, middleware: (_request, _response, next) => next() }
  }
  const token = createHash('sha256').update(`quizz-fighter:${secret}`).digest('hex').slice(0, 40)
  const failures = new Map<string, { count: number; until: number }>()

  // Behind HTTPS (the proxy says so) the cookie is also marked Secure.
  const setCookie = (response: ServerResponse) => {
    const secure = response.req?.headers['x-forwarded-proto'] === 'https' ? '; Secure' : ''
    response.setHeader('Set-Cookie', `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MONTH}${secure}`)
  }
  const isAuthorized = (request: IncomingMessage) => sameText(readCookie(request, COOKIE) ?? '', token)
  const redirect = (response: ServerResponse, location: string) => {
    response.statusCode = 303
    response.setHeader('Location', location)
    response.end()
  }

  return {
    enabled: true,
    token,
    isAuthorized,
    async middleware(request, response, next) {
      const url = new URL(request.url ?? '/', 'http://local')

      if (url.pathname === LOGIN_PATH) {
        const target = url.searchParams.get('next') || '/'
        const safeTarget = target.startsWith('/') && !target.startsWith('//') ? target : '/'
        if (request.method !== 'POST') {
          response.setHeader('Content-Type', 'text/html; charset=utf-8')
          response.end(loginPage(null, safeTarget))
          return
        }
        // Slow down guessing: after 5 wrong tries an address waits a minute.
        const ip = request.socket.remoteAddress ?? '?'
        const record = failures.get(ip)
        if (record && record.count >= 5 && record.until > Date.now()) {
          response.statusCode = 429
          response.setHeader('Content-Type', 'text/html; charset=utf-8')
          response.end(loginPage('Забагато спроб. Зачекайте хвилину.', safeTarget))
          return
        }
        const given = new URLSearchParams(await readBody(request)).get('password') ?? ''
        if (sameText(given, secret)) {
          failures.delete(ip)
          setCookie(response)
          redirect(response, safeTarget)
          return
        }
        failures.set(ip, { count: (record?.count ?? 0) + 1, until: Date.now() + 60_000 })
        response.statusCode = 401
        response.setHeader('Content-Type', 'text/html; charset=utf-8')
        response.end(loginPage('Невірний пароль', safeTarget))
        return
      }

      // A phone scanned the QR: the key in the link logs it in, then the key is dropped from the URL.
      const key = url.searchParams.get('key')
      if (key && sameText(key, token)) {
        setCookie(response)
        url.searchParams.delete('key')
        redirect(response, `${url.pathname}${url.search}`)
        return
      }

      if (isAuthorized(request)) {
        next()
        return
      }

      const wantsPage = request.method === 'GET' && (request.headers.accept ?? '').includes('text/html')
      if (wantsPage) {
        redirect(response, `${LOGIN_PATH}?next=${encodeURIComponent(`${url.pathname}${url.search}`)}`)
        return
      }
      response.statusCode = 401
      response.end('Unauthorized')
    },
  }
}
