import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { OPTION_COLORS, optionLetter } from '../data'
import { wsUrl } from '../live/room'
import { play } from '../sound'
import type { ClientMessage, PhoneScreen, ServerMessage, Submission, TeamPrivate } from '../live/protocol'
import './phone.css'
import { formatNumber, formatSigned } from '../format'

type View = Extract<ServerMessage, { t: 'view' }>
type Send = (message: ClientMessage) => void

function playerId() {
  try {
    const saved = localStorage.getItem('quizz-fighter:player')
    if (saved) return saved
    const created = Math.random().toString(36).slice(2, 12)
    localStorage.setItem('quizz-fighter:player', created)
    return created
  } catch {
    return Math.random().toString(36).slice(2, 12)
  }
}

function useRoomClient(code: string | null) {
  const [view, setView] = useState<View | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [connected, setConnected] = useState(false)
  const socketRef = useRef<WebSocket | null>(null)

  useEffect(() => {
    if (!code) return
    let stopped = false
    let retry = 0
    let timer: number | undefined
    const id = playerId()

    const connect = () => {
      const socket = new WebSocket(wsUrl())
      socketRef.current = socket
      socket.onopen = () => {
        retry = 0
        setConnected(true)
        socket.send(JSON.stringify({ t: 'player:join', code, playerId: id } satisfies ClientMessage))
      }
      socket.onmessage = (event) => {
        const message = JSON.parse(String(event.data)) as ServerMessage
        if (message.t === 'view') {
          setView(message)
          setError(null)
        } else if (message.t === 'error') {
          setError(message.message)
          stopped = true
        }
      }
      socket.onclose = () => {
        setConnected(false)
        if (stopped) return
        retry += 1
        timer = window.setTimeout(connect, Math.min(8000, 400 * 2 ** retry))
      }
    }
    connect()
    return () => {
      stopped = true
      window.clearTimeout(timer)
      socketRef.current?.close()
    }
  }, [code])

  const send: Send = (message) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) socketRef.current.send(JSON.stringify(message))
  }
  return { view, error, connected, send }
}

// ---------- screens

function Waiting({ title, text, emoji }: { title: string; text?: string; emoji?: string }) {
  return (
    <div className="ph-center">
      {emoji ? <div className="ph-emoji">{emoji}</div> : null}
      <h2>{title}</h2>
      {text ? <p className="ph-muted">{text}</p> : null}
    </div>
  )
}

function Accepted({ mine }: { mine: TeamPrivate | null }) {
  return mine?.value !== undefined ? <p className="ph-accepted">✓ Ведучий отримав відповідь — можна змінити</p> : null
}

function OptionsScreen({ screen, mine, submit }: { screen: Extract<PhoneScreen, { kind: 'options' }>; mine: TeamPrivate | null; submit: (s: Submission) => void }) {
  const chosen = mine?.value !== undefined ? Number(mine.value) : null
  return (
    <div className="ph-stack">
      <p className="ph-prompt">{screen.prompt}</p>
      <div className="ph-options">
        {screen.options.map((option, index) => (
          <button
            key={index}
            type="button"
            className={chosen === index ? 'ph-option is-chosen' : 'ph-option'}
            style={{ '--option': OPTION_COLORS[index % OPTION_COLORS.length] } as CSSProperties}
            onClick={() => submit({ kind: 'option', value: index })}
          >
            <span className="ph-letter">{optionLetter(index)}</span>
            {option}
          </button>
        ))}
      </div>
      <Accepted mine={mine} />
    </div>
  )
}

function TextScreen({
  prompt,
  placeholder,
  mine,
  inputMode,
  unit,
  onSend,
  secret,
  locked = false,
}: {
  prompt: string
  placeholder: string
  mine: TeamPrivate | null
  inputMode?: 'decimal' | 'numeric'
  unit?: string
  onSend: (value: string) => void
  secret?: boolean
  locked?: boolean
}) {
  const [value, setValue] = useState('')
  return (
    <form
      className="ph-stack"
      onSubmit={(event) => {
        event.preventDefault()
        if (!locked && value.trim()) onSend(value.trim())
      }}
    >
      <p className="ph-prompt">{prompt}</p>
      <div className="ph-input-row">
        <input
          className={secret ? 'ph-input is-secret' : 'ph-input'}
          value={value}
          disabled={locked}
          inputMode={inputMode}
          autoComplete="off"
          placeholder={placeholder}
          onChange={(event) => setValue(event.target.value)}
        />
        {unit ? <span className="ph-unit">{unit}</span> : null}
      </div>
      <button type="submit" className="ph-btn" disabled={locked || !value.trim()}>
        Надіслати
      </button>
      {mine?.value !== undefined ? (
        <p className="ph-accepted">
          ✓ Отримано: «{secret ? '•••' : mine.value}»{unit ? ` ${unit}` : ''}{locked ? ' · відповідь зафіксована, змінити не можна' : ''}
        </p>
      ) : null}
    </form>
  )
}

function ListAnswerScreen({
  prompt,
  placeholder,
  mine,
  onSend,
  active,
}: {
  prompt: string
  placeholder: string
  mine: TeamPrivate | null
  onSend: (value: string) => void
  active: boolean
}) {
  const [value, setValue] = useState(mine?.value ?? '')
  const answers = mine?.answers ?? []
  return (
    <div className="ph-stack">
      <p className="ph-prompt">{prompt}</p>
      {!active ? <p className="ph-waiting">Завдання почнеться після сигналу ведучого.</p> : (
        <>
          <p className="ph-muted">Введіть варіант і натисніть Enter або кнопку. Кожне слово зафіксується окремо.</p>
          <form onSubmit={(event) => {
            event.preventDefault()
            if (!value.trim()) return
            onSend(value.trim())
            setValue('')
          }}>
            <div className="ph-input-row">
              <input
                className="ph-input"
                value={value}
                maxLength={100}
                autoComplete="off"
                placeholder={placeholder}
                onChange={(event) => setValue(event.target.value)}
              />
            </div>
            <button type="submit" className="ph-btn" disabled={!value.trim()}>Додати варіант</button>
          </form>
          <section className="ph-list-answers" aria-label="Надіслані варіанти">
            <strong>Зафіксовано: {answers.length}</strong>
            {answers.map((answer, index) => <div className="ph-list-answer" key={`${index}:${answer}`}>{answer}</div>)}
          </section>
        </>
      )}
    </div>
  )
}

function DrawPad({ word, submit }: { word: string; submit: (s: Submission) => void }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [color, setColor] = useState('#111111')
  const [size, setSize] = useState(6)
  const last = useRef<{ x: number; y: number } | null>(null)
  const sentAt = useRef(0)
  const pending = useRef<number | undefined>(undefined)

  useEffect(() => {
    const context = canvasRef.current?.getContext('2d')
    if (!context) return
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, 480, 480)
  }, [])

  // Sends at most ~3 frames per second; JPEG keeps each frame small.
  const publish = () => {
    window.clearTimeout(pending.current)
    const wait = Math.max(0, 350 - (Date.now() - sentAt.current))
    pending.current = window.setTimeout(() => {
      sentAt.current = Date.now()
      const data = canvasRef.current?.toDataURL('image/jpeg', 0.6)
      if (data) submit({ kind: 'drawing', value: data })
    }, wait)
  }

  const point = (event: PointerEvent<HTMLCanvasElement>) => {
    const rect = event.currentTarget.getBoundingClientRect()
    return { x: ((event.clientX - rect.left) / rect.width) * 480, y: ((event.clientY - rect.top) / rect.height) * 480 }
  }

  const line = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const context = canvasRef.current?.getContext('2d')
    if (!context) return
    context.strokeStyle = color
    context.lineWidth = size
    context.lineCap = 'round'
    context.lineJoin = 'round'
    context.beginPath()
    context.moveTo(from.x, from.y)
    context.lineTo(to.x, to.y)
    context.stroke()
  }

  const clear = () => {
    const context = canvasRef.current?.getContext('2d')
    if (!context) return
    context.fillStyle = '#ffffff'
    context.fillRect(0, 0, 480, 480)
    publish()
  }

  return (
    <div className="ph-stack">
      <div className="ph-word">
        Малюйте: <strong>{word}</strong>
      </div>
      <canvas
        ref={canvasRef}
        width={480}
        height={480}
        className="ph-canvas"
        onPointerDown={(event) => {
          event.currentTarget.setPointerCapture(event.pointerId)
          last.current = point(event)
          line(last.current, last.current)
        }}
        onPointerMove={(event) => {
          if (!last.current) return
          const next = point(event)
          line(last.current, next)
          last.current = next
          publish()
        }}
        onPointerUp={() => {
          last.current = null
          publish()
        }}
      />
      <div className="ph-tools">
        {['#111111', '#e5484d', '#3e63dd', '#30a46c', '#e5a000', '#8e4ec6'].map((swatch) => (
          <button
            key={swatch}
            type="button"
            aria-label={swatch}
            className={swatch === color ? 'ph-swatch is-active' : 'ph-swatch'}
            style={{ background: swatch }}
            onClick={() => setColor(swatch)}
          />
        ))}
        <button type="button" className={color === '#ffffff' ? 'ph-tool is-active' : 'ph-tool'} onClick={() => setColor('#ffffff')}>
          Гумка
        </button>
        <button type="button" className="ph-tool" onClick={() => setSize((value) => (value >= 18 ? 4 : value + 7))}>
          Пензель {size}
        </button>
        <button type="button" className="ph-tool" onClick={clear}>
          Очистити
        </button>
      </div>
    </div>
  )
}

function ScreenView({ view, send }: { view: View; send: Send }) {
  const { screen, mine, teamId } = view
  if (!screen) return <Waiting title="Чекаємо на ведучого" emoji="🎮" />
  const submit = (qid: string) => (submission: Submission) => send({ t: 'player:submit', qid, submission })

  if (mine?.blocked && screen.kind !== 'reveal' && screen.kind !== 'lobby') {
    return <Waiting title={mine.blocked} text="Слідкуйте за екраном — ваша черга скоро" emoji="⏳" />
  }

  switch (screen.kind) {
    case 'lobby':
      return <Waiting title={screen.title} text={screen.text} emoji={screen.emoji} />
    case 'reveal': {
      const delta = mine?.delta ?? 0
      return (
        <div className="ph-center">
          <span className="ph-kicker">{screen.title}</span>
          <h2 className="ph-answer">{screen.text}</h2>
          {screen.explanation ? <p className="ph-explanation">{screen.explanation}</p> : null}
          {delta ? <div className={delta > 0 ? 'ph-delta is-plus' : 'ph-delta is-minus'}>{formatSigned(delta)}</div> : null}
        </div>
      )
    }
    case 'options':
      return <OptionsScreen key={screen.qid} screen={screen} mine={mine} submit={submit(screen.qid)} />
    case 'text':
      return (
        <TextScreen
          key={screen.qid}
          prompt={screen.prompt}
          placeholder={screen.placeholder}
          mine={mine}
          locked={mine?.locked}
          onSend={(value) => submit(screen.qid)({ kind: 'text', value })}
        />
      )
    case 'list':
      return (
        <ListAnswerScreen
          key={screen.qid}
          prompt={screen.prompt}
          placeholder={screen.placeholder}
          mine={mine}
          active={screen.active}
          onSend={(value) => submit(screen.qid)({ kind: 'text', value })}
        />
      )
    case 'number':
      return (
        <TextScreen
          key={screen.qid}
          prompt={screen.prompt}
          placeholder="Число"
          inputMode="decimal"
          unit={screen.unit}
          mine={mine}
          onSend={(value) => submit(screen.qid)({ kind: 'number', value: Number(value.replace(/\s/g, '').replace(',', '.')) })}
        />
      )
    case 'bet':
      return (
        <div className="ph-stack" key={screen.qid}>
          <TextScreen
            prompt={screen.prompt}
            placeholder={mine?.maxBet ? `до ${formatNumber(mine.maxBet)}` : 'Немає балів для ставки'}
            inputMode="numeric"
            secret={screen.secret}
            mine={mine}
            onSend={(value) => submit(screen.qid)({ kind: 'bet', value: Number(value.replace(/\D/g, '')) || 0 })}
          />
          {mine?.maxBet ? (
            <button type="button" className="ph-btn ph-btn-ghost" onClick={() => submit(screen.qid)({ kind: 'bet', value: mine.maxBet ?? 0 })}>
              Ва-банк: {formatNumber(mine.maxBet)}
            </button>
          ) : null}
        </div>
      )
    case 'draw':
      return screen.drawerId === teamId && mine?.word ? (
        <DrawPad key={screen.qid} word={mine.word} submit={submit(screen.qid)} />
      ) : (
        <TextScreen
          key={screen.qid}
          prompt={`🎨 Малює «${view.teams.find((team) => team.id === screen.drawerId)?.name ?? '…'}». Що це?`}
          placeholder="Ваша здогадка"
          mine={mine}
          onSend={(value) => submit(screen.qid)({ kind: 'text', value })}
        />
      )
    case 'buzz':
      return (
        <div className="ph-stack ph-buzz-wrap" key={screen.qid}>
          <p className="ph-prompt">{screen.prompt}</p>
          {mine?.buzzPlace ? null : <div className="ph-buzz-banner">Натискай!</div>}
          <button
            type="button"
            className={mine?.buzzPlace ? 'ph-buzz is-pressed' : 'ph-buzz'}
            disabled={Boolean(mine?.buzzPlace)}
            onClick={() => {
              navigator.vibrate?.(60)
              play('buzz')
              submit(screen.qid)({ kind: 'buzz' })
            }}
          >
            {mine?.buzzPlace ? `#${mine.buzzPlace}` : 'Я ЗНАЮ!'}
          </button>
          {mine?.buzzPlace ? (
            <p className="ph-muted">{mine.buzzPlace === 1 ? 'Ви перші! Відповідайте вголос' : `Ви ${mine.buzzPlace}-і в черзі`}</p>
          ) : null}
        </div>
      )
  }
}

export function PhoneApp({ initialCode }: { initialCode: string }) {
  const [code, setCode] = useState<string | null>(initialCode || null)
  const [draft, setDraft] = useState(initialCode)
  const { view, error, connected, send } = useRoomClient(code)
  const team = view?.teams.find((item) => item.id === view.teamId)

  if (!code || error) {
    return (
      <main className="ph">
        <form
          className="ph-center ph-join"
          onSubmit={(event) => {
            event.preventDefault()
            setCode(draft.trim().toUpperCase())
          }}
        >
          <div className="ph-logo">QUIZZ<br />FIGHTER</div>
          <h2>Вхід для капітана</h2>
          {error ? <p className="ph-error">{error}</p> : null}
          <input
            className="ph-input ph-code"
            value={draft}
            maxLength={4}
            autoCapitalize="characters"
            placeholder="КОД"
            onChange={(event) => setDraft(event.target.value.toUpperCase())}
          />
          <button type="submit" className="ph-btn" disabled={draft.trim().length !== 4}>
            Увійти
          </button>
        </form>
      </main>
    )
  }

  if (!view) {
    return (
      <main className="ph">
        <Waiting title="Підключаємось…" emoji="📡" />
      </main>
    )
  }

  if (!team) {
    return (
      <main className="ph">
        <div className="ph-stack">
          <div className="ph-logo ph-logo-sm">QUIZZ FIGHTER</div>
          <h2 className="ph-title">Оберіть свою команду</h2>
          {view.teams.length ? (
            <div className="ph-options">
              {view.teams.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="ph-team"
                  style={{ '--team': item.color } as CSSProperties}
                  onClick={() => send({ t: 'player:seat', teamId: item.id })}
                >
                  {item.name}
                  {view.taken.includes(item.id) ? <small>капітан уже є · замінити</small> : null}
                </button>
              ))}
            </div>
          ) : (
            <Waiting title="Ведучий ще не обрав команди" emoji="⏳" />
          )}
        </div>
      </main>
    )
  }

  return (
    <main className="ph" style={{ '--team': team.color } as CSSProperties}>
      <header className="ph-bar">
        <span className="ph-team-name">{team.name}</span>
        <span className={connected && view.hostOnline ? 'ph-dot is-on' : 'ph-dot'} title={view.hostOnline ? 'На зв’язку' : 'Ведучий офлайн'} />
        <button type="button" className="ph-link" onClick={() => send({ t: 'player:seat', teamId: null })}>
          Змінити
        </button>
      </header>
      <section className="ph-body">
        <ScreenView view={view} send={send} />
      </section>
    </main>
  )
}
