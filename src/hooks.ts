import { createContext, useCallback, useContext, useEffect, useState } from 'react'

export function usePersistentState<T>(
  key: string,
  initial: T,
  /** Turns stored JSON into a value; return null to fall back to `initial`. */
  parse?: (value: unknown) => T | null,
) {
  const [value, setValue] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(key)
      if (raw === null) return initial
      const parsed: unknown = JSON.parse(raw)
      return parse ? (parse(parsed) ?? initial) : (parsed as T)
    } catch {
      return initial
    }
  })

  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(value))
    } catch {
      // Storage may be full (big uploaded pictures) or unavailable; the app keeps working in memory,
      // and App tells the user so nothing is silently lost on reload.
      window.dispatchEvent(new CustomEvent('quizz-storage-full'))
    }
  }, [key, value])

  return [value, setValue] as const
}

export type ToastInput = {
  message: string
  tone?: 'default' | 'success' | 'error'
  actionLabel?: string
  onAction?: () => void
}

export const ToastContext = createContext<(toast: ToastInput) => void>(() => {})

export const useToast = () => useContext(ToastContext)

export function useToasts() {
  const [toasts, setToasts] = useState<(ToastInput & { id: number })[]>([])

  const dismiss = useCallback((id: number) => {
    setToasts((current) => current.filter((toast) => toast.id !== id))
  }, [])

  const notify = useCallback(
    (toast: ToastInput) => {
      const id = Date.now() + Math.random()
      setToasts((current) => [...current.slice(-2), { ...toast, id }])
      window.setTimeout(() => dismiss(id), toast.onAction ? 6000 : 3500)
    },
    [dismiss],
  )

  return { toasts, notify, dismiss }
}

/** Skips shortcuts while the user is typing in a field. */
export function useHotkeys(handler: (event: KeyboardEvent) => void) {
  useEffect(() => {
    const listener = (event: KeyboardEvent) => {
      const target = event.target
      if (target instanceof Element && target.closest('input, textarea, select, [contenteditable="true"]')) return
      if (event.metaKey || event.ctrlKey || event.altKey) return
      handler(event)
    }
    window.addEventListener('keydown', listener)
    return () => window.removeEventListener('keydown', listener)
  }, [handler])
}
