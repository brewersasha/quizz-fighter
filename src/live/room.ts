import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { usePersistentState } from '../hooks'
import { INFO_PATH, WS_PATH, type ClientMessage, type HostSync, type ServerMessage, type Submission } from './protocol'

export type SubmitListener = (teamId: string, qid: string, submission: Submission, at: number) => void

export type Room = {
  enabled: boolean
  enable: () => void
  disable: () => void
  status: 'off' | 'connecting' | 'online' | 'offline'
  code: string | null
  /** teamId → player id of the connected captain. */
  seats: Record<string, string>
  online: number
  joinUrl: string | null
  sync: (sync: HostSync) => void
  onSubmit: (listener: SubmitListener) => () => void
}

export const wsUrl = () => `${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}${WS_PATH}`

/** The host's connection to the room server; reconnects on its own and keeps its room code. */
export function useRoomConnection(): Room {
  const [enabled, setEnabled] = usePersistentState('trivia-builder:phones', false)
  const [savedCode, setSavedCode] = usePersistentState<string | null>('trivia-builder:room', null)
  const [status, setStatus] = useState<Room['status']>('off')
  const [seats, setSeats] = useState<Record<string, string>>({})
  const [online, setOnline] = useState(0)
  const [origin, setOrigin] = useState<string | null>(null)
  // Password-protected site: the QR link carries a key so captains skip the login page.
  const [key, setKey] = useState<string | null>(null)
  const socketRef = useRef<WebSocket | null>(null)
  const lastSync = useRef<string | null>(null)
  const listeners = useRef(new Set<SubmitListener>())
  const codeRef = useRef(savedCode)
  useEffect(() => {
    codeRef.current = savedCode
  }, [savedCode])

  useEffect(() => {
    if (!enabled) return
    let stopped = false
    let retry = 0
    let timer: number | undefined

    const connect = () => {
      setStatus('connecting')
      const socket = new WebSocket(wsUrl())
      socketRef.current = socket
      const send = (message: ClientMessage) => socket.send(JSON.stringify(message))

      socket.onopen = () => {
        retry = 0
        send({ t: 'host:open', code: codeRef.current ?? undefined })
        // Phones may have missed screens while we were away.
        if (lastSync.current) socket.send(lastSync.current)
      }
      socket.onmessage = (event) => {
        const message = JSON.parse(String(event.data)) as ServerMessage
        if (message.t === 'room') {
          setSavedCode(message.code)
          setStatus('online')
        } else if (message.t === 'seats') {
          setSeats(message.seats)
          setOnline(message.online)
        } else if (message.t === 'submit') {
          listeners.current.forEach((listener) => listener(message.teamId, message.qid, message.submission, message.at))
        }
      }
      socket.onclose = () => {
        if (socketRef.current === socket) socketRef.current = null
        if (stopped) return
        setStatus('offline')
        retry += 1
        timer = window.setTimeout(connect, Math.min(10_000, 500 * 2 ** retry))
      }
    }

    // The router may hand the laptop a new IP mid-evening: re-read the LAN address now and then, so the QR stays right.
    const refreshOrigin = () =>
      fetch(INFO_PATH)
        .then((response) => response.json() as Promise<{ addresses: string[]; key?: string | null }>)
        .then((info) => {
          if (stopped) return
          setOrigin(info.addresses[0] ?? location.origin)
          setKey(info.key ?? null)
        })
        .catch(() => !stopped && setOrigin(location.origin))

    connect()
    void refreshOrigin()
    const originTimer = window.setInterval(refreshOrigin, 30_000)

    return () => {
      stopped = true
      window.clearTimeout(timer)
      window.clearInterval(originTimer)
      socketRef.current?.close()
      socketRef.current = null
      setStatus('off')
    }
  }, [enabled, setSavedCode])

  const sync = useCallback((data: HostSync) => {
    const message = JSON.stringify({ t: 'host:sync', sync: data } satisfies ClientMessage)
    if (message === lastSync.current) return
    lastSync.current = message
    if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(message)
  }, [])

  const onSubmit = useCallback((listener: SubmitListener) => {
    listeners.current.add(listener)
    return () => {
      listeners.current.delete(listener)
    }
  }, [])

  // Phones on the LAN can't open "localhost", so prefer the address the server reports.
  const base = origin && !/localhost|127\.0\.0\.1/.test(origin) ? origin : location.origin
  return {
    enabled,
    enable: () => setEnabled(true),
    disable: () => setEnabled(false),
    status: enabled ? status : 'off',
    code: savedCode,
    seats,
    online,
    joinUrl: savedCode ? `${base}/?join=${savedCode}${key ? `&key=${key}` : ''}` : null,
    sync,
    onSubmit,
  }
}

export const RoomContext = createContext<Room | null>(null)

export const useRoom = () => useContext(RoomContext)
