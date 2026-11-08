import type { CSSProperties } from 'react'
import { Icon } from '../components/Icon'
import { ColorSwatches, EmptyState, IconButton } from '../components/ui'
import { PALETTE, pluralize, uid } from '../data'
import { useToast } from '../hooks'
import type { Project, SetProject, Team } from '../types'

export function TeamsPanel({ project, setProject }: { project: Project; setProject: SetProject }) {
  const notify = useToast()

  const addTeam = () => {
    const used = new Set(project.teams.map((team) => team.color))
    const color = PALETTE.find((item) => !used.has(item)) ?? PALETTE[project.teams.length % PALETTE.length]
    const team: Team = { id: uid(), name: '', color }
    setProject((current) => ({ ...current, teams: [...current.teams, team] }))
    requestAnimationFrame(() => document.querySelector<HTMLInputElement>(`[data-team="${team.id}"]`)?.focus())
  }

  const updateTeam = (id: string, patch: Partial<Team>) =>
    setProject((current) => ({
      ...current,
      teams: current.teams.map((team) => (team.id === id ? { ...team, ...patch } : team)),
    }))

  const removeTeam = (team: Team) => {
    const snapshot = project
    setProject((current) => ({ ...current, teams: current.teams.filter((item) => item.id !== team.id) }))
    notify({
      message: `Команду «${team.name || 'Без назви'}» видалено`,
      actionLabel: 'Скасувати',
      onAction: () => setProject(() => snapshot),
    })
  }

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Команди</h1>
          <p className="muted">
            {pluralize(project.teams.length, 'команда', 'команди', 'команд')} у списку. Перед стартом гри ви оберете, хто
            саме грає.
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={addTeam}>
          <Icon name="plus" size={16} /> Додати команду
        </button>
      </header>

      {project.teams.length ? (
        <div className="team-grid">
          {project.teams.map((team) => (
            <article key={team.id} className="team-card panel" style={{ '--team': team.color } as CSSProperties}>
              <div className="team-card-top">
                <span className="team-avatar">{(team.name.trim()[0] ?? '?').toUpperCase()}</span>
                <input
                  data-team={team.id}
                  className="team-name-input"
                  value={team.name}
                  placeholder="Назва команди"
                  aria-label="Назва команди"
                  onChange={(event) => updateTeam(team.id, { name: event.target.value })}
                  onKeyDown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
                />
                <IconButton icon="trash" label="Видалити команду" tone="danger" onClick={() => removeTeam(team)} />
              </div>
              <ColorSwatches
                label="Колір команди"
                colors={PALETTE}
                value={team.color}
                onChange={(color) => updateTeam(team.id, { color })}
              />
            </article>
          ))}
          <button type="button" className="team-card team-card-add" onClick={addTeam}>
            <Icon name="plus" size={20} />
            Нова команда
          </button>
        </div>
      ) : (
        <EmptyState
          icon="users"
          title="Ще немає команд"
          text="Створіть хоча б дві команди, щоб почати гру."
          action={
            <button type="button" className="btn btn-primary" onClick={addTeam}>
              <Icon name="plus" size={16} /> Додати команду
            </button>
          }
        />
      )}
    </div>
  )
}
