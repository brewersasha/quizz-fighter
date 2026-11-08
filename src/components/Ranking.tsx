import type { CSSProperties } from 'react'
import type { Team } from '../types'
import { formatNumber, formatSigned } from '../format'

const MEDALS = ['🥇', '🥈', '🥉']

/** Teams sorted by score; equal scores share a place. */
export function Ranking({
  teams,
  scores,
  deltas,
}: {
  teams: Team[]
  scores: Record<string, number>
  /** Points from the current question, shown next to the total. */
  deltas?: Record<string, number>
}) {
  const rows = teams
    .map((team) => ({ team, score: scores[team.id] ?? 0 }))
    .sort((a, b) => b.score - a.score)
  const top = Math.max(0, rows[0]?.score ?? 0)

  return (
    <ol className="ranking">
      {rows.map(({ team, score }) => {
        const place = rows.filter((row) => row.score > score).length
        const delta = deltas?.[team.id] ?? 0
        return (
          <li
            key={team.id}
            className={place === 0 && top > 0 ? 'ranking-row is-first' : 'ranking-row'}
            style={{ '--team': team.color, '--share': top ? Math.max(0, score) / top : 0 } as CSSProperties}
          >
            <span className="ranking-place">{MEDALS[place] ?? place + 1}</span>
            <span className="ranking-name">{team.name}</span>
            <span className="ranking-bar" aria-hidden="true" />
            <span className="ranking-score">
              {delta ? (
                <span className={delta > 0 ? 'ranking-delta delta-plus' : 'ranking-delta delta-minus'}>
                  {formatSigned(delta)}
                </span>
              ) : null}
              {formatNumber(score)}
            </span>
          </li>
        )
      })}
    </ol>
  )
}
