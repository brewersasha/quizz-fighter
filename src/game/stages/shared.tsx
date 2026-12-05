import { useState, type CSSProperties, type ReactNode } from 'react'
import { Icon } from '../../components/Icon'
import type { Team } from '../../types'
import { formatNumber } from '../../format'
import type { StageControls } from './types'

/** Host-only panel with one row per team (fakes, answers, bets). */
export function TeamRows({
  title,
  teams,
  secret = false,
  children,
}: {
  title: string
  teams: Team[]
  secret?: boolean
  children: (team: Team, hidden: boolean) => ReactNode
}) {
  const [hidden, setHidden] = useState(secret)
  return (
    <section className="host-panel">
      <div className="host-panel-head">
        <span className="host-panel-title">
          <Icon name="keyboard" size={14} /> {title}
        </span>
        {secret ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setHidden((value) => !value)}>
            <Icon name="eye" size={14} /> {hidden ? 'Показати' : 'Сховати'}
          </button>
        ) : null}
      </div>
      <div className="team-rows">
        {teams.map((team) => (
          <div key={team.id} className="team-row" style={{ '--team': team.color } as CSSProperties}>
            <span className="team-row-name">{team.name}</span>
            {children(team, hidden)}
          </div>
        ))}
      </div>
    </section>
  )
}

export function StagePrompt({ text, kicker }: { text: string; kicker?: string }) {
  return (
    <div className="stage-prompt">
      {kicker ? <span className="stage-kicker">{kicker}</span> : null}
      <h2 className="question-prompt">{text}</h2>
    </div>
  )
}

export function AnswerReveal({ text, explanation }: { text: string; explanation?: string }) {
  return (
    <div className="answer-reveal" role="status">
      <div className="answer-reveal-main">
        <Icon name="check" size={20} />
        <span>{text}</span>
      </div>
      {explanation?.trim() ? <p className="answer-explanation">{explanation.trim()}</p> : null}
    </div>
  )
}

export function ValueBadge({ value, note }: { value: number; note?: string }) {
  return (
    <span className="value-badge">
      <strong>{formatNumber(value)}</strong> балів{note ? <span className="muted"> · {note}</span> : null}
    </span>
  )
}

/** Big-screen cards with what each team typed. Neutral until the reveal, then green for teams that scored. */
export function WrittenAnswers({
  teams,
  texts,
  awards,
  revealed,
  stepLabel,
}: {
  teams: Team[]
  texts: Record<string, string>
  awards: Record<string, number>
  revealed: boolean
  /** e.g. "крок 2" — when the answer arrived, for step-scored mechanics. */
  stepLabel?: (teamId: string) => string | null
}) {
  const written = teams.filter((team) => texts[team.id]?.trim())
  const silent = teams.filter((team) => !texts[team.id]?.trim())
  return (
    <section className="written-answers" aria-label="Відповіді команд">
      <h3 className="written-title">Відповіді команд</h3>
      <div className="written-grid">
        {written.map((team, index) => {
          const scored = team.id in awards
          const state = revealed ? (scored ? 'is-right' : 'is-wrong') : ''
          return (
            <article
              key={team.id}
              className={`written-card ${state}`}
              style={{ '--team': team.color, animationDelay: `${index * 0.12}s` } as CSSProperties}
            >
              <header>
                <span className="written-team">{team.name}</span>
                {stepLabel?.(team.id) ? <span className="written-step">{stepLabel(team.id)}</span> : null}
              </header>
              <p className="written-text">{texts[team.id]}</p>
              {revealed ? (
                <span className="written-verdict">
                  {scored ? (
                    <>
                      <Icon name="check" size={16} /> +{formatNumber(awards[team.id])}
                    </>
                  ) : (
                    <Icon name="x" size={16} />
                  )}
                </span>
              ) : null}
            </article>
          )
        })}
      </div>
      {silent.length ? <p className="written-silent">Без відповіді: {silent.map((team) => team.name).join(', ')}</p> : null}
    </section>
  )
}

/** After the reveal: the host picks who gets the points (same as clicking the teams in the HUD or keys 1–9). */
export function AwardPanel({ teams, chip }: { teams: Team[]; chip: NonNullable<StageControls['chip']> }) {
  return (
    <section className="award-panel" aria-label="Нарахування балів">
      <span className="award-title">Кому нарахувати бали?</span>
      <div className="award-buttons">
        {teams.map((team, index) => {
          const label = chip.label(team)
          const active = chip.active(team)
          const fixed = !label.startsWith('+') && !active
          return (
            <button
              key={team.id}
              type="button"
              className={active ? 'award-btn is-active' : 'award-btn'}
              style={{ '--team': team.color } as CSSProperties}
              aria-pressed={active}
              disabled={fixed}
              onClick={() => chip.toggle(team)}
              title={`${index + 1}`}
            >
              {active ? <Icon name="check" size={16} /> : null}
              <span className="award-team">{team.name}</span>
              <span className="award-value">{label}</span>
            </button>
          )
        })}
      </div>
    </section>
  )
}
