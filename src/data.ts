import { DEFAULT_SETTINGS, MECHANICS, questionDeltas } from './mechanics'
import type { GameModule, GameSession, MechanicId, Project, Question, Scenario } from './types'

export const MAX_OPTIONS = 6
export const MIN_OPTIONS = 2
export const POINT_PRESETS = [100, 200, 300, 500]
export const TIME_PRESETS = [0, 15, 30, 60]
export const PALETTE = ['#6366f1', '#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#ec4899', '#8b5cf6', '#14b8a6']
export const OPTION_COLORS = ['#e8262f', '#2160ff', '#1fa83c', '#8a2be2', '#ff7a00', '#0fb5ae']

export const uid = () => Math.random().toString(36).slice(2, 10)

export const optionLetter = (index: number) => String.fromCharCode(65 + index)

export function newQuestion(module: GameModule): Question {
  const base: Question = {
    id: uid(),
    moduleId: module.id,
    prompt: '',
    mediaType: 'none',
    mediaUrl: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    answer: '',
    startAt: 0,
    points: 100,
    timeLimit: 30,
  }
  switch (module.mechanic) {
    case 'music':
      return { ...base, prompt: 'Назвіть виконавця і трек', mediaType: 'video', points: 500, timeLimit: 0 }
    case 'video':
      return { ...base, prompt: 'Що це за фільм?', mediaType: 'video', points: 500, timeLimit: 0 }
    case 'clues':
      return { ...base, prompt: 'Що це за фільм?', clues: ['', '', ''], points: 300, timeLimit: 0 }
    case 'pixel':
      return { ...base, prompt: 'Що на картинці?', mediaType: 'image', points: 500, timeLimit: 0 }
    case 'headline':
      return { ...base, timeLimit: 0 }
    case 'final':
      return { ...base, timeLimit: 60 }
    case 'closest':
      return { ...base, timeLimit: 30, unit: '' }
    case 'draw':
      return { ...base, prompt: 'Тварини', points: 200, timeLimit: 60 }
    case 'list':
      return { ...base, prompt: 'Назвіть якомога більше…', acceptedAnswers: [], points: 100, timeLimit: 60 }
    case 'blitz':
      return { ...base, timeLimit: 0 }
    default:
      return base
  }
}

export function newModule(scenarioId: string, mechanic: MechanicId, index: number): GameModule {
  return {
    id: uid(),
    scenarioId,
    name: MECHANICS[mechanic].name,
    color: PALETTE[index % PALETTE.length],
    mechanic,
    answerMode: 'simultaneous',
    settings: { ...DEFAULT_SETTINGS, fragments: [...DEFAULT_SETTINGS.fragments] },
  }
}

export function playableOptions(question: Question) {
  const options: string[] = []
  let correctIndex = -1
  question.options.forEach((option, index) => {
    if (!option.trim()) return
    if (index === question.correctIndex) correctIndex = options.length
    options.push(option)
  })
  return { options, correctIndex }
}

export function youtubeId(url: string) {
  return (
    url.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/))([A-Za-z0-9_-]{11})/)?.[1] ?? null
  )
}

export function toVideoEmbed(url: string): { kind: 'iframe' | 'file'; src: string } {
  const id = youtubeId(url)
  if (id) return { kind: 'iframe', src: `https://www.youtube.com/embed/${id}` }
  if (/\.(mp4|webm|ogg|mp3|m4a|wav)(\?.*)?$/i.test(url)) return { kind: 'file', src: url }
  return { kind: 'iframe', src: url }
}

export function teamScores(session: GameSession, project: Project) {
  const scores: Record<string, number> = Object.fromEntries(session.teamIds.map((id) => [id, 0]))
  for (const step of session.steps) {
    if (step.kind !== 'question') continue
    const module = project.modules.find((item) => item.id === step.moduleId)
    if (!module) continue
    const question = project.questions.find((item) => item.id === step.questionId)
    if (!question) continue
    const deltas = questionDeltas(module, question, session.states[step.questionId], session.teamIds)
    for (const [teamId, value] of Object.entries(deltas)) if (teamId in scores) scores[teamId] += value
  }
  return scores
}

export function pluralize(count: number, one: string, few: string, many: string) {
  const mod10 = count % 10
  const mod100 = count % 100
  if (mod10 === 1 && mod100 !== 11) return `${count} ${one}`
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return `${count} ${few}`
  return `${count} ${many}`
}

export function isProject(value: unknown): value is Project {
  if (!value || typeof value !== 'object') return false
  const candidate = value as Partial<Project>
  return (
    candidate.version === 3 &&
    Array.isArray(candidate.scenarios) &&
    Array.isArray(candidate.modules) &&
    Array.isArray(candidate.questions) &&
    Array.isArray(candidate.teams)
  )
}

type LegacyProject = {
  version: 2
  rounds: { id: string; name: string; color: string }[]
  questions: (Omit<Question, 'moduleId' | 'answer' | 'startAt'> & { roundId: string })[]
  teams: Project['teams']
  scenarios: (Scenario & { answerMode: GameModule['answerMode']; roundIds: string[] })[]
}

/**
 * Brings a saved v3 project up to date: settings added later get their defaults, and modules of
 * retired mechanics ("Правда чи вигадка", "Більшість") become classic ones instead of vanishing —
 * a bluff's truth and ready-made fakes turn into answer options.
 */
function retireMechanics(project: Project): Project {
  const retired = new Set(['bluff', 'majority'])
  const legacyIds = new Set(project.modules.filter((module) => retired.has(module.mechanic)).map((module) => module.id))
  const bluffIds = new Set(project.modules.filter((module) => (module.mechanic as string) === 'bluff').map((module) => module.id))
  return {
    ...project,
    modules: project.modules.map((module) => ({
      ...module,
      mechanic: legacyIds.has(module.id) ? 'classic' : module.mechanic,
      settings: { ...DEFAULT_SETTINGS, ...module.settings },
    })),
    questions: project.questions.map((question) => {
      const { decoys, ...rest } = question as Question & { decoys?: string[] }
      if (!bluffIds.has(question.moduleId) || question.options.some((option) => option.trim())) return rest
      const options = (decoys ?? []).filter((option) => option.trim())
      // The truth goes to a stable but unpredictable slot, so it isn't always "A".
      const slot = [...question.id].reduce((sum, char) => sum + char.charCodeAt(0), 0) % (options.length + 1)
      if (question.answer.trim()) options.splice(slot, 0, question.answer)
      return { ...rest, prompt: question.prompt.replace(/_{2,}/g, '…'), options, correctIndex: question.answer.trim() ? slot : 0 }
    }),
  }
}

/** v2 had shared rounds; v3 gives every scenario its own modules, so rounds are copied per scenario. */
export function migrateProject(value: unknown): Project | null {
  if (isProject(value)) return retireMechanics(value)
  const legacy = value as Partial<LegacyProject> | null
  if (!legacy || legacy.version !== 2 || !Array.isArray(legacy.rounds) || !Array.isArray(legacy.scenarios)) return null

  const project: Project = { version: 3, scenarios: [], modules: [], questions: [], teams: legacy.teams ?? [] }
  for (const scenario of legacy.scenarios) {
    project.scenarios.push({
      id: scenario.id,
      name: scenario.name,
      description: scenario.description,
      minTeams: scenario.minTeams,
      maxTeams: scenario.maxTeams,
    })
    for (const round of legacy.rounds.filter((item) => scenario.roundIds.includes(item.id))) {
      const module: GameModule = {
        ...newModule(scenario.id, 'classic', project.modules.length),
        name: round.name,
        color: round.color,
        answerMode: scenario.answerMode,
      }
      project.modules.push(module)
      for (const question of legacy.questions ?? []) {
        if (question.roundId !== round.id) continue
        const { roundId: _roundId, ...rest } = question
        project.questions.push({ ...rest, id: uid(), moduleId: module.id, answer: '', startAt: 0 })
      }
    }
  }
  return project
}

const settings = (patch: Partial<GameModule['settings']> = {}) => ({ ...DEFAULT_SETTINGS, ...patch })

const q = (moduleId: string, patch: Partial<Question>): Question => ({
  id: uid(),
  moduleId,
  prompt: '',
  mediaType: 'none',
  mediaUrl: '',
  options: [],
  correctIndex: 0,
  answer: '',
  startAt: 0,
  points: 100,
  timeLimit: 30,
  ...patch,
})

export const seedProject: Project = {
  version: 3,
  scenarios: [
    {
      id: 's-party',
      name: 'Вечір з друзями',
      description: 'Демо всіх механік: від розминки до фінального ризику.',
      minTeams: 2,
      maxTeams: 6,
    },
    {
      id: 's-duel',
      name: 'Класична дуель',
      description: 'Коротка гра, команди відповідають по черзі.',
      minTeams: 2,
      maxTeams: 4,
    },
  ],
  modules: [
    { id: 'm-warmup', scenarioId: 's-party', name: 'Розминка', color: '#6366f1', mechanic: 'classic', answerMode: 'simultaneous', settings: settings() },
    { id: 'm-pixel', scenarioId: 's-party', name: 'Що на картинці?', color: '#3b82f6', mechanic: 'pixel', answerMode: 'simultaneous', settings: settings() },
    { id: 'm-music', scenarioId: 's-party', name: 'Вгадай трек', color: '#ec4899', mechanic: 'music', answerMode: 'simultaneous', settings: settings() },
    { id: 'm-video', scenarioId: 's-party', name: 'Вгадай відео', color: '#f43f5e', mechanic: 'video', answerMode: 'simultaneous', settings: settings() },
    { id: 'm-clues', scenarioId: 's-party', name: 'Поганий опис', color: '#a855f7', mechanic: 'clues', answerMode: 'simultaneous', settings: settings() },
    { id: 'm-headline', scenarioId: 's-party', name: 'Заголовки', color: '#14b8a6', mechanic: 'headline', answerMode: 'simultaneous', settings: settings() },
    { id: 'm-closest', scenarioId: 's-party', name: 'Ближче за всіх', color: '#f97316', mechanic: 'closest', answerMode: 'simultaneous', settings: settings() },
    { id: 'm-draw', scenarioId: 's-party', name: 'Намалюй', color: '#06b6d4', mechanic: 'draw', answerMode: 'sequential', settings: settings() },
    { id: 'm-blitz', scenarioId: 's-party', name: 'Бліц', color: '#eab308', mechanic: 'blitz', answerMode: 'simultaneous', settings: settings() },
    { id: 'm-wager', scenarioId: 's-party', name: 'Ставка', color: '#f59e0b', mechanic: 'wager', answerMode: 'simultaneous', settings: settings({ betCap: 500 }) },
    { id: 'm-final', scenarioId: 's-party', name: 'Фінальний ризик', color: '#ef4444', mechanic: 'final', answerMode: 'simultaneous', settings: settings() },
    { id: 'm-duel', scenarioId: 's-duel', name: 'Загальні знання', color: '#6366f1', mechanic: 'classic', answerMode: 'sequential', settings: settings() },
  ],
  questions: [
    q('m-warmup', { id: 'q-1', prompt: 'Яка планета Сонячної системи найбільша?', options: ['Сатурн', 'Юпітер', 'Нептун', 'Земля'], correctIndex: 1 }),
    q('m-warmup', { id: 'q-2', prompt: 'Скільки струн у класичної гітари?', options: ['4', '5', '6', '7'], correctIndex: 2, timeLimit: 15 }),
    q('m-pixel', {
      id: 'q-3',
      prompt: 'Що на картинці?',
      mediaType: 'image',
      mediaUrl: 'https://images.unsplash.com/photo-1511739001486-6bfe10ce785f?auto=format&fit=crop&w=1200&q=80',
      answer: 'Ейфелева вежа',
      points: 500,
      timeLimit: 0,
    }),
    q('m-music', {
      id: 'q-4',
      prompt: 'Назвіть виконавця і трек',
      mediaType: 'video',
      mediaUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
      answer: 'Rick Astley — Never Gonna Give You Up',
      startAt: 43,
      points: 500,
      timeLimit: 0,
    }),
    q('m-video', {
      id: 'q-18',
      prompt: 'Що це за мультфільм?',
      mediaType: 'video',
      mediaUrl: 'https://www.youtube.com/watch?v=aqz-KE-bpKQ',
      answer: 'Big Buck Bunny',
      startAt: 60,
      points: 500,
      timeLimit: 0,
    }),
    q('m-clues', {
      id: 'q-19',
      prompt: 'Що це за фільм?',
      clues: [
        'Дорогий круїз закінчується погано через погану погоду',
        'Бідний художник малює багату дівчину, а потім вона не ділиться дверима',
        'Стара пані викидає дуже дорогу прикрасу в океан замість того, щоб її продати',
      ],
      answer: 'Титанік',
      points: 300,
      timeLimit: 0,
    }),
    q('m-headline', { id: 'q-5', prompt: 'Історія, 1815 рік', answer: 'Наполеон пішов на штурм під Ватерлоо', timeLimit: 0 }),
    q('m-closest', { id: 'q-12', prompt: 'Яка висота Евересту?', answer: '8849', unit: 'м', timeLimit: 30 }),
    q('m-closest', { id: 'q-13', prompt: 'У якому році відкрили Київське метро?', answer: '1960', unit: 'рік', timeLimit: 30 }),
    q('m-draw', { id: 'q-14', prompt: 'Тварини', answer: 'Жираф', points: 200, timeLimit: 60 }),
    q('m-draw', { id: 'q-15', prompt: 'Предмети', answer: 'Парасолька', points: 200, timeLimit: 60 }),
    q('m-blitz', { id: 'q-16', prompt: 'Столиця Австралії?', answer: 'Канберра', points: 200, timeLimit: 0 }),
    q('m-blitz', { id: 'q-17', prompt: 'Скільки ніг у павука?', answer: '8', points: 200, timeLimit: 0 }),
    q('m-wager', { id: 'q-8', prompt: 'Скільки кісток у тілі дорослої людини?', options: ['186', '206', '226', '246'], correctIndex: 1 }),
    q('m-final', { id: 'q-9', prompt: 'Яка країна має найбільше часових поясів (з урахуванням заморських територій)?', options: ['Росія', 'США', 'Франція', 'Велика Британія'], correctIndex: 2, timeLimit: 60 }),
    q('m-duel', { id: 'q-10', prompt: 'Яка найдовша річка в Європі?', options: ['Дунай', 'Волга', 'Дніпро', 'Рейн'], correctIndex: 1 }),
    q('m-duel', { id: 'q-11', prompt: 'Хімічний символ золота?', options: ['Ag', 'Au', 'Gd', 'Go'], correctIndex: 1 }),
  ],
  teams: [
    { id: 't-1', name: 'Червоні вовки', color: '#ef4444' },
    { id: 't-2', name: 'Нічні сови', color: '#3b82f6' },
    { id: 't-3', name: 'Сонячні', color: '#f59e0b' },
  ],
}
