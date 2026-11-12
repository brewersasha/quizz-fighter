import { useCallback, useEffect, useRef, useState } from 'react'
import './App.css'
import './mechanics.css'
import './arcade.css'
import './neon.css'
import { Icon, type IconName } from './components/Icon'
import { IconButton } from './components/ui'
import { migrateProject, seedProject } from './data'
import { BuilderPanel, type Selection } from './editor/BuilderPanel'
import { TeamsPanel } from './editor/TeamsPanel'
import { GameSetup } from './game/GameSetup'
import { HomePage } from './home/HomePage'
import { LiveStage } from './game/LiveStage'
import { Results } from './game/Results'
import { ToastContext, usePersistentState, useToasts } from './hooks'
import { useCloudProject, type CloudStatus } from './live/cloud'
import { phoneSync } from './live/phone'
import { RoomContext, useRoomConnection } from './live/room'
import type { GameSession, Project, SetProject } from './types'

type View = 'home' | 'builder' | 'teams' | 'play'

const CLOUD_LABELS: Record<CloudStatus, string> = {
  loading: 'Завантаження гри з сервера…',
  saving: 'Зберігаю на сервері…',
  saved: 'Збережено на сервері',
  offline: 'Сервер недоступний — зміни збережено в браузері, повторю спробу. Натисніть, щоб спробувати зараз',
  error: 'Не вдалося зв’язатися з сервером. Натисніть, щоб спробувати ще раз',
}
type Theme = 'light' | 'dark'

const TABS: { key: Exclude<View, 'play'>; label: string; icon: IconName }[] = [
  { key: 'home', label: 'Головна', icon: 'home' },
  { key: 'builder', label: 'Конструктор', icon: 'layers' },
  { key: 'teams', label: 'Команди', icon: 'users' },
]

const parseView = (value: unknown): View | null =>
  value === 'home' || value === 'builder' || value === 'teams' || value === 'play' ? value : null

const parseSession = (value: unknown): GameSession | null =>
  value && typeof value === 'object' && Array.isArray((value as GameSession).steps) ? (value as GameSession) : null

function App() {
  const [project, setProjectState] = usePersistentState<Project>('trivia-builder:project', seedProject, migrateProject)
  const [session, setSession] = usePersistentState<GameSession | null>('trivia-builder:session', null, parseSession)
  const [view, setView] = usePersistentState<View>('trivia-builder:view', 'home', parseView)
  const [scenarioId, setScenarioId] = usePersistentState('trivia-builder:scenario', project.scenarios[0]?.id ?? '')
  const [selection, setSelection] = useState<Selection>(null)
  const [isLive, setIsLive] = useState(false)
  const [theme, setTheme] = usePersistentState<Theme>('trivia-builder:theme', 'dark')
  const { toasts, notify, dismiss } = useToasts()
  const room = useRoomConnection()
  const isPlaying = view === 'play' && Boolean(session) && isLive && !session?.finished

  // Outside the live screen phones show a lobby with the game's teams, so captains can take their seats early.
  const lobbyTeams = session ? project.teams.filter((team) => session.teamIds.includes(team.id)) : project.teams
  const roomSync = room.sync
  useEffect(() => {
    if (!isPlaying) roomSync(phoneSync(null, lobbyTeams))
  })
  const fileInput = useRef<HTMLInputElement>(null)

  const setProject: SetProject = (update) => setProjectState((current) => update(current))

  const replaceProject = useCallback(
    (next: Project) => {
      setProjectState(next)
      setScenarioId((current) => (next.scenarios.some((scenario) => scenario.id === current) ? current : (next.scenarios[0]?.id ?? '')))
    },
    [setProjectState, setScenarioId],
  )
  const cloud = useCloudProject({ project, replaceProject, notify, paused: isPlaying })

  useEffect(() => {
    document.documentElement.dataset.theme = theme
  }, [theme])

  useEffect(() => {
    let warned = 0
    const onFull = () => {
      if (Date.now() - warned < 15_000) return
      warned = Date.now()
      notify({
        message: 'Сховище браузера заповнене — зміни можуть не зберегтися. Експортуйте гру у файл або зменште картинки.',
        tone: 'error',
      })
    }
    window.addEventListener('quizz-storage-full', onFull)
    return () => window.removeEventListener('quizz-storage-full', onFull)
  }, [notify])

  const changeScenario = (id: string) => {
    setScenarioId(id)
    setSelection(null)
  }

  const exportProject = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `quizz-fighter-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(link.href)
    notify({ message: 'Файл гри завантажено', tone: 'success' })
  }

  const importProject = async (file: File) => {
    try {
      const parsed = migrateProject(JSON.parse(await file.text()))
      if (!parsed) throw new Error('invalid')
      const snapshot = project
      setProjectState(parsed)
      setScenarioId(parsed.scenarios[0]?.id ?? '')
      setSelection(null)
      notify({
        message: `Імпортовано «${file.name}»`,
        tone: 'success',
        actionLabel: 'Скасувати',
        onAction: () => setProjectState(snapshot),
      })
    } catch {
      notify({ message: 'Не вдалося прочитати файл — це не експорт Quizz Fighter', tone: 'error' })
    }
  }

  const gameInProgress = session && !session.finished

  if (isPlaying && session) {
    return (
      <RoomContext.Provider value={room}>
        <LiveStage
          project={project}
          session={session}
          setSession={(update) => setSession((current) => (current ? update(current) : current))}
          onExit={() => setIsLive(false)}
        />
      </RoomContext.Provider>
    )
  }

  return (
    <RoomContext.Provider value={room}>
      <ToastContext.Provider value={notify}>
        <div className="app">
          <header className="topbar">
            <button type="button" className="brand" onClick={() => setView('home')} aria-label="На головну">
              <span className="brand-mark">
                👊
              </span>
              <span className="brand-name">
                Quizz <em>Fighter</em>
              </span>
            </button>

            <nav className="tabs" aria-label="Розділи">
              {TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  className={view === tab.key ? 'tab is-active' : 'tab'}
                  aria-current={view === tab.key ? 'page' : undefined}
                  onClick={() => setView(tab.key)}
                >
                  <Icon name={tab.icon} size={16} />
                  <span>{tab.label}</span>
                </button>
              ))}
            </nav>

            <div className="topbar-actions">
              <button
                type="button"
                className={`icon-btn cloud-status is-${cloud.status}`}
                aria-label={CLOUD_LABELS[cloud.status]}
                title={CLOUD_LABELS[cloud.status]}
                onClick={cloud.retry}
                disabled={cloud.status === 'saved' || cloud.status === 'loading' || cloud.status === 'saving'}
              >
                <Icon name="cloud" size={16} />
              </button>
              <IconButton icon="upload" label="Імпортувати гру з файлу" onClick={() => fileInput.current?.click()} />
              <IconButton icon="download" label="Експортувати гру у файл" onClick={exportProject} />
              <IconButton
                icon={theme === 'dark' ? 'sun' : 'moon'}
                label={theme === 'dark' ? 'Світла тема' : 'Темна тема'}
                onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
              />
              <input
                ref={fileInput}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  if (file) void importProject(file)
                  event.target.value = ''
                }}
              />
              <button
                type="button"
                className={view === 'play' ? 'btn btn-primary is-current' : 'btn btn-primary'}
                onClick={() => setView('play')}
              >
                <Icon name="play" size={14} />
                <span>{gameInProgress ? 'Повернутись до гри' : 'Грати'}</span>
              </button>
            </div>
          </header>

          <main className="app-main">
            {view === 'home' ? (
              <HomePage
                project={project}
                setProject={setProject}
                session={session}
                onPlay={(id) => {
                  setScenarioId(id)
                  setView('play')
                }}
                onEdit={(id, openSettings) => {
                  setScenarioId(id)
                  setSelection(openSettings ? { kind: 'scenario' } : null)
                  setView('builder')
                }}
                onResume={() => {
                  setView('play')
                  setIsLive(true)
                }}
                onTeams={() => setView('teams')}
              />
            ) : null}
            {view === 'builder' ? (
              <BuilderPanel
                project={project}
                setProject={setProject}
                scenarioId={scenarioId}
                onScenarioChange={changeScenario}
                selection={selection}
                onSelect={setSelection}
              />
            ) : null}
            {view === 'teams' ? <TeamsPanel project={project} setProject={setProject} /> : null}
            {view === 'play' && session?.finished ? (
              <Results
                project={project}
                session={session}
                onBack={() => {
                  setSession({ ...session, finished: false })
                  setIsLive(true)
                }}
                onNewGame={() => setSession(null)}
                onEditor={() => {
                  setSession(null)
                  setView('home')
                }}
              />
            ) : null}
            {view === 'play' && !session?.finished ? (
              <GameSetup
                project={project}
                setProject={setProject}
                scenarioId={scenarioId}
                onScenarioChange={setScenarioId}
                pausedSession={session}
                onStart={(next) => {
                  setSession(next)
                  setIsLive(true)
                }}
                onResume={() => setIsLive(true)}
                onOpenEditor={setView}
              />
            ) : null}
          </main>
        </div>

        <div className="toast-region" role="status" aria-live="polite">
          {toasts.map((toast) => (
            <div key={toast.id} className={`toast toast-${toast.tone ?? 'default'}`}>
              {toast.tone === 'success' ? <Icon name="check" size={16} /> : null}
              {toast.tone === 'error' ? <Icon name="alert" size={16} /> : null}
              <span>{toast.message}</span>
              {toast.onAction ? (
                <button
                  type="button"
                  className="toast-action"
                  onClick={() => {
                    toast.onAction?.()
                    dismiss(toast.id)
                  }}
                >
                  {toast.actionLabel}
                </button>
              ) : null}
              <IconButton icon="x" label="Закрити" onClick={() => dismiss(toast.id)} size={14} />
            </div>
          ))}
        </div>
      </ToastContext.Provider>
    </RoomContext.Provider>
  )
}

export default App
