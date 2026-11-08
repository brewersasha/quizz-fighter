import { useState, type CSSProperties } from 'react'
import { Icon } from '../components/Icon'
import { EmptyState } from '../components/ui'
import { ConnectPanel } from '../live/ConnectPanel'
import { PALETTE, pluralize, uid } from '../data'
import { MECHANICS, questionIssues } from '../mechanics'
import type { GameSession, GameStep, Project, SetProject } from '../types'

function shuffled<T>(items: T[]) {
  const result = [...items]
  for (let index = result.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1))
    ;[result[index], result[swap]] = [result[swap], result[index]]
  }
  return result
}

export function GameSetup({
  project,
  setProject,
  scenarioId,
  onScenarioChange,
  pausedSession,
  onStart,
  onResume,
  onOpenEditor,
}: {
  project: Project
  setProject: SetProject
  scenarioId: string
  onScenarioChange: (id: string) => void
  pausedSession: GameSession | null
  onStart: (session: GameSession) => void
  onResume: () => void
  onOpenEditor: (tab: 'builder' | 'teams') => void
}) {
  const scenario = project.scenarios.find((item) => item.id === scenarioId) ?? project.scenarios[0]
  const [teamIds, setTeamIds] = useState<string[]>(() =>
    project.teams.slice(0, scenario?.maxTeams ?? project.teams.length).map((team) => team.id),
  )
  const [shuffle, setShuffle] = useState(false)
  const [newTeamName, setNewTeamName] = useState('')

  if (!scenario) {
    return (
      <div className="page page-narrow">
        <EmptyState
          icon="layers"
          title="Потрібен сценарій"
          text="Створіть сценарій і додайте до нього модулі з питаннями."
          action={
            <button type="button" className="btn btn-primary" onClick={() => onOpenEditor('builder')}>
              До конструктора
            </button>
          }
        />
      </div>
    )
  }

  const activeTeamIds = teamIds.filter((id) => project.teams.some((team) => team.id === id))
  const modules = project.modules.filter((module) => module.scenarioId === scenario.id)
  const plan = modules.map((module) => {
    const questions = project.questions.filter((question) => question.moduleId === module.id)
    const ready = MECHANICS[module.mechanic].available
      ? questions.filter((question) => questionIssues(module.mechanic, question).length === 0)
      : []
    return { module, ready, skipped: questions.length - ready.length }
  })
  const readyCount = plan.reduce((total, item) => total + item.ready.length, 0)
  const skipped = plan.reduce((total, item) => total + item.skipped, 0)

  const teamsOk = activeTeamIds.length >= scenario.minTeams && activeTeamIds.length <= scenario.maxTeams
  const questionsOk = readyCount > 0
  const canStart = teamsOk && questionsOk

  const toggleTeam = (id: string) =>
    setTeamIds((current) => (current.includes(id) ? current.filter((item) => item !== id) : [...current, id]))

  const quickAddTeam = () => {
    const name = newTeamName.trim()
    if (!name) return
    const used = new Set(project.teams.map((team) => team.color))
    const team = { id: uid(), name, color: PALETTE.find((color) => !used.has(color)) ?? PALETTE[0] }
    setProject((current) => ({ ...current, teams: [...current.teams, team] }))
    setTeamIds((current) => [...current, team.id])
    setNewTeamName('')
  }

  const start = () => {
    if (!canStart) return
    const steps: GameStep[] = plan
      .filter((item) => item.ready.length)
      .flatMap(({ module, ready }) => [
        { kind: 'intro' as const, moduleId: module.id },
        ...(shuffle ? shuffled(ready) : ready).map((question) => ({
          kind: 'question' as const,
          moduleId: module.id,
          questionId: question.id,
        })),
      ])
    onStart({ scenarioId: scenario.id, teamIds: activeTeamIds, steps, index: 0, states: {}, finished: false })
  }

  const teamsHint =
    activeTeamIds.length < scenario.minTeams
      ? `Оберіть ще ${scenario.minTeams - activeTeamIds.length}`
      : activeTeamIds.length > scenario.maxTeams
        ? `Забагато: максимум ${scenario.maxTeams}`
        : 'Готово'

  return (
    <div className="page setup-page">
      {pausedSession && !pausedSession.finished ? (
        <div className="callout callout-accent resume-banner">
          <Icon name="pause" size={18} />
          <div>
            <strong>Є незавершена гра</strong>
            <span className="muted">
              Крок {pausedSession.index + 1} з {pausedSession.steps.length}
            </span>
          </div>
          <button type="button" className="btn btn-primary" onClick={onResume}>
            <Icon name="play" size={14} /> Продовжити
          </button>
        </div>
      ) : null}

      <header className="page-head">
        <div>
          <h1>Підготовка до гри</h1>
          <p className="muted">Оберіть сценарій і команди — і можна починати.</p>
        </div>
      </header>

      <div className="setup-layout">
        <div className="setup-steps">
          <section className="panel setup-step">
            <h2>
              <span className="step-num">1</span> Сценарій
            </h2>
            <div className="choice-grid" role="radiogroup" aria-label="Сценарій">
              {project.scenarios.map((item) => {
                const itemModules = project.modules.filter((module) => module.scenarioId === item.id)
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={item.id === scenario.id}
                    className={item.id === scenario.id ? 'choice-card is-active' : 'choice-card'}
                    onClick={() => onScenarioChange(item.id)}
                  >
                    <strong>{item.name || 'Без назви'}</strong>
                    {item.description ? <span className="muted">{item.description}</span> : null}
                    <span className="choice-emojis" aria-label={itemModules.map((module) => module.name).join(', ')}>
                      {itemModules.map((module) => (
                        <span key={module.id} title={module.name}>
                          {MECHANICS[module.mechanic].emoji}
                        </span>
                      ))}
                    </span>
                    <span className="choice-tags">
                      <span className="tag">{pluralize(itemModules.length, 'модуль', 'модулі', 'модулів')}</span>
                      <span className="tag">
                        {item.minTeams}–{item.maxTeams} команд
                      </span>
                    </span>
                  </button>
                )
              })}
            </div>
          </section>

          <section className="panel setup-step">
            <h2>
              <span className="step-num">2</span> Команди
              <span className={teamsOk ? 'step-status is-ok' : 'step-status'}>
                {activeTeamIds.length} / {scenario.minTeams}–{scenario.maxTeams} · {teamsHint}
              </span>
            </h2>
            <div className="team-pick">
              {project.teams.map((team) => {
                const active = activeTeamIds.includes(team.id)
                return (
                  <button
                    key={team.id}
                    type="button"
                    aria-pressed={active}
                    className={active ? 'team-pill is-active' : 'team-pill'}
                    style={{ '--team': team.color } as CSSProperties}
                    onClick={() => toggleTeam(team.id)}
                  >
                    <span className="team-pill-check">{active ? <Icon name="check" size={12} /> : null}</span>
                    {team.name || 'Без назви'}
                  </button>
                )
              })}
              <form
                className="team-quick-add"
                onSubmit={(event) => {
                  event.preventDefault()
                  quickAddTeam()
                }}
              >
                <input
                  className="input"
                  value={newTeamName}
                  placeholder="+ Нова команда"
                  aria-label="Назва нової команди"
                  onChange={(event) => setNewTeamName(event.target.value)}
                />
                {newTeamName.trim() ? (
                  <button type="submit" className="btn btn-sm btn-secondary">
                    Додати
                  </button>
                ) : null}
              </form>
            </div>
          </section>

          <section className="panel setup-step">
            <h2>
              <span className="step-num">3</span> Телефони капітанів <span className="field-hint">необов’язково</span>
            </h2>
            <ConnectPanel teams={project.teams.filter((team) => activeTeamIds.includes(team.id))} />
          </section>
        </div>

        <aside className="panel setup-summary">
          <h2>Програма гри</h2>
          <ol className="program">
            {plan.map(({ module, ready, skipped: moduleSkipped }) => (
              <li key={module.id} className={ready.length ? undefined : 'is-empty'}>
                <span aria-hidden="true">{MECHANICS[module.mechanic].emoji}</span>
                <span className="program-name">{module.name}</span>
                <span className="muted">
                  {ready.length}
                  {moduleSkipped ? <span className="program-skipped"> (+{moduleSkipped})</span> : null}
                </span>
              </li>
            ))}
          </ol>

          <ul className="checklist">
            <li className={teamsOk ? 'is-ok' : 'is-bad'}>
              <Icon name={teamsOk ? 'check' : 'alert'} size={16} />
              {pluralize(activeTeamIds.length, 'команда', 'команди', 'команд')}
            </li>
            <li className={questionsOk ? 'is-ok' : 'is-bad'}>
              <Icon name={questionsOk ? 'check' : 'alert'} size={16} />
              {pluralize(readyCount, 'питання', 'питання', 'питань')} готові
            </li>
            {skipped > 0 ? (
              <li className="is-warn">
                <Icon name="alert" size={16} />
                <span>
                  {pluralize(skipped, 'питання буде пропущено', 'питання буде пропущено', 'питань буде пропущено')}{' '}
                  <button type="button" className="link-btn" onClick={() => onOpenEditor('builder')}>
                    Виправити
                  </button>
                </span>
              </li>
            ) : null}
          </ul>

          <label className="switch-row">
            <input type="checkbox" checked={shuffle} onChange={(event) => setShuffle(event.target.checked)} />
            <span className="switch" aria-hidden="true" />
            <span>
              <Icon name="shuffle" size={14} /> Перемішати питання в модулях
            </span>
          </label>

          <button type="button" className="btn btn-primary btn-lg btn-block" disabled={!canStart} onClick={start}>
            <Icon name="play" size={16} /> {pausedSession && !pausedSession.finished ? 'Почати заново' : 'Почати гру'}
          </button>
          {!canStart ? (
            <p className="field-hint center">
              {!questionsOk ? 'У сценарії немає готових питань.' : `Потрібно ${scenario.minTeams}–${scenario.maxTeams} команд.`}
            </p>
          ) : (
            <p className="field-hint center">На екрані гри натисніть ? — там гарячі клавіші.</p>
          )}
        </aside>
      </div>
    </div>
  )
}
