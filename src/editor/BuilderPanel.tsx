import { useState, type CSSProperties } from 'react'
import { Icon } from '../components/Icon'
import { ModuleIntro } from '../components/ModuleIntro'
import { Dropdown, MenuItem } from '../components/Dropdown'
import { EmptyState, IconButton } from '../components/ui'
import { newModule, newQuestion, pluralize, uid } from '../data'
import { useToast } from '../hooks'
import { createScenario, deleteScenario, duplicateScenario } from '../scenarios'
import { MECHANICS, questionIssues, rotatesTeams } from '../mechanics'
import type { GameModule, MechanicId, Project, Question, Scenario, SetProject } from '../types'
import { MechanicPicker } from './MechanicPicker'
import { ModuleEditor } from './ModuleEditor'
import { QuestionEditor } from './QuestionEditor'
import { QuestionPreview } from './QuestionPreview'
import { ScenarioSettings } from './ScenarioSettings'

export type Selection =
  | { kind: 'scenario' }
  | { kind: 'module'; id: string }
  | { kind: 'question'; id: string }
  | { kind: 'new-module' }
  | null

const focusFirstField = () =>
  requestAnimationFrame(() =>
    document.querySelector<HTMLElement>('.ws-questions textarea, .ws-questions input:not([type=number])')?.focus(),
  )

/** Swaps an item with its nearest neighbour that matches `sameGroup`. */
function moveWithin<T extends { id: string }>(items: T[], id: string, direction: -1 | 1, sameGroup: (a: T, b: T) => boolean) {
  const list = [...items]
  const index = list.findIndex((item) => item.id === id)
  let target = index + direction
  while (target >= 0 && target < list.length && !sameGroup(list[index], list[target])) target += direction
  if (index < 0 || target < 0 || target >= list.length) return items
  ;[list[index], list[target]] = [list[target], list[index]]
  return list
}

export function BuilderPanel({
  project,
  setProject,
  scenarioId,
  onScenarioChange,
  selection,
  onSelect,
}: {
  project: Project
  setProject: SetProject
  scenarioId: string
  onScenarioChange: (id: string) => void
  selection: Selection
  onSelect: (selection: Selection) => void
}) {
  const notify = useToast()
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({})
  // Module settings fold away while you work on questions; opening a module from the sidebar unfolds them.
  const [settingsOpen, setSettingsOpen] = useState(false)

  const scenario = project.scenarios.find((item) => item.id === scenarioId) ?? project.scenarios[0]
  const modules = project.modules.filter((module) => module.scenarioId === scenario?.id)
  const questionsOf = (moduleId: string) => project.questions.filter((question) => question.moduleId === moduleId)

  const selectedModule =
    selection?.kind === 'module' ? modules.find((module) => module.id === selection.id) : undefined
  const selectedQuestion =
    selection?.kind === 'question' ? project.questions.find((question) => question.id === selection.id) : undefined
  const questionModule = modules.find((module) => module.id === selectedQuestion?.moduleId)
  // A module and its questions share one workspace: selecting a module opens its first question.
  const workspaceModule = selectedModule ?? questionModule
  const activeQuestion =
    selectedQuestion ?? (selectedModule ? project.questions.find((question) => question.moduleId === selectedModule.id) : undefined)

  // ---- scenario ops
  const updateScenario = (patch: Partial<Scenario>) =>
    setProject((current) => ({
      ...current,
      scenarios: current.scenarios.map((item) => (item.id === scenario.id ? { ...item, ...patch } : item)),
    }))

  const addScenario = () => {
    const result = createScenario(project)
    setProject(() => result.project)
    onScenarioChange(result.id)
    onSelect({ kind: 'scenario' })
  }

  const copyScenario = (id: string) => {
    const result = duplicateScenario(project, id)
    setProject(() => result.project)
    onScenarioChange(result.id)
    notify({ message: 'Сценарій продубльовано', tone: 'success' })
  }

  const removeScenario = (id: string) => {
    const snapshot = project
    const removed = project.scenarios.find((item) => item.id === id)
    setProject((current) => deleteScenario(current, id))
    if (id === scenario.id) {
      onScenarioChange(project.scenarios.find((item) => item.id !== id)?.id ?? '')
      onSelect(null)
    }
    notify({
      message: `Сценарій «${removed?.name}» видалено`,
      actionLabel: 'Скасувати',
      onAction: () => {
        setProject(() => snapshot)
        onScenarioChange(id)
      },
    })
  }

  // ---- module ops
  const addModule = (mechanic: MechanicId) => {
    const module = newModule(scenario.id, mechanic, modules.length)
    const question = newQuestion(module)
    setProject((current) => ({ ...current, modules: [...current.modules, module], questions: [...current.questions, question] }))
    setSettingsOpen(true)
    onSelect({ kind: 'question', id: question.id })
    focusFirstField()
  }

  const updateModule = (id: string, patch: Partial<GameModule>) =>
    setProject((current) => ({
      ...current,
      modules: current.modules.map((module) => (module.id === id ? { ...module, ...patch } : module)),
    }))

  const moveModule = (id: string, direction: -1 | 1) =>
    setProject((current) => ({
      ...current,
      modules: moveWithin(current.modules, id, direction, (a, b) => a.scenarioId === b.scenarioId),
    }))

  const duplicateModule = (source: GameModule) => {
    const copy = { ...source, id: uid(), name: `${source.name} (копія)`, settings: { ...source.settings } }
    setProject((current) => {
      const index = current.modules.findIndex((module) => module.id === source.id)
      const list = [...current.modules]
      list.splice(index + 1, 0, copy)
      return {
        ...current,
        modules: list,
        questions: [
          ...current.questions,
          ...current.questions
            .filter((question) => question.moduleId === source.id)
            .map((question) => ({ ...question, id: uid(), moduleId: copy.id })),
        ],
      }
    })
    onSelect({ kind: 'module', id: copy.id })
  }

  const transferModule = (source: GameModule, targetScenarioId: string) => {
    const target = project.scenarios.find((item) => item.id === targetScenarioId)
    if (!target) return
    const snapshot = project
    setProject((current) => {
      const modules = current.modules.filter((item) => item.id !== source.id)
      const lastTargetIndex = modules.reduce((last, item, index) => (item.scenarioId === targetScenarioId ? index : last), -1)
      modules.splice(lastTargetIndex + 1, 0, { ...source, scenarioId: targetScenarioId })
      return { ...current, modules }
    })
    onScenarioChange(targetScenarioId)
    onSelect(selection)
    notify({
      message: `Модуль «${source.name}» перенесено до гри «${target.name}»`,
      tone: 'success',
      actionLabel: 'Скасувати',
      onAction: () => {
        setProject(() => snapshot)
        onScenarioChange(source.scenarioId)
        onSelect(selection)
      },
    })
  }

  const deleteModule = (module: GameModule) => {
    const snapshot = project
    const count = questionsOf(module.id).length
    setProject((current) => ({
      ...current,
      modules: current.modules.filter((item) => item.id !== module.id),
      questions: current.questions.filter((question) => question.moduleId !== module.id),
    }))
    onSelect(null)
    notify({
      message: `Модуль «${module.name}» видалено${count ? ` разом з ${pluralize(count, 'питанням', 'питаннями', 'питаннями')}` : ''}`,
      actionLabel: 'Скасувати',
      onAction: () => setProject(() => snapshot),
    })
  }

  // ---- question ops
  const addQuestion = (module: GameModule) => {
    const question = newQuestion(module)
    setProject((current) => ({ ...current, questions: [...current.questions, question] }))
    setCollapsed((current) => ({ ...current, [module.id]: false }))
    onSelect({ kind: 'question', id: question.id })
    focusFirstField()
  }

  const updateQuestion = (id: string, patch: Partial<Question>) =>
    setProject((current) => ({
      ...current,
      questions: current.questions.map((question) => (question.id === id ? { ...question, ...patch } : question)),
    }))

  const moveQuestion = (id: string, direction: -1 | 1) =>
    setProject((current) => ({
      ...current,
      questions: moveWithin(current.questions, id, direction, (a, b) => a.moduleId === b.moduleId),
    }))

  const duplicateQuestion = (source: Question) => {
    const copy = { ...source, id: uid(), options: [...source.options] }
    setProject((current) => {
      const index = current.questions.findIndex((question) => question.id === source.id)
      const list = [...current.questions]
      list.splice(index + 1, 0, copy)
      return { ...current, questions: list }
    })
    onSelect({ kind: 'question', id: copy.id })
    notify({ message: 'Питання продубльовано', tone: 'success' })
  }

  const transferQuestion = (source: Question, targetScenarioId: string, targetModuleId?: string) => {
    const targetScenario = project.scenarios.find((item) => item.id === targetScenarioId)
    if (!targetScenario) return
    const sourceModule = project.modules.find((item) => item.id === source.moduleId)
    if (!sourceModule) return
    const existingTarget = targetModuleId
      ? project.modules.find((item) => item.id === targetModuleId && item.scenarioId === targetScenarioId && item.mechanic === sourceModule.mechanic)
      : undefined
    const createdModule = existingTarget
      ? undefined
      : newModule(targetScenarioId, sourceModule.mechanic, project.modules.filter((item) => item.scenarioId === targetScenarioId).length)
    const destinationModuleId = existingTarget?.id ?? createdModule!.id
    const snapshot = project
    setProject((current) => {
      const modules = createdModule ? [...current.modules, createdModule] : current.modules
      const questions = current.questions.filter((item) => item.id !== source.id)
      const lastTargetIndex = questions.reduce((last, item, index) => (item.moduleId === destinationModuleId ? index : last), -1)
      questions.splice(lastTargetIndex + 1, 0, { ...source, moduleId: destinationModuleId })
      return { ...current, modules, questions }
    })
    onScenarioChange(targetScenarioId)
    onSelect({ kind: 'question', id: source.id })
    notify({
      message: `Питання перенесено до гри «${targetScenario.name}»${createdModule ? ` у новий модуль «${createdModule.name}»` : ''}`,
      tone: 'success',
      actionLabel: 'Скасувати',
      onAction: () => {
        setProject(() => snapshot)
        onScenarioChange(sourceModule.scenarioId)
        onSelect({ kind: 'question', id: source.id })
      },
    })
  }

  const deleteQuestion = (source: Question) => {
    const snapshot = project
    const siblings = questionsOf(source.moduleId)
    const position = siblings.findIndex((question) => question.id === source.id)
    const neighbour = siblings[position + 1] ?? siblings[position - 1]
    setProject((current) => ({ ...current, questions: current.questions.filter((question) => question.id !== source.id) }))
    onSelect(neighbour ? { kind: 'question', id: neighbour.id } : { kind: 'module', id: source.moduleId })
    notify({
      message: 'Питання видалено',
      actionLabel: 'Скасувати',
      onAction: () => {
        setProject(() => snapshot)
        onSelect({ kind: 'question', id: source.id })
      },
    })
  }

  if (!scenario) {
    return (
      <div className="page">
        <EmptyState
          icon="layers"
          title="Створіть перший сценарій"
          text="Сценарій — це гра: набір модулів з різними механіками, які йдуть один за одним."
          action={
            <button type="button" className="btn btn-primary" onClick={addScenario}>
              <Icon name="plus" size={16} /> Новий сценарій
            </button>
          }
        />
      </div>
    )
  }

  let questionNumber = 0
  const numbers = new Map<string, number>()
  for (const module of modules) for (const question of questionsOf(module.id)) numbers.set(question.id, ++questionNumber)

  const center = (() => {
    if (selection?.kind === 'scenario') {
      return <ScenarioSettings
          scenario={scenario}
          onChange={updateScenario}
          onDuplicate={() => copyScenario(scenario.id)}
          onDelete={() => removeScenario(scenario.id)}
        />
    }
    if (selection?.kind === 'new-module') {
      return <MechanicPicker onPick={addModule} onCancel={() => onSelect(null)} />
    }
    if (workspaceModule) {
      const moduleQuestions = questionsOf(workspaceModule.id)
      return (
        <div
          className="workspace"
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
              event.preventDefault()
              addQuestion(workspaceModule)
            }
          }}
        >
          <ModuleEditor
            key={workspaceModule.id}
            module={workspaceModule}
            sampleImage={moduleQuestions.find((question) => question.mediaUrl.trim())?.mediaUrl}
            open={settingsOpen}
            onToggle={() => setSettingsOpen((value) => !value)}
            onChange={(patch) => updateModule(workspaceModule.id, patch)}
            onDuplicate={() => duplicateModule(workspaceModule)}
            onDelete={() => deleteModule(workspaceModule)}
            onMove={(direction) => moveModule(workspaceModule.id, direction)}
            destinationScenarios={project.scenarios.filter((item) => item.id !== scenario.id)}
            onTransfer={(targetScenarioId) => transferModule(workspaceModule, targetScenarioId)}
          />

          <section className="ws-questions" aria-label="Питання модуля">
            <div className="ws-strip" role="tablist" aria-label="Питання модуля">
              <span className="ws-strip-label">Питання</span>
              {moduleQuestions.map((question, index) => {
                const isActive = question.id === activeQuestion?.id
                const issues = questionIssues(workspaceModule.mechanic, question)
                const title = (workspaceModule.mechanic === 'headline' ? question.answer : question.prompt || question.answer).trim()
                return (
                  <button
                    key={question.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={['ws-chip', isActive ? 'is-active' : '', issues.length ? 'has-issue' : ''].join(' ')}
                    title={title || 'Нове питання'}
                    onClick={() => onSelect({ kind: 'question', id: question.id })}
                  >
                    {index + 1}
                  </button>
                )
              })}
              <button
                type="button"
                className="btn btn-primary btn-sm ws-add"
                onClick={() => addQuestion(workspaceModule)}
                title="Ctrl+Enter"
              >
                <Icon name="plus" size={14} /> Питання
              </button>
            </div>

            {activeQuestion ? (
              <QuestionEditor
                key={activeQuestion.id}
                module={workspaceModule}
                modules={modules}
                question={activeQuestion}
                onChange={(patch) => updateQuestion(activeQuestion.id, patch)}
                onModuleChange={(patch) => updateModule(workspaceModule.id, patch)}
                onDuplicate={() => duplicateQuestion(activeQuestion)}
                onDelete={() => deleteQuestion(activeQuestion)}
                onMove={(direction) => moveQuestion(activeQuestion.id, direction)}
                transferTargets={project.scenarios
                  .filter((item) => item.id !== scenario.id)
                  .flatMap((targetScenario) => {
                    const compatible = project.modules.filter(
                      (item) => item.scenarioId === targetScenario.id && item.mechanic === workspaceModule.mechanic,
                    )
                    return compatible.length
                      ? compatible.map((item) => ({
                          scenarioId: targetScenario.id,
                          moduleId: item.id,
                          label: `${targetScenario.name} · ${item.name}`,
                        }))
                      : [{
                          scenarioId: targetScenario.id,
                          label: `${targetScenario.name} · створити модуль «${MECHANICS[workspaceModule.mechanic].name}»`,
                        }]
                  })}
                onTransfer={(targetScenarioId, targetModuleId) => transferQuestion(activeQuestion, targetScenarioId, targetModuleId)}
              />
            ) : (
              <button type="button" className="ws-empty" onClick={() => addQuestion(workspaceModule)}>
                <Icon name="plus" size={20} />
                <strong>Додати перше питання</strong>
                <span className="muted">Налаштування модуля вгорі, питання — тут, в одному вікні.</span>
              </button>
            )}
          </section>
        </div>
      )
    }
    return (
      <EmptyState
        icon="layers"
        title={modules.length ? 'Оберіть модуль або питання' : 'Додайте перший модуль'}
        text={
          modules.length
            ? 'Клацніть на модуль, щоб налаштувати механіку, або на питання, щоб його редагувати.'
            : 'Модуль — це механіка: класичні питання, вгадай трек, ставки та інше.'
        }
        action={
          <button type="button" className="btn btn-primary" onClick={() => onSelect({ kind: 'new-module' })}>
            <Icon name="plus" size={16} /> Новий модуль
          </button>
        }
      />
    )
  })()

  return (
    <div className="questions-layout">
      <aside className="structure panel" aria-label="Структура сценарію">
        <div className="scenario-switcher">
          <Dropdown
            buttonClassName="scenario-trigger"
            ariaLabel="Обрати сценарій"
            label={
              <>
                <span className="scenario-trigger-name">{scenario.name || 'Без назви'}</span>
                <Icon name="down" size={16} />
              </>
            }
          >
            {(close) => (
              <>
                <div className="menu-label">Сценарії</div>
                {project.scenarios.map((item) => {
                  const count = project.modules.filter((module) => module.scenarioId === item.id).length
                  const run = (action: () => void) => () => {
                    action()
                    close()
                  }
                  return (
                    <div key={item.id} className={item.id === scenario.id ? 'menu-row is-current' : 'menu-row'}>
                      <button type="button" className="menu-row-main" onClick={run(() => onScenarioChange(item.id))}>
                        <span className="menu-row-check">{item.id === scenario.id ? <Icon name="check" size={14} /> : null}</span>
                        <span className="menu-row-text">
                          <strong>{item.name || 'Без назви'}</strong>
                          <small>{pluralize(count, 'модуль', 'модулі', 'модулів')}</small>
                        </span>
                      </button>
                      <IconButton
                        icon="edit"
                        label="Налаштування"
                        onClick={run(() => {
                          onScenarioChange(item.id)
                          onSelect({ kind: 'scenario' })
                        })}
                      />
                      <IconButton icon="copy" label="Дублювати" onClick={run(() => copyScenario(item.id))} />
                      <IconButton icon="trash" label="Видалити" tone="danger" onClick={run(() => removeScenario(item.id))} />
                    </div>
                  )
                })}
                <div className="menu-sep" />
                <MenuItem icon="plus" label="Новий сценарій" onClick={() => {
                    addScenario()
                    close()
                  }} />
              </>
            )}
          </Dropdown>
          <IconButton icon="edit" label="Налаштування сценарію" onClick={() => onSelect({ kind: 'scenario' })} />
        </div>

        <div className="structure-scroll">
          {modules.map((module) => {
            const moduleQuestions = questionsOf(module.id)
            const isCollapsed = collapsed[module.id]
            const meta = MECHANICS[module.mechanic]
            const isActive = workspaceModule?.id === module.id

            return (
              <section key={module.id} className="round-group" style={{ '--round': module.color } as CSSProperties}>
                <div className={isActive ? 'round-header is-active' : 'round-header'}>
                  <button
                    type="button"
                    className="round-toggle"
                    aria-expanded={!isCollapsed}
                    aria-label={isCollapsed ? 'Розгорнути модуль' : 'Згорнути модуль'}
                    onClick={() => setCollapsed((current) => ({ ...current, [module.id]: !isCollapsed }))}
                  >
                    <Icon name={isCollapsed ? 'right' : 'down'} size={14} />
                  </button>
                  <button
                    type="button"
                    className="round-name"
                    title={`${meta.name} · ${module.answerMode === 'simultaneous' ? 'усі одночасно' : 'по черзі'}`}
                    onClick={() => {
                      setSettingsOpen(true)
                      onSelect({ kind: 'module', id: module.id })
                    }}
                  >
                    <span className="module-emoji" aria-hidden="true">
                      {meta.emoji}
                    </span>
                    <span className="round-name-text">{module.name || meta.name}</span>
                    {rotatesTeams(module) ? <span className="mode-badge">по черзі</span> : null}
                  </button>
                  <span className="round-count">{moduleQuestions.length}</span>
                  <div className="row-actions">
                    <IconButton icon="plus" label="Додати питання в модуль" onClick={() => addQuestion(module)} />
                  </div>
                </div>

                {!isCollapsed ? (
                  <ul className="question-list">
                    {moduleQuestions.map((question) => {
                      const issues = questionIssues(module.mechanic, question)
                      const title =
                        module.mechanic === 'headline' ? question.answer : question.prompt || question.answer
                      const isSelected = selection?.kind === 'question' && selection.id === question.id
                      return (
                        <li key={question.id}>
                          <button
                            type="button"
                            className={isSelected ? 'question-item is-active' : 'question-item'}
                            aria-current={isSelected ? 'true' : undefined}
                            onClick={() => {
                              setSettingsOpen(false)
                              onSelect({ kind: 'question', id: question.id })
                            }}
                          >
                            <span className="question-number">{numbers.get(question.id)}</span>
                            <span className={title.trim() ? 'question-title' : 'question-title muted'}>
                              {title.trim() || 'Нове питання'}
                            </span>
                            {issues.length ? (
                              <span className="issue-dot" title={issues.join('\n')} aria-label="Є незаповнені поля" />
                            ) : null}
                          </button>
                        </li>
                      )
                    })}
                    {moduleQuestions.length === 0 ? (
                      <li>
                        <button type="button" className="question-item question-add" onClick={() => addQuestion(module)}>
                          <Icon name="plus" size={14} /> Додати перше питання
                        </button>
                      </li>
                    ) : null}
                  </ul>
                ) : null}
              </section>
            )
          })}
        </div>

        <button
          type="button"
          className={selection?.kind === 'new-module' ? 'btn btn-secondary btn-block' : 'btn btn-ghost btn-block'}
          onClick={() => onSelect({ kind: 'new-module' })}
        >
          <Icon name="plus" size={16} /> Новий модуль
        </button>
      </aside>

      <section className="editor-pane panel" aria-label="Редактор">
        {center}
      </section>

      <aside className="preview-pane" aria-label="Попередній перегляд">
        {workspaceModule && activeQuestion ? (
          <>
            <div className="preview-label">
              <Icon name="eye" size={14} /> Так побачать гравці
            </div>
            <QuestionPreview key={activeQuestion.id} module={workspaceModule} question={activeQuestion} />
          </>
        ) : null}
        {workspaceModule && (settingsOpen || !activeQuestion) ? (
          <>
            <div className="preview-label">
              <Icon name="eye" size={14} /> Заставка модуля
            </div>
            <ModuleIntro module={workspaceModule} questionCount={questionsOf(workspaceModule.id).length} />
          </>
        ) : null}
      </aside>
    </div>
  )
}
