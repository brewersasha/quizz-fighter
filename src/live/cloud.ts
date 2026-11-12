import { useCallback, useEffect, useRef, useState } from 'react'
import { migrateProject, seedProject } from '../data'
import type { ToastInput } from '../hooks'
import type { Project } from '../types'
import { PROJECT_PATH, type StoredProject } from './protocol'

/**
 * Keeps the game plan in sync with the server, so every computer sees the same games.
 * localStorage stays as an offline cache; the server copy wins unless this browser has
 * unsaved edits. Each save carries the revision it was based on — if another device saved
 * in between, the server refuses and we take its version (with an undo to keep ours).
 */

export type CloudStatus = 'loading' | 'saving' | 'saved' | 'offline' | 'error'

const META_KEY = 'trivia-builder:cloud'
const SAVE_DELAY_MS = 1200
const RETRY_MS = 15_000
const POLL_MS = 60_000

type Meta = { revision: number; dirty: boolean }

function readMeta(project: Project): Meta {
  try {
    const raw = localStorage.getItem(META_KEY)
    if (raw) {
      const meta = JSON.parse(raw) as Partial<Meta>
      if (typeof meta.revision === 'number') return { revision: meta.revision, dirty: Boolean(meta.dirty) }
    }
  } catch {
    // fall through
  }
  // Never synced: anything other than the demo plan is the user's own work and must be uploaded.
  return { revision: 0, dirty: JSON.stringify(project) !== JSON.stringify(seedProject) }
}

function writeMeta(meta: Meta) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta))
  } catch {
    // storage full: the in-memory meta still works for this session
  }
}

export function useCloudProject({
  project,
  replaceProject,
  notify,
  paused,
}: {
  project: Project
  /** Puts a plan that came from the server on screen. */
  replaceProject: (project: Project) => void
  notify: (toast: ToastInput) => void
  /** While a game is live the plan is not swapped under the host's feet. */
  paused: boolean
}) {
  const [status, setStatus] = useState<CloudStatus>('loading')
  const [initialMeta] = useState(() => readMeta(project))
  const meta = useRef(initialMeta)
  const latest = useRef(project)
  useEffect(() => {
    latest.current = project
  })
  /** Serialized plan we last received or saved — changes that match it aren't the user's edits. */
  const known = useRef<string | null>(null)
  const busy = useRef(false)
  const timer = useRef<number | undefined>(undefined)
  const ready = useRef(false)
  /** Timers and undo buttons call the newest `push` through this. */
  const pushLater = useRef<(force?: boolean) => void>(() => {})
  const schedule = (delay: number) => {
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => pushLater.current(), delay)
  }

  const setMeta = (next: Meta) => {
    meta.current = next
    writeMeta(next)
  }

  const apply = useCallback(
    (stored: StoredProject) => {
      const parsed = migrateProject(stored.project)
      if (!parsed) return false
      known.current = JSON.stringify(parsed)
      setMeta({ revision: stored.revision, dirty: false })
      replaceProject(parsed)
      return true
    },
    [replaceProject],
  )

  const push = useCallback(
    async (force = false): Promise<void> => {
      if (busy.current) return
      busy.current = true
      window.clearTimeout(timer.current)
      const sent = latest.current
      const body = JSON.stringify({ baseRevision: meta.current.revision, project: sent, force })
      setStatus('saving')
      try {
        const response = await fetch(PROJECT_PATH, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body,
        })
        if (response.status === 409) {
          // Another device saved first: show theirs, offer to put ours back.
          const theirs = (await response.json()) as StoredProject
          const mine = sent
          apply(theirs)
          setStatus('saved')
          notify({
            message: 'Гру змінили на іншому пристрої — показано їхню версію',
            tone: 'error',
            actionLabel: 'Повернути мою',
            onAction: () => {
              replaceProject(mine)
              latest.current = mine
              setMeta({ ...meta.current, dirty: true })
              pushLater.current(true)
            },
          })
          return
        }
        if (response.status === 413) {
          setStatus('error')
          notify({ message: 'Гра завелика для збереження на сервері — зменште кількість картинок', tone: 'error' })
          return
        }
        if (!response.ok) throw new Error(String(response.status))
        const saved = (await response.json()) as { revision: number }
        const stillSame = latest.current === sent
        known.current = JSON.stringify(sent)
        setMeta({ revision: saved.revision, dirty: !stillSame })
        setStatus(stillSame ? 'saved' : 'saving')
        if (!stillSame) schedule(SAVE_DELAY_MS)
      } catch {
        setStatus('offline')
        schedule(RETRY_MS)
      } finally {
        busy.current = false
      }
    },
    [apply, notify, replaceProject],
  )

  const pull = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    try {
      const response = await fetch(PROJECT_PATH, { cache: 'no-store' })
      if (!response.ok) throw new Error(String(response.status))
      const stored = (await response.json()) as StoredProject
      busy.current = false
      const { revision, dirty } = meta.current

      if (stored.project === null) {
        // Empty server: the first browser with real work uploads it.
        if (dirty) void push()
        else setStatus('saved')
        return
      }
      if (!dirty) {
        if (stored.revision !== revision || known.current === null) apply(stored)
        setStatus('saved')
        return
      }
      if (stored.revision === revision) {
        void push()
        return
      }
      // Offline edits here and newer work on the server: the server wins, ours is one click away.
      const mine = latest.current
      apply(stored)
      setStatus('saved')
      // Same content (e.g. a save sent while the tab was closing went through): nothing to ask.
      if (known.current === JSON.stringify(mine)) return
      notify({
        message: 'Завантажено новішу версію гри з сервера',
        actionLabel: 'Повернути мою',
        onAction: () => {
          replaceProject(mine)
          latest.current = mine
          setMeta({ ...meta.current, dirty: true })
          void push(true)
        },
      })
    } catch {
      busy.current = false
      setStatus(meta.current.dirty ? 'offline' : 'error')
      if (meta.current.dirty) schedule(RETRY_MS)
    } finally {
      ready.current = true
    }
  }, [apply, notify, push, replaceProject])

  useEffect(() => {
    pushLater.current = (force) => void push(force)
  }, [push])

  // First load.
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect -- status is set after the fetch resolves
    void pull()
  }, [pull])

  // The user's edits: mark dirty and save shortly after typing stops.
  useEffect(() => {
    const serialized = JSON.stringify(project)
    if (serialized === known.current) return
    if (known.current === null && !ready.current) return // initial render before the first pull
    known.current = serialized
    setMeta({ ...meta.current, dirty: true })
    // oxlint-disable-next-line react/set-state-in-effect -- the save indicator reacts to an edit
    setStatus('saving')
    schedule(SAVE_DELAY_MS)
  }, [project])

  // Pick up changes made on other computers when this tab comes back into view, and now and then.
  useEffect(() => {
    if (paused) return
    const refresh = () => {
      if (document.visibilityState === 'visible' && !meta.current.dirty) void pull()
    }
    const poll = window.setInterval(refresh, POLL_MS)
    window.addEventListener('focus', refresh)
    document.addEventListener('visibilitychange', refresh)
    return () => {
      window.clearInterval(poll)
      window.removeEventListener('focus', refresh)
      document.removeEventListener('visibilitychange', refresh)
    }
  }, [paused, pull])

  // Closing the tab mid-save: send what's pending.
  useEffect(() => {
    const flush = () => {
      if (!meta.current.dirty) return
      const body = JSON.stringify({ baseRevision: meta.current.revision, project: latest.current })
      fetch(PROJECT_PATH, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body, keepalive: body.length < 60_000 }).catch(
        () => {},
      )
    }
    window.addEventListener('pagehide', flush)
    return () => window.removeEventListener('pagehide', flush)
  }, [])

  return { status, retry: () => void push() }
}
