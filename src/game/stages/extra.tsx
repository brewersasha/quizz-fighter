import { useState, type CSSProperties } from 'react'
import { Icon } from '../../components/Icon'
import { closestWinners, parseNumber } from '../../mechanics'
import { judgeBuzz } from './controls'
import { AnswerReveal, StagePrompt, TeamRows } from './shared'
import type { StageProps } from './types'
import { formatNumber } from '../../format'

const format = formatNumber

// ---------- 🎯 Ближче за всіх

export function ClosestBody({ module, question, state, update, teams }: StageProps) {
  const answer = parseNumber(question.answer)
  const unit = question.unit ? ` ${question.unit}` : ''

  if (!state.revealed) {
    return (
      <div className="stage-stack">
        <StagePrompt kicker="Назвіть число — ближче за всіх" text={question.prompt} />
        <TeamRows title="Відповіді команд" teams={teams} secret>
          {(team, hidden) => (
            <input
              className={hidden ? 'input input-narrow is-secret' : 'input input-narrow'}
              inputMode="decimal"
              autoComplete="off"
              aria-label={`Відповідь команди ${team.name}`}
              value={state.numbers?.[team.id] ?? ''}
              placeholder="0"
              onChange={(event) => {
                const value = parseNumber(event.target.value)
                update((current) => {
                  const numbers = { ...current.numbers }
                  if (Number.isFinite(value)) numbers[team.id] = value
                  else delete numbers[team.id]
                  return { ...current, numbers }
                })
              }}
            />
          )}
        </TeamRows>
      </div>
    )
  }

  const { guesses, winners } = closestWinners(answer, state, teams.map((team) => team.id))
  const values = [answer, ...guesses.map((guess) => guess.value)]
  const min = Math.min(...values)
  const max = Math.max(...values)
  const at = (value: number) => (max === min ? 50 : 4 + ((value - min) / (max - min)) * 92)
  const teamById = (id: string) => teams.find((team) => team.id === id)

  return (
    <div className="stage-stack">
      <StagePrompt text={question.prompt} />
      <AnswerReveal text={`${format(answer)}${unit}`} explanation={question.explanation} />
      <div className="number-line" aria-hidden="true">
        <span className="number-line-axis" />
        <span className="number-line-answer" style={{ left: `${at(answer)}%` }}>
          <span>{format(answer)}</span>
        </span>
        {guesses.map((guess, index) => {
          const team = teamById(guess.teamId)
          return team ? (
            <span
              key={guess.teamId}
              className="number-line-mark"
              style={{ left: `${at(guess.value)}%`, '--team': team.color, '--lift': index % 2 } as CSSProperties}
            >
              {team.name[0]}
            </span>
          ) : null
        })}
      </div>
      <ol className="closest-list">
        {guesses.map((guess) => {
          const team = teamById(guess.teamId)
          const won = winners.some((winner) => winner.teamId === guess.teamId)
          return team ? (
            <li key={guess.teamId} className={won ? 'is-winner' : undefined} style={{ '--team': team.color } as CSSProperties}>
              <span className="team-row-name">{team.name}</span>
              <span>
                {format(guess.value)}
                {unit}
              </span>
              <span className="muted">{guess.distance === 0 ? 'в яблучко!' : `±${format(guess.distance)}`}</span>
              <strong>{won ? `+${format(module.settings.closestPoints + (guess.distance === 0 ? module.settings.exactBonus : 0))}` : ''}</strong>
            </li>
          ) : null
        })}
      </ol>
      {!guesses.length ? <p className="muted center">Ніхто не відповів.</p> : null}
    </div>
  )
}

// ---------- 🎨 Намалюй

export function DrawBody({ question, state, turnTeam }: StageProps) {
  const [peek, setPeek] = useState(false)

  return (
    <div className="stage-stack">
      {question.prompt ? <StagePrompt kicker="Тема" text={question.prompt} /> : null}
      {!state.revealed ? (
        <div className={state.phase === 'guessing' || state.phase === 'answers' ? 'draw-phase is-guessing' : 'draw-phase'}>
          {state.phase === 'guessing' || state.phase === 'answers' ? '⏳ Малювання завершено — час на відповідь' : '🎨 Малюємо!'}
        </div>
      ) : null}
      <div className="draw-frame">
        {state.drawing ? (
          <img src={state.drawing} alt="Малюнок капітана" />
        ) : (
          <div className="draw-placeholder">
            <span aria-hidden="true">🎨</span>
            <strong>{turnTeam ? `«${turnTeam.name}» готуються малювати` : 'Чекаємо на художника'}</strong>
            <span className="muted">Малюнок з’явиться тут у прямому ефірі</span>
          </div>
        )}
      </div>
      {state.revealed ? (
        <AnswerReveal text={question.answer} explanation={question.explanation} />
      ) : (
        <div className="draw-host-row">
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onPointerDown={() => setPeek(true)}
            onPointerUp={() => setPeek(false)}
            onPointerLeave={() => setPeek(false)}
          >
            <Icon name="eye" size={14} /> {peek ? question.answer : 'Затисніть, щоб підглянути слово'}
          </button>
          <span className="muted">Хто вгадав — клацніть по команді внизу</span>
        </div>
      )}
    </div>
  )
}

// ---------- ⚡ Бліц

export function BlitzBody(props: StageProps) {
  const { question, state, teams, module } = props
  const buzzes = state.buzzes ?? []
  const first = buzzes[0]?.at ?? 0
  const current = buzzes.find((buzz) => !state.judged?.[buzz.teamId])

  return (
    <div className="stage-stack">
      <StagePrompt kicker="Хто перший — той відповідає" text={question.prompt} />
      {state.revealed ? <AnswerReveal text={question.answer} explanation={question.explanation} /> : null}
      <ol className="buzz-queue">
        {buzzes.map((buzz, index) => {
          const team = teams.find((item) => item.id === buzz.teamId)
          const verdict = state.judged?.[buzz.teamId]
          if (!team) return null
          return (
            <li
              key={buzz.teamId}
              className={['buzz-row', verdict ? `is-${verdict}` : '', buzz === current ? 'is-current' : ''].join(' ')}
              style={{ '--team': team.color } as CSSProperties}
            >
              <span className="buzz-place">{index + 1}</span>
              <span className="team-row-name">{team.name}</span>
              <span className="muted">{index === 0 ? 'перші' : `+${((buzz.at - first) / 1000).toFixed(2)} с`}</span>
              {verdict ? (
                <strong>{verdict === 'right' ? `+${format(question.points)}` : `−${format(module.settings.wrongPenalty)}`}</strong>
              ) : buzz === current && !state.revealed ? (
                <span className="buzz-judge">
                  <button type="button" className="btn btn-sm btn-success" onClick={() => judgeBuzz(props, buzz.teamId, 'right')}>
                    <Icon name="check" size={14} /> Правильно
                  </button>
                  <button type="button" className="btn btn-sm btn-secondary" onClick={() => judgeBuzz(props, buzz.teamId, 'wrong')}>
                    <Icon name="x" size={14} /> Ні
                  </button>
                </span>
              ) : (
                <span />
              )}
            </li>
          )
        })}
      </ol>
      {!buzzes.length && !state.revealed ? (
        <div className="buzz-waiting">
          <span className="buzz-pulse" aria-hidden="true" />
          Чекаємо, хто перший натисне кнопку…
          <span className="muted">Без телефонів — клацніть команду внизу, щоб поставити її в чергу</span>
        </div>
      ) : null}
    </div>
  )
}
