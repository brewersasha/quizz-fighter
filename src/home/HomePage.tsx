import type { CSSProperties } from 'react'
import { Dropdown, MenuItem } from '../components/Dropdown'
import { Icon } from '../components/Icon'
import { EmptyState } from '../components/ui'
import { pluralize } from '../data'
import { useToast } from '../hooks'
import { MECHANICS, questionIssues } from '../mechanics'
import { createScenario, deleteScenario, duplicateScenario, scenarioStats } from '../scenarios'
import type { GameSession, Project, SetProject } from '../types'

export function HomePage({
  project,
  setProject,
  session,
  onPlay,
  onEdit,
  onResume,
  onTeams,
}: {
  project: Project
  setProject: SetProject
  session: GameSession | null
  onPlay: (scenarioId: string) => void
  onEdit: (scenarioId: string, openSettings?: boolean) => void
  onResume: () => void
  onTeams: () => void
}) {
  const notify = useToast()
  const pausedScenario = session && !session.finished ? project.scenarios.find((item) => item.id === session.scenarioId) : null

  const create = () => {
    const result = createScenario(project)
    setProject(() => result.project)
    onEdit(result.id, true)
  }

  const duplicate = (id: string) => {
    setProject((current) => duplicateScenario(current, id).project)
    notify({ message: 'Сценарій продубльовано', tone: 'success' })
  }

  const remove = (id: string) => {
    const snapshot = project
    const name = project.scenarios.find((item) => item.id === id)?.name
    setProject((current) => deleteScenario(current, id))
    notify({
      message: `Сценарій «${name}» видалено`,
      actionLabel: 'Скасувати',
      onAction: () => setProject(() => snapshot),
    })
  }

  return (
    <div className="page home">
      <header className="home-hero">
        <div>
          <h1>Ваші ігри</h1>
          <p className="muted">Оберіть сценарій, щоб зіграти, або зберіть новий із модулів.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={create}>
          <Icon name="plus" size={16} /> Новий сценарій
        </button>
      </header>

      {pausedScenario && session ? (
        <div className="callout callout-accent resume-banner">
          <Icon name="pause" size={18} />
          <div>
            <strong>Незавершена гра: {pausedScenario.name}</strong>
            <span className="muted">
              Крок {session.index + 1} з {session.steps.length}
            </span>
          </div>
          <button type="button" className="btn btn-primary" onClick={onResume}>
            <Icon name="play" size={14} /> Продовжити
          </button>
        </div>
      ) : null}

      {project.scenarios.length ? (
        <div className="scenario-grid">
          {project.scenarios.map((scenario) => {
            const { modules, questions } = scenarioStats(project, scenario.id)
            const broken = questions.filter((question) => {
              const module = modules.find((item) => item.id === question.moduleId)
              return module ? questionIssues(module.mechanic, question).length > 0 : false
            }).length
            const accent = modules[0]?.color ?? 'var(--accent)'

            return (
              <article key={scenario.id} className="scenario-card panel" style={{ '--accent-card': accent } as CSSProperties}>
                <div className="scenario-card-top">
                  <button type="button" className="scenario-card-title" onClick={() => onEdit(scenario.id)}>
                    <h2>{scenario.name || 'Без назви'}</h2>
                  </button>
                  <Dropdown label={<Icon name="more" size={18} />} ariaLabel="Дії зі сценарієм" align="right">
                    {(close) => (
                      <>
                        <MenuItem icon="edit" label="Налаштування" onClick={() => {
                          close()
                          onEdit(scenario.id, true)
                        }} />
                        <MenuItem icon="copy" label="Дублювати" onClick={() => {
                          close()
                          duplicate(scenario.id)
                        }} />
                        <div className="menu-sep" />
                        <MenuItem icon="trash" label="Видалити" tone="danger" onClick={() => {
                          close()
                          remove(scenario.id)
                        }} />
                      </>
                    )}
                  </Dropdown>
                </div>

                {scenario.description ? <p className="muted scenario-card-desc">{scenario.description}</p> : null}

                <div className="scenario-card-modules" aria-label="Модулі">
                  {modules.length ? (
                    modules.map((module) => (
                      <span key={module.id} className="module-pill" style={{ '--chip': module.color } as CSSProperties} title={MECHANICS[module.mechanic].name}>
                        <span aria-hidden="true">{MECHANICS[module.mechanic].emoji}</span> {module.name}
                      </span>
                    ))
                  ) : (
                    <span className="muted">Ще немає модулів</span>
                  )}
                </div>

                <div className="scenario-card-meta">
                  <span>{pluralize(questions.length, 'питання', 'питання', 'питань')}</span>
                  <span>
                    {scenario.minTeams}–{scenario.maxTeams} команд
                  </span>
                  {broken ? (
                    <span className="meta-warn">
                      <Icon name="alert" size={13} /> {pluralize(broken, 'незаповнене', 'незаповнені', 'незаповнених')}
                    </span>
                  ) : null}
                </div>

                <div className="scenario-card-actions">
                  <button type="button" className="btn btn-secondary" onClick={() => onEdit(scenario.id)}>
                    <Icon name="edit" size={14} /> Редагувати
                  </button>
                  <button
                    type="button"
                    className="btn btn-primary"
                    disabled={!questions.length}
                    title={questions.length ? undefined : 'Додайте питання, щоб грати'}
                    onClick={() => onPlay(scenario.id)}
                  >
                    <Icon name="play" size={14} /> Грати
                  </button>
                </div>
              </article>
            )
          })}

          <button type="button" className="scenario-card scenario-card-add" onClick={create}>
            <Icon name="plus" size={22} />
            <strong>Новий сценарій</strong>
            <span className="muted">Почніть з розминки й додайте модулі</span>
          </button>
        </div>
      ) : (
        <EmptyState
          icon="layers"
          title="Поки що немає жодної гри"
          text="Сценарій — це гра з модулів: класичні питання, вгадай трек, ставки та інше."
          action={
            <button type="button" className="btn btn-primary" onClick={create}>
              <Icon name="plus" size={16} /> Створити першу гру
            </button>
          }
        />
      )}

      <section className="home-teams">
        <div className="panel-head">
          <h2>
            <Icon name="users" size={16} /> Команди
          </h2>
          <button type="button" className="btn btn-ghost btn-sm" onClick={onTeams}>
            Керувати <Icon name="right" size={14} />
          </button>
        </div>
        <div className="team-pick">
          {project.teams.map((team) => (
            <span key={team.id} className="team-pill is-active" style={{ '--team': team.color } as CSSProperties}>
              <span className="team-pill-check" />
              {team.name || 'Без назви'}
            </span>
          ))}
          {!project.teams.length ? <span className="muted">Додайте команди перед грою</span> : null}
        </div>
      </section>
    </div>
  )
}
