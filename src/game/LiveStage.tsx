import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Arena } from '../components/Arena'
import { Icon } from '../components/Icon'
import { ModuleIntro } from '../components/ModuleIntro'
import { ConnectPanel } from '../live/ConnectPanel'
import { applySubmission, phoneSync, type PhoneContext } from '../live/phone'
import { useRoom } from '../live/room'
import { Ranking } from '../components/Ranking'
import { IconButton } from '../components/ui'
import { teamScores } from '../data'
import { useHotkeys } from '../hooks'
import { MECHANICS, WRITTEN_ANSWER_MECHANICS, illustrationVisible, questionDeltas, rotatesTeams } from '../mechanics'
import { isMuted, onMuteChange, play, setMuted, startMusic, stopMusic } from '../sound'
import type { GameSession, Project, QuestionState } from '../types'
import { STAGES, type StageControls, type StageProps } from './stages'
import { hasWrittenAnswers } from './stages/controls'
import { AwardPanel, WrittenAnswers } from './stages/shared'
import { formatNumber, formatSigned } from '../format'

function Timer({
  seconds,
  stopped,
  label = 'Time',
  onExpire,
}: {
  seconds: number
  stopped: boolean
  label?: string
  onExpire?: () => void
}) {
  const [left, setLeft] = useState(seconds)
  const [paused, setPaused] = useState(false)
  const running = !stopped && !paused && left > 0

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => setLeft((value) => Math.max(0, value - 1)), 1000)
    return () => window.clearInterval(id)
  }, [running])

  useHotkeys(
    useCallback((event: KeyboardEvent) => {
      if (event.key.toLowerCase() === 't' || event.key.toLowerCase() === 'е') setPaused((value) => !value)
    }, []),
  )

  // 16-bit countdown music while the clock runs; it speeds up for the last ten seconds.
  const urgent = left <= 10
  useEffect(() => {
    if (!running) return
    startMusic(urgent)
    return () => stopMusic()
  }, [running, urgent])

  const lastLeft = useRef(left)
  const expire = useRef(onExpire)
  useEffect(() => {
    expire.current = onExpire
  })
  useEffect(() => {
    if (left === lastLeft.current) return
    const counting = left < lastLeft.current
    lastLeft.current = left
    if (!counting) return
    if (left === 0) {
      play('timeUp')
      expire.current?.()
    } else if (left <= 5) play('tick')
  }, [left])

  const progress = seconds ? left / seconds : 0
  const state = left === 0 ? 'is-over' : left <= 5 ? 'is-low' : ''

  return (
    <button
      type="button"
      className={`timer ${state}`}
      data-label={label}
      style={{ '--progress': progress } as CSSProperties}
      onClick={() => (left === 0 ? setLeft(seconds) : setPaused((value) => !value))}
      aria-label={left === 0 ? 'Час вийшов. Перезапустити таймер' : paused ? 'Продовжити таймер' : 'Пауза таймера'}
      title="T — пауза"
    >
      <svg viewBox="0 0 36 36" aria-hidden="true">
        <circle cx="18" cy="18" r="16" className="timer-track" />
        <circle cx="18" cy="18" r="16" className="timer-bar" pathLength={1} />
      </svg>
      <span className="timer-value">{left === 0 ? <Icon name="restart" size={16} /> : left}</span>
      {paused && left > 0 ? <span className="timer-paused">пауза</span> : null}
    </button>
  )
}

const NO_CONTROLS: StageControls = { primary: null, chip: null, timer: false }

/** After the reveal these mechanics show an explicit "who gets the points" panel for the host. */
const AWARD_PANEL_MECHANICS = ['music', 'video', 'clues', 'pixel', 'draw']

export function LiveStage({
  project,
  session,
  setSession,
  onExit,
}: {
  project: Project
  session: GameSession
  setSession: (update: (session: GameSession) => GameSession) => void
  onExit: () => void
}) {
  const [showHelp, setShowHelp] = useState(false)
  const [showBoard, setShowBoard] = useState(false)
  const [muted, setMutedState] = useState(isMuted)
  useEffect(() => onMuteChange(setMutedState), [])
  const steps = session.steps.filter((step) =>
    step.kind === 'intro'
      ? project.modules.some((module) => module.id === step.moduleId)
      : project.questions.some((question) => question.id === step.questionId),
  )
  const index = Math.min(session.index, steps.length - 1)
  const step = steps[index]
  const module = project.modules.find((item) => item.id === step?.moduleId)
  const question = step?.kind === 'question' ? project.questions.find((item) => item.id === step.questionId) : undefined
  const teams = session.teamIds.flatMap((id) => project.teams.filter((team) => team.id === id))
  const isLast = index >= steps.length - 1

  const questionState: QuestionState = question ? (session.states[question.id] ?? {}) : {}
  const scores = teamScores(session, project)
  const deltas = module && question ? questionDeltas(module, question, questionState, session.teamIds) : {}
  const scoresBefore = Object.fromEntries(teams.map((team) => [team.id, (scores[team.id] ?? 0) - (deltas[team.id] ?? 0)]))

  const roundNumber = steps.slice(0, index + 1).filter((item) => item.kind === 'intro').length
  const leader = Math.max(0, ...teams.map((team) => scores[team.id] ?? 0))
  // Health bar: share of the leader's score; before anyone scores everybody starts full, like round one.
  const moduleQuestionSteps = steps.filter((item) => item.kind === 'question' && item.moduleId === module?.id)
  const positionInModule = moduleQuestionSteps.findIndex((item) => item === step)
  // Drawing and headlines always go one team per question, whatever the module's answer mode.
  const rotates = module ? rotatesTeams(module) : false
  const turnTeam = rotates && question && teams.length ? teams[positionInModule % teams.length] : null

  const stageProps: StageProps | null =
    module && question
      ? {
          module,
          question,
          state: questionState,
          teams,
          scoresBefore,
          turnTeam,
          update: (update) =>
            setSession((current) => ({
              ...current,
              states: { ...current.states, [question.id]: update(current.states[question.id] ?? {}) },
            })),
        }
      : null
  const stage = module ? STAGES[module.mechanic] : null
  const controls = stage && stageProps ? stage.controls(stageProps) : NO_CONTROLS

  // ---- captains' phones: publish the current screen, take answers in
  const room = useRoom()
  const [showPhones, setShowPhones] = useState(false)
  const phoneContext: PhoneContext | null = module
    ? {
        module,
        question: question ?? null,
        state: questionState,
        teams,
        scoresBefore,
        deltas,
        turnTeam,
        drawer: module.mechanic === 'draw' ? turnTeam : null,
      }
    : null
  const sync = phoneSync(phoneContext, teams)
  const answered = new Set(
    Object.entries(sync.byTeam)
      .filter(([, mine]) => mine.value !== undefined || mine.buzzPlace !== undefined)
      .map(([teamId]) => teamId),
  )
  if (questionState.drawing && turnTeam) answered.add(turnTeam.id)

  // ---- sound: compare this render with the previous one and play what changed
  const positive = Object.values(deltas).reduce((sum, value) => sum + Math.max(0, value), 0)
  const sound = {
    index,
    kind: step?.kind,
    picked: questionState.picked,
    revealed: Boolean(questionState.revealed),
    phase: questionState.phase,
    positive,
    buzzes: questionState.buzzes?.length ?? 0,
    answered: answered.size,
  }
  const lastSound = useRef<typeof sound | null>(null)
  useEffect(() => {
    const before = lastSound.current
    lastSound.current = sound
    if (!before) return
    if (before.index !== sound.index) {
      play(sound.kind === 'intro' ? 'round' : 'step')
      return
    }
    if (!before.revealed && sound.revealed) {
      if (sound.positive > 0) play('correct')
      else if (sound.picked !== undefined) play('wrong')
      else play('reveal')
      return
    }
    if (sound.phase === 'answers' && before.phase !== 'answers') play('reveal')
    if (sound.picked !== undefined && sound.picked !== before.picked) play('select')
    if (sound.positive > before.positive) play('coin')
    if (sound.buzzes > before.buzzes) play('buzz')
    else if (sound.answered > before.answered) play('answer')
  })
  useEffect(() => () => stopMusic(), [])

  const roomSync = room?.sync
  useEffect(() => {
    roomSync?.(sync)
  })

  const latest = useRef({ phoneContext, setSession })
  useEffect(() => {
    latest.current = { phoneContext, setSession }
  })
  const subscribe = room?.onSubmit
  useEffect(
    () =>
      subscribe?.((teamId, qid, submission, at) => {
        const { phoneContext: context, setSession: write } = latest.current
        if (!context?.question || context.question.id !== qid) return
        write((current) => ({
          ...current,
          states: { ...current.states, [qid]: applySubmission(context, current.states[qid] ?? {}, teamId, submission, at) },
        }))
      }),
    [subscribe],
  )

  const next = () =>
    setSession((current) => (isLast ? { ...current, finished: true } : { ...current, index: index + 1 }))
  const prev = () => index > 0 && setSession((current) => ({ ...current, index: index - 1 }))
  const primary = () => (controls.primary ? controls.primary.run() : next())

  useHotkeys((event) => {
    // While the scoreboard is up, the usual "advance" keys just close it.
    if (showBoard && [' ', 'Enter', 'Escape'].includes(event.key)) {
      event.preventDefault()
      setShowBoard(false)
      return
    }
    // event.code keeps letter shortcuts working on the Ukrainian layout too.
    if (event.code === 'KeyM') {
      setMuted(!isMuted())
      return
    }
    if (event.code === 'KeyS') {
      setShowBoard((value) => !value)
      return
    }
    const letter = /^Key([A-F])$/.exec(event.code)?.[1]
    if (letter && controls.pick) {
      controls.pick(letter.charCodeAt(0) - 65)
      return
    }
    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault()
      primary()
    } else if (event.key === 'ArrowRight') next()
    else if (event.key === 'ArrowLeft') prev()
    else if (event.key === '?') setShowHelp((value) => !value)
    else if (event.key === 'Escape') setShowHelp(false)
    else if (/^[1-9]$/.test(event.key) && controls.chip) {
      const team = teams[Number(event.key) - 1]
      if (team) controls.chip.toggle(team)
    }
  })

  const toggleFullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen()
    else void document.documentElement.requestFullscreen?.()
  }

  if (!step || !module) {
    return (
      <div className="stage stage-empty">
        <p>Питання цієї гри були видалені.</p>
        <button type="button" className="btn btn-primary" onClick={onExit}>
          Повернутись
        </button>
      </div>
    )
  }

  const meta = MECHANICS[module.mechanic]
  const Body = stage?.Body
  const timerSeconds = controls.timerSeconds ?? question?.timeLimit ?? 0
  const hudLeft = teams.slice(0, Math.ceil(teams.length / 2))
  const hudRight = teams.slice(Math.ceil(teams.length / 2))

  const renderFighter = (team: (typeof teams)[number], mirrored: boolean) => {
    const teamIndex = teams.indexOf(team)
    const delta = deltas[team.id] ?? 0
    const chip = controls.chip
    const active = chip?.active(team) ?? false
    const className = [
      'score-chip',
      mirrored ? 'is-mirrored' : '',
      active ? 'is-awarded' : '',
      turnTeam?.id === team.id ? 'is-turn' : '',
      teams.length > 2 ? 'is-compact' : '',
    ].join(' ')
    const style = { '--team': team.color, '--hp': leader > 0 ? Math.max(0, scores[team.id] ?? 0) / leader : 1 } as CSSProperties
    const content = (
      <>
        <span className="fighter-row">
          <span className="score-key">{teamIndex + 1}</span>
          <span className="score-name">{team.name}</span>
          {room?.enabled ? (
            <span className="score-flags">
              {answered.has(team.id) ? (
                <span className="flag-answered" title="Відповідь отримано">
                  <Icon name="check" size={10} />
                </span>
              ) : null}
              <span className={room.seats[team.id] ? 'flag-phone is-on' : 'flag-phone'} title={room.seats[team.id] ? 'Капітан на зв’язку' : 'Капітан не підключений'} />
            </span>
          ) : null}
          {delta ? (
            <span className={delta > 0 ? 'score-delta delta-plus' : 'score-delta delta-minus'}>
              {formatSigned(delta)}
            </span>
          ) : chip ? (
            <span className="score-delta">{chip.label(team)}</span>
          ) : null}
          <span className="score-value">{formatNumber(scores[team.id] ?? 0)}</span>
        </span>
        <span className="hp-bar" aria-hidden="true">
          <span className="hp-fill" />
        </span>
      </>
    )
    return chip ? (
      <button
        key={team.id}
        type="button"
        aria-pressed={active}
        className={className}
        style={style}
        onClick={() => chip.toggle(team)}
        title={`${teamIndex + 1} — ${chip.label(team)}`}
      >
        {content}
      </button>
    ) : (
      <div key={team.id} className={className} style={style}>
        {content}
      </div>
    )
  }

  return (
    <div className="stage" style={{ '--module': module.color } as CSSProperties}>
      <Arena />
      <header className="stage-bar">
        <button type="button" className="btn btn-ghost" onClick={onExit}>
          <Icon name="back" size={16} /> Пауза
        </button>

        <div className="stage-progress">
          <div className="stage-progress-text">
            <span className="round-chip" style={{ '--chip': module.color } as CSSProperties}>
              {meta.emoji} {module.name}
            </span>
            {question ? (
              <span>
                Питання <strong>{positionInModule + 1}</strong> з {moduleQuestionSteps.length}
              </span>
            ) : (
              <span className="muted">Новий модуль</span>
            )}
          </div>
          <div className="progress-track" aria-hidden="true">
            <div className="progress-fill" style={{ width: `${((index + 1) / steps.length) * 100}%` }} />
          </div>
        </div>

        <div className="stage-tools">
          {room?.enabled ? (
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowPhones(true)}>
              <Icon name="phone" size={14} /> {teams.filter((team) => room.seats[team.id]).length}/{teams.length}
            </button>
          ) : (
            <IconButton icon="phone" label="Підключити телефони" onClick={() => setShowPhones(true)} />
          )}
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setShowBoard(true)} title="S">
            <Icon name="trophy" size={14} /> Табло
          </button>
          <IconButton icon={muted ? 'mute' : 'volume'} label={muted ? 'Увімкнути звук (M)' : 'Вимкнути звук (M)'} onClick={() => setMuted(!muted)} />
          <IconButton icon="keyboard" label="Гарячі клавіші (?)" onClick={() => setShowHelp((value) => !value)} />
          <IconButton icon="maximize" label="На весь екран" onClick={toggleFullscreen} />
        </div>
      </header>

      <div className="fight-hud" aria-label="Рахунок команд">
        <div className="hud-side hud-left">{hudLeft.map((team) => renderFighter(team, false))}</div>
        <div className="hud-center">
          {question && timerSeconds > 0 && controls.timer ? (
            <Timer
              key={`${question.id}-${questionState.phase ?? ''}`}
              seconds={timerSeconds}
              stopped={false}
              label={controls.timerLabel}
              onExpire={controls.onTimerEnd}
            />
          ) : (
            <div className="hud-round">
              <span>Раунд</span>
              <strong>{roundNumber}</strong>
            </div>
          )}
        </div>
        <div className="hud-side hud-right">{hudRight.map((team) => renderFighter(team, true))}</div>
      </div>

      <main className="stage-main">
        <div className="stage-question">
          {turnTeam ? (
            <div className="turn-banner" style={{ '--team': turnTeam.color } as CSSProperties}>
              {module.mechanic === 'draw' ? 'Малює' : module.mechanic === 'headline' ? 'Розгадує' : 'Відповідає'} <strong>{turnTeam.name}</strong>
            </div>
          ) : null}
          {step.kind === 'intro' ? (
            <ModuleIntro module={module} questionCount={moduleQuestionSteps.length} variant="stage" round={roundNumber} />
          ) : Body && stageProps ? (
            <>
              {question?.image && illustrationVisible(module.mechanic, Boolean(questionState.revealed)) ? (
                <div className="media-frame question-illustration">
                  <img src={question.image} alt="" />
                </div>
              ) : null}
              <Body {...stageProps} />
            </>
          ) : null}
          {question && WRITTEN_ANSWER_MECHANICS.includes(module.mechanic) && (questionState.phase === 'answers' || questionState.revealed) && hasWrittenAnswers(questionState) ? (
            <WrittenAnswers
              teams={teams}
              texts={questionState.texts ?? {}}
              awards={questionState.awards ?? {}}
              revealed={Boolean(questionState.revealed)}
              stepLabel={
                module.mechanic === 'draw'
                  ? undefined
                  : (teamId) => {
                      const at = questionState.textSteps?.[teamId]
                      const unit = module.mechanic === 'pixel' ? 'крок' : module.mechanic === 'clues' ? 'опис' : 'фрагмент'
                      return at === undefined ? null : `${unit} ${at + 1}`
                    }
              }
            />
          ) : null}
        </div>
      </main>

      <footer className="stage-footer">
        {/* After the reveal the host picks who scored — in the footer, so it never pushes the answer off screen. */}
        {question && questionState.revealed && controls.chip && AWARD_PANEL_MECHANICS.includes(module.mechanic) ? (
          <AwardPanel teams={teams} chip={controls.chip} />
        ) : null}
        <div className="stage-nav">
          <IconButton icon="left" label="Назад (←)" disabled={index === 0} onClick={prev} size={20} />
          {controls.secondary ? (
            <button type="button" className="btn btn-secondary btn-lg" onClick={controls.secondary.run}>
              <Icon name={controls.secondary.icon} size={18} /> {controls.secondary.label}
            </button>
          ) : null}
          {controls.primary ? (
            <>
              <button type="button" className="btn btn-primary btn-lg stage-primary" onClick={controls.primary.run}>
                <Icon name={controls.primary.icon} size={18} /> {controls.primary.label}
              </button>
              <IconButton icon="right" label="Пропустити (→)" onClick={next} size={20} />
            </>
          ) : (
            <button type="button" className="btn btn-primary btn-lg stage-primary" onClick={next}>
              {isLast ? 'Підсумки' : step.kind === 'intro' ? 'Почати' : 'Далі'}{' '}
              <Icon name={isLast ? 'trophy' : 'right'} size={18} />
            </button>
          )}
        </div>
      </footer>

      {showBoard ? (
        <div className="board-backdrop" onClick={() => setShowBoard(false)}>
          <div
            className="board-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Табло"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="board-head">
              <div>
                <span className="module-intro-kicker">{meta.emoji} {module.name}</span>
                <h2>Табло</h2>
              </div>
              <IconButton icon="x" label="Закрити (Esc)" onClick={() => setShowBoard(false)} />
            </div>
            <Ranking teams={teams} scores={scores} deltas={deltas} />
            <p className="field-hint center">
              Пробіл або Esc — закрити · {index + 1} з {steps.length} кроків гри
            </p>
          </div>
        </div>
      ) : null}

      {showPhones ? (
        <div className="board-backdrop" onClick={() => setShowPhones(false)}>
          <div className="board-dialog" role="dialog" aria-modal="true" aria-label="Телефони" onClick={(event) => event.stopPropagation()}>
            <div className="board-head">
              <h2>Телефони капітанів</h2>
              <IconButton icon="x" label="Закрити" onClick={() => setShowPhones(false)} />
            </div>
            <ConnectPanel teams={teams} />
          </div>
        </div>
      ) : null}

      {showHelp ? (
        <div className="hotkeys-popover" role="dialog" aria-label="Гарячі клавіші">
          <div className="panel-head">
            <strong>Гарячі клавіші</strong>
            <IconButton icon="x" label="Закрити" onClick={() => setShowHelp(false)} />
          </div>
          <dl>
            <dt>
              <kbd>Пробіл</kbd>
            </dt>
            <dd>Головна дія / далі</dd>
            <dt>
              <kbd>←</kbd> <kbd>→</kbd>
            </dt>
            <dd>Назад / пропустити</dd>
            <dt>
              <kbd>1</kbd>–<kbd>9</kbd>
            </dt>
            <dd>Дія для команди (бали, «вірно», вгадане слово)</dd>
            <dt>
              <kbd>A</kbd>–<kbd>F</kbd>
            </dt>
            <dd>Зафіксувати варіант відповіді</dd>
            <dt>
              <kbd>S</kbd>
            </dt>
            <dd>Табло</dd>
            <dt>
              <kbd>T</kbd>
            </dt>
            <dd>Пауза таймера</dd>
            <dt>
              <kbd>M</kbd>
            </dt>
            <dd>Звук увімк. / вимк.</dd>
          </dl>
        </div>
      ) : null}
    </div>
  )
}
