import type { IncomingMessage, ServerResponse } from 'node:http'
import { networkInterfaces } from 'node:os'
import type { Duplex } from 'node:stream'
import type { Plugin } from 'vite'
import { WebSocket, WebSocketServer } from 'ws'
import { createAuth, type Auth } from './auth.ts'
import { createProjectStore, dataDirFrom } from './projectStore.ts'
import { INFO_PATH, WS_PATH, type ClientMessage, type HostSync, type ServerMessage } from '../src/live/protocol.ts'

/**
 * In-memory game rooms. One host screen per room, one captain per team.
 * The server never interprets answers — it relays them to the host with an
 * arrival timestamp (used for the buzzer) and fans the host's screen out to phones.
 */

type Player = { id: string; teamId: string | null }

type Room = {
  code: string
  host: WebSocket | null
  players: Map<WebSocket, Player>
  sync: HostSync | null
  touched: number
}

const ROOM_TTL_MS = 6 * 60 * 60 * 1000
const CODE_LETTERS = 'ABCDEFGHJKLMNPRSTUVWXYZ'
const rooms = new Map<string, Room>()

const send = (socket: WebSocket | null, message: ServerMessage) => {
  if (socket?.readyState === WebSocket.OPEN) socket.send(JSON.stringify(message))
}

function newCode() {
  for (;;) {
    const code = Array.from({ length: 4 }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join('')
    if (!rooms.has(code)) return code
  }
}

function seatsOf(room: Room) {
  const seats: Record<string, string> = {}
  for (const player of room.players.values()) if (player.teamId) seats[player.teamId] = player.id
  return seats
}

function viewFor(room: Room, player: Player): ServerMessage {
  return {
    t: 'view',
    teams: room.sync?.teams ?? [],
    screen: room.sync?.screen ?? null,
    mine: player.teamId ? (room.sync?.byTeam[player.teamId] ?? null) : null,
    teamId: player.teamId,
    taken: Object.keys(seatsOf(room)).filter((teamId) => teamId !== player.teamId),
    hostOnline: room.host?.readyState === WebSocket.OPEN,
  }
}

function broadcast(room: Room) {
  for (const [socket, player] of room.players) send(socket, viewFor(room, player))
  send(room.host, { t: 'seats', seats: seatsOf(room), online: room.players.size })
}

function handle(socket: WebSocket, message: ClientMessage, session: { room: Room | null; role: 'host' | 'player' | null }) {
  const { room } = session

  switch (message.t) {
    case 'host:open': {
      // Reuse the host's previous code so QR codes keep working after a reload or server restart.
      const wanted = message.code?.toUpperCase()
      let target = wanted ? rooms.get(wanted) : undefined
      if (!target) {
        target = { code: wanted && /^[A-Z]{4}$/.test(wanted) ? wanted : newCode(), host: null, players: new Map(), sync: null, touched: Date.now() }
        rooms.set(target.code, target)
      }
      if (target.host && target.host !== socket) target.host.close(4000, 'replaced')
      target.host = socket
      session.room = target
      session.role = 'host'
      send(socket, { t: 'room', code: target.code })
      broadcast(target)
      return
    }

    case 'host:sync':
      if (!room || session.role !== 'host') return
      room.sync = message.sync
      room.touched = Date.now()
      broadcast(room)
      return

    case 'player:join': {
      const target = rooms.get(message.code.trim().toUpperCase())
      if (!target) {
        send(socket, { t: 'error', message: 'Кімнату не знайдено. Перевірте код.' })
        return
      }
      // A phone that reconnects keeps its team seat.
      let teamId: string | null = null
      for (const [other, player] of target.players) {
        if (player.id === message.playerId && other !== socket) {
          teamId = player.teamId
          target.players.delete(other)
          other.close(4001, 'reconnected')
        }
      }
      target.players.set(socket, { id: message.playerId, teamId })
      session.room = target
      session.role = 'player'
      broadcast(target)
      return
    }

    case 'player:seat': {
      const player = room?.players.get(socket)
      if (!room || !player) return
      // Taking a team that already has a captain moves the old captain back to the picker.
      if (message.teamId) {
        for (const other of room.players.values()) if (other !== player && other.teamId === message.teamId) other.teamId = null
      }
      player.teamId = message.teamId
      broadcast(room)
      return
    }

    case 'player:submit': {
      const player = room?.players.get(socket)
      if (!room || !player?.teamId) return
      room.touched = Date.now()
      send(room.host, { t: 'submit', teamId: player.teamId, qid: message.qid, submission: message.submission, at: Date.now() })
    }
  }
}

function lanAddresses(port: number) {
  return Object.values(networkInterfaces())
    .flat()
    .filter((net) => net && net.family === 'IPv4' && !net.internal)
    .map((net) => `http://${net!.address}:${port}`)
}

/**
 * Where phones should open the game. On a public server that is the site's own address
 * (PUBLIC_URL, or the Host the browser used behind the proxy); on a laptop, its Wi-Fi addresses.
 */
function joinAddresses(request: IncomingMessage, publicUrl?: string) {
  if (publicUrl) return [publicUrl.replace(/\/+$/, '')]
  const forwardedHost = request.headers['x-forwarded-host'] as string | undefined
  if (forwardedHost) return [`${(request.headers['x-forwarded-proto'] as string | undefined) ?? 'https'}://${forwardedHost}`]
  return lanAddresses(request.socket.localPort ?? 80)
}

export function createRoomServer(auth: Auth = createAuth(undefined), publicUrl?: string) {
  const wss = new WebSocketServer({ noServer: true, maxPayload: 4 * 1024 * 1024 })

  wss.on('connection', (socket) => {
    const session: { room: Room | null; role: 'host' | 'player' | null } = { room: null, role: null }
    socket.on('message', (raw) => {
      try {
        handle(socket, JSON.parse(String(raw)) as ClientMessage, session)
      } catch {
        // Ignore malformed messages.
      }
    })
    socket.on('close', () => {
      const { room } = session
      if (!room) return
      if (session.role === 'host' && room.host === socket) room.host = null
      if (session.role === 'player') room.players.delete(socket)
      broadcast(room)
    })
  })

  const sweep = setInterval(() => {
    for (const [code, room] of rooms) {
      if (!room.host && !room.players.size && Date.now() - room.touched > ROOM_TTL_MS) rooms.delete(code)
    }
  }, 60_000)
  sweep.unref()

  return {
    upgrade(request: IncomingMessage, socket: Duplex, head: Buffer) {
      if (!request.url?.startsWith(WS_PATH)) return
      if (!auth.isAuthorized(request)) {
        socket.write('HTTP/1.1 401 Unauthorized\r\n\r\n')
        socket.destroy()
        return
      }
      wss.handleUpgrade(request, socket, head, (ws) => wss.emit('connection', ws, request))
    },
    info(request: IncomingMessage, response: ServerResponse) {
      response.setHeader('Content-Type', 'application/json')
      // `key` lets the host put an auto-login into the captains' QR link (only reachable when logged in).
      response.end(JSON.stringify({ addresses: joinAddresses(request, publicUrl), key: auth.token }))
    },
  }
}

/** Mounts the room server on Vite's dev and preview servers. */
export function roomsPlugin({ password }: { password?: string } = {}): Plugin {
  const auth = createAuth(password)
  const mount = (server: { httpServer: import('node:http').Server | null | unknown; middlewares: import('vite').Connect.Server }) => {
    // The password gate runs before everything else, including Vite's own files.
    server.middlewares.use(auth.middleware)
    if (!auth.enabled) console.warn('[quizz-fighter] QUIZ_PASSWORD не задано — сайт відкритий без пароля')
    const rooms = createRoomServer(auth)
    ;(server.httpServer as import('node:http').Server | null)?.on('upgrade', rooms.upgrade)
    server.middlewares.use(INFO_PATH, (request, response) => rooms.info(request, response))
    const store = createProjectStore(dataDirFrom(process.cwd()))
    server.middlewares.use(store.path, (request, response, next) => {
      store.handle(request, response).catch(next)
    })
  }
  return {
    name: 'trivia-rooms',
    configureServer: mount,
    configurePreviewServer: mount,
  }
}
