import { useEffect } from 'react'
import { Icon } from '../components/Icon'
import { Ranking } from '../components/Ranking'
import { pluralize, teamScores } from '../data'
import { play } from '../sound'
import type { GameSession, Project } from '../types'

export function Results({
  project,
  session,
  onBack,
  onNewGame,
  onEditor,
}: {
  project: Project
  session: GameSession
  onBack: () => void
  onNewGame: () => void
  onEditor: () => void
}) {
  const scores = teamScores(session, project)
  const played = session.steps.filter((step) => step.kind === 'question').length
  const teams = session.teamIds.flatMap((id) => project.teams.filter((team) => team.id === id))
  const ranking = teams.map((team) => ({ team, score: scores[team.id] ?? 0 })).sort((a, b) => b.score - a.score)
  const top = ranking[0]?.score ?? 0
  const winners = ranking.filter((entry) => entry.score === top && top > 0)

  // Victory jingle once when the results screen opens.
  useEffect(() => play('victory'), [])

  return (
    <div className="page page-narrow results">
      <div className="results-hero">
        {winners.length ? <div className="ko-banner">{winners.length === 1 ? 'K.O.!' : 'Draw!'}</div> : null}
        <div className="results-trophy">
          <Icon name="trophy" size={36} />
        </div>
        <h1>{winners.length === 1 ? `Перемогли «${winners[0].team.name}»!` : winners.length ? 'Нічия!' : 'Гру завершено'}</h1>
        <p className="muted">Зіграно {pluralize(played, 'питання', 'питання', 'питань')}</p>
      </div>

      <Ranking teams={teams} scores={scores} />

      <div className="results-actions">
        <button type="button" className="btn btn-ghost" onClick={onBack}>
          <Icon name="back" size={16} /> До останнього питання
        </button>
        <button type="button" className="btn btn-secondary" onClick={onEditor}>
          До редактора
        </button>
        <button type="button" className="btn btn-primary" onClick={onNewGame}>
          <Icon name="restart" size={16} /> Нова гра
        </button>
      </div>
    </div>
  )
}
