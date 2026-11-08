import { newModule, uid } from './data'
import type { Project, Scenario } from './types'

/** Pure scenario operations shared by the home page and the builder. */

export function createScenario(project: Project): { project: Project; id: string } {
  const scenario: Scenario = { id: uid(), name: 'Новий сценарій', description: '', minTeams: 2, maxTeams: 6 }
  return {
    id: scenario.id,
    project: {
      ...project,
      scenarios: [...project.scenarios, scenario],
      modules: [...project.modules, { ...newModule(scenario.id, 'classic', 0), name: 'Розминка' }],
    },
  }
}

export function duplicateScenario(project: Project, id: string): { project: Project; id: string } {
  const source = project.scenarios.find((scenario) => scenario.id === id)
  if (!source) return { project, id }
  const copy: Scenario = { ...source, id: uid(), name: `${source.name} (копія)` }
  const moduleIds = new Map(
    project.modules.filter((module) => module.scenarioId === id).map((module) => [module.id, uid()]),
  )
  return {
    id: copy.id,
    project: {
      ...project,
      scenarios: [...project.scenarios, copy],
      modules: [
        ...project.modules,
        ...project.modules
          .filter((module) => moduleIds.has(module.id))
          .map((module) => ({ ...module, id: moduleIds.get(module.id)!, scenarioId: copy.id, settings: { ...module.settings } })),
      ],
      questions: [
        ...project.questions,
        ...project.questions
          .filter((question) => moduleIds.has(question.moduleId))
          .map((question) => ({ ...question, id: uid(), moduleId: moduleIds.get(question.moduleId)! })),
      ],
    },
  }
}

export function deleteScenario(project: Project, id: string): Project {
  const moduleIds = new Set(project.modules.filter((module) => module.scenarioId === id).map((module) => module.id))
  return {
    ...project,
    scenarios: project.scenarios.filter((scenario) => scenario.id !== id),
    modules: project.modules.filter((module) => !moduleIds.has(module.id)),
    questions: project.questions.filter((question) => !moduleIds.has(question.moduleId)),
  }
}

export function scenarioStats(project: Project, id: string) {
  const modules = project.modules.filter((module) => module.scenarioId === id)
  const moduleIds = new Set(modules.map((module) => module.id))
  const questions = project.questions.filter((question) => moduleIds.has(question.moduleId))
  return { modules, questions }
}
