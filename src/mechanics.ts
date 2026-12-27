import type { GameModule, MechanicId, ModuleSettings, Question, QuestionState, RevealMethod } from './types'

export type MechanicMeta = {
  emoji: string
  name: string
  short: string
  rules: string
  available: boolean
  /** Host awards points by clicking team chips. */
  usesAwards: boolean
  /** Questions carry their own point value. */
  usesPoints: boolean
}

export const MECHANICS: Record<MechanicId, MechanicMeta> = {
  classic: {
    emoji: '❓',
    name: 'Класика',
    short: 'Питання з варіантами відповіді',
    rules: 'Оберіть правильний варіант. Бали отримують усі, хто вгадав.',
    available: true,
    usesAwards: true,
    usesPoints: true,
  },
  music: {
    emoji: '🎵',
    name: 'Вгадай трек',
    short: 'Музика відкривається фрагментами',
    rules: 'Трек звучить короткими фрагментами, щоразу довшими. Що раніше вгадаєте — то більше балів.',
    available: true,
    usesAwards: true,
    usesPoints: true,
  },
  video: {
    emoji: '🎬',
    name: 'Вгадай відео',
    short: 'Фільм чи кліп за кількома секундами',
    rules: 'Показуємо короткі фрагменти відео, щоразу довші. Впізнайте фільм, серіал чи кліп — раніше вгадали, більше балів.',
    available: true,
    usesAwards: true,
    usesPoints: true,
  },
  clues: {
    emoji: '📝',
    name: 'Поганий опис',
    short: 'Вгадайте фільм за жахливим описом',
    rules: 'Відкриваємо описи фільму поступово: від найпоганішого до найточнішого. Правильну відповідь фіксуємо одразу, але ведучий може докрутити решту підказок для фану. Чим раніше вгадали — тим більше балів.',
    available: true,
    usesAwards: true,
    usesPoints: true,
  },
  pixel: {
    emoji: '🖼',
    name: 'Що на картинці?',
    short: 'Зображення відкривається поступово',
    rules: 'Картинка спочатку майже нерозбірлива і з кожним кроком стає чіткішою. Раніше вгадали — більше балів.',
    available: true,
    usesAwards: true,
    usesPoints: true,
  },
  headline: {
    emoji: '📰',
    name: 'Вгадай заголовок',
    short: 'Від заголовка лишились перші літери',
    rules: 'Від заголовка новини лишились тільки перші літери слів. За кожне вгадане слово — бали, а кожна підказка знецінює решту слів.',
    available: true,
    usesAwards: false,
    usesPoints: false,
  },
  wager: {
    emoji: '💰',
    name: 'Ставка',
    short: 'Ставите бали перед відповіддю',
    rules: 'Спершу тема, потім ставка. Правильна відповідь додає ставку до рахунку, неправильна — віднімає.',
    available: true,
    usesAwards: false,
    usesPoints: false,
  },
  final: {
    emoji: '🔥',
    name: 'Фінальний ризик',
    short: 'Одне питання, таємна ставка',
    rules: 'Одне питання і таємна ставка — аж до всіх набраних балів. Шанс перевернути гру!',
    available: true,
    usesAwards: false,
    usesPoints: false,
  },
  closest: {
    emoji: '🎯',
    name: 'Ближче за всіх',
    short: 'Числова відповідь — виграє найточніший',
    rules: 'Відповідь — число. Точно знати не обов’язково: бали отримує команда, що назвала найближче значення, а влучання в яблучко дає бонус.',
    available: true,
    usesAwards: false,
    usesPoints: false,
  },
  draw: {
    emoji: '🎨',
    name: 'Намалюй',
    short: 'Капітан малює на телефоні, інші вгадують',
    rules: 'Капітан команди, що малює, бачить слово на телефоні й малює його. Хто першим вгадає — отримує бали, а команда художника — бонус.',
    available: true,
    usesAwards: true,
    usesPoints: true,
  },
  blitz: {
    emoji: '⚡',
    name: 'Бліц',
    short: 'Хто перший натиснув — той відповідає',
    rules: 'Капітани тиснуть кнопку на телефоні. Відповідає найшвидший; помилився — хід переходить до наступного, а за помилку мінус бали.',
    available: true,
    usesAwards: false,
    usesPoints: true,
  },
  list: {
    emoji: '🧠',
    name: 'Назви якомога більше',
    short: 'Зберіть найбільше правильних відповідей за час',
    rules: 'За обмежений час назвіть якомога більше відповідей на тему. Кожна унікальна правильна відповідь приносить бали.',
    available: true,
    usesAwards: false,
    usesPoints: true,
  },
  topics: {
    emoji: '🗂',
    name: 'Вибір тем',
    short: 'Команди самі обирають тему й вартість',
    rules: 'Табло тем і вартостей: команди по черзі обирають питання. Модуль у розробці.',
    available: false,
    usesAwards: true,
    usesPoints: true,
  },
}

/** How a mechanic works with captains' phones. */
export const PHONE_SUPPORT: Record<MechanicId, 'none' | 'optional' | 'required'> = {
  classic: 'optional',
  music: 'optional',
  video: 'optional',
  clues: 'optional',
  pixel: 'optional',
  headline: 'none',
  wager: 'optional',
  final: 'optional',
  closest: 'optional',
  draw: 'required',
  blitz: 'required',
  list: 'optional',
  topics: 'none',
}

export const MECHANIC_ORDER: MechanicId[] = [
  'classic',
  'music',
  'video',
  'clues',
  'pixel',
  'headline',
  'wager',
  'final',
  'closest',
  'draw',
  'blitz',
  'list',
  'topics',
]

export const REVEAL_METHODS: { id: RevealMethod; name: string; hint: string }[] = [
  { id: 'pixelate', name: 'Пікселі', hint: 'Великі «пікселі» дрібнішають з кожним кроком' },
  { id: 'blur', name: 'Розмиття', hint: 'Сильне розмиття зменшується вдвічі' },
  { id: 'tiles', name: 'Плитки', hint: 'Плитки відкриваються у випадковому порядку' },
  { id: 'zoom', name: 'Зум', hint: 'Екстремальне наближення, яке поступово віддаляється' },
  { id: 'spotlight', name: 'Ліхтарики', hint: 'На темному тлі з’являються світлі плями' },
  { id: 'puzzle', name: 'Пазл', hint: 'Шматки перемішані й поступово стають на місце' },
  { id: 'sketch', name: 'Ескіз', hint: 'Спершу лише контури, потім проступають кольори' },
]

/** Shown in the method picker until the module has a picture of its own. */
export const SAMPLE_IMAGE =
  'https://images.unsplash.com/photo-1511739001486-6bfe10ce785f?auto=format&fit=crop&w=600&q=70'

export const DEFAULT_SETTINGS: ModuleSettings = {
  fragments: [2, 5, 10, 20],
  videoMuted: false,
  steps: 5,
  revealMethod: 'pixelate',
  betCap: 0,
  wordPoints: 100,
  hintPenalty: 20,
  closestPoints: 300,
  exactBonus: 200,
  drawerPoints: 100,
  drawSeconds: 60,
  wrongPenalty: 100,
}

export const normalize = (text: string) => text.trim().toLowerCase().replace(/\s+/g, ' ')

/** Exact, case- and punctuation-insensitive matching for list answers. */
export function normalizeListAnswer(text: string) {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLocaleLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

/** Unique submitted entries in team order; used for host adjudication and scoring. */
export function listEntries(texts: Record<string, string> | undefined, teamIds: string[]) {
  return teamIds.flatMap((teamId) => {
    const seen = new Set<string>()
    return (texts?.[teamId] ?? '')
      .split(/[\n;]+/)
      .flatMap((raw) => {
        const answer = raw.trim().replace(/^(?:[-*•]\s*|\d+[.)]\s*)/, '')
        const key = normalizeListAnswer(answer)
        if (!key || seen.has(key)) return []
        seen.add(key)
        return [{ id: `${teamId}::${key}`, teamId, answer }]
      })
  })
}

/** Steps a host can reveal before the answer (music fragments, picture stages). */
/** The bad descriptions that actually have text. */
export const filledClues = (question: Question) => (question.clues ?? []).filter((clue) => clue.trim())

export function stepCount(module: GameModule, question?: Question) {
  if (module.mechanic === 'clues') return Math.max(1, question ? filledClues(question).length : 3)
  if (module.mechanic === 'music' || module.mechanic === 'video') return Math.max(1, module.settings.fragments.length)
  if (module.mechanic === 'pixel') return Math.max(1, module.settings.steps)
  return 1
}

/** Points shrink linearly with every revealed step, rounded to tens. */
export function stepValue(points: number, step: number, steps: number) {
  return Math.max(0, Math.round((points * (steps - step)) / steps / 10) * 10)
}

export function headlineWords(text: string) {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => {
      const letter = word.match(/[\p{L}\p{N}]/u)?.[0] ?? word[0]
      return { word, initial: letter.toUpperCase() }
    })
}

/** Guessed words × points per word − opened words × hint penalty (can go below zero). */
export function headlineScore(module: GameModule, state: QuestionState) {
  return (state.guessed?.length ?? 0) * module.settings.wordPoints - (state.hints?.length ?? 0) * module.settings.hintPenalty
}

export function maxBet(module: GameModule, score: number) {
  const ceiling = Math.max(0, score)
  if (module.mechanic === 'wager' && module.settings.betCap > 0) return Math.min(module.settings.betCap, ceiling)
  return ceiling
}

export function questionIssues(mechanic: MechanicId, question: Question): string[] {
  const issues: string[] = []
  const usesOptions = mechanic === 'classic' || mechanic === 'wager' || mechanic === 'final'

  if (usesOptions) {
    if (!question.prompt.trim()) issues.push('Немає тексту питання')
  }
  if (usesOptions) {
    if (question.options.filter((option) => option.trim()).length < 2) issues.push('Потрібно щонайменше 2 варіанти')
    if (!question.options[question.correctIndex]?.trim()) issues.push('Правильна відповідь порожня')
    if (question.mediaType !== 'none' && !question.mediaUrl.trim()) issues.push('Не вказано посилання на медіа')
  }
  if (mechanic === 'music' || mechanic === 'video' || mechanic === 'pixel') {
    if (!question.mediaUrl.trim())
      issues.push(mechanic === 'music' ? 'Додайте посилання на трек' : mechanic === 'video' ? 'Додайте посилання на відео' : 'Додайте зображення')
    if (!question.answer.trim()) issues.push('Вкажіть правильну відповідь')
  }
  if (mechanic === 'clues') {
    if (filledClues(question).length < 2) issues.push('Потрібно щонайменше 2 описи')
    if (!question.answer.trim()) issues.push('Вкажіть правильну відповідь')
  }
  if (mechanic === 'closest') {
    if (!question.prompt.trim()) issues.push('Немає тексту питання')
    if (!Number.isFinite(parseNumber(question.answer))) issues.push('Відповідь має бути числом')
  }
  if (mechanic === 'list') {
    if (!question.prompt.trim()) issues.push('Вкажіть тему або завдання')
    if (!(question.acceptedAnswers ?? []).some((answer) => normalizeListAnswer(answer))) issues.push('Додайте хоча б одну правильну відповідь')
  }
  if (mechanic === 'draw' && !question.answer.trim()) issues.push('Вкажіть слово, яке треба намалювати')
  if (mechanic === 'blitz') {
    if (!question.prompt.trim()) issues.push('Немає тексту питання')
    if (!question.answer.trim()) issues.push('Вкажіть правильну відповідь')
  }
  if (mechanic === 'headline' && headlineWords(question.answer).length < 2) issues.push('Заголовок має містити хоча б 2 слова')
  return issues
}

const sum = (deltas: Record<string, number>, teamId: string, value: number) => {
  deltas[teamId] = (deltas[teamId] ?? 0) + value
}

/** Points each team won or lost on one question. */
export function questionDeltas(
  module: GameModule,
  question: Question,
  state: QuestionState | undefined,
  teamIds: string[],
) {
  const deltas: Record<string, number> = {}
  if (!state) return deltas
  const { settings } = module

  switch (module.mechanic) {
    case 'classic':
    case 'music':
    case 'video':
    case 'clues':
    case 'pixel':
    case 'list':
      for (const [teamId, value] of Object.entries(state.awards ?? {})) sum(deltas, teamId, value)
      break

    case 'headline':
      if (state.revealed && state.playerId) {
        const score = headlineScore(module, state)
        if (score) sum(deltas, state.playerId, score)
      }
      break

    case 'wager':
    case 'final':
      if (!state.revealed) break
      for (const [teamId, bet] of Object.entries(state.bets ?? {})) {
        if (bet > 0) sum(deltas, teamId, state.correct?.includes(teamId) ? bet : -bet)
      }
      break

    case 'closest':
      if (!state.revealed) break
      for (const winner of closestWinners(parseNumber(question.answer), state, teamIds).winners) {
        sum(deltas, winner.teamId, settings.closestPoints + (winner.distance === 0 ? settings.exactBonus : 0))
      }
      break

    case 'draw': {
      const guessers = Object.entries(state.awards ?? {})
      for (const [teamId, value] of guessers) sum(deltas, teamId, value)
      if (guessers.length && state.drawerId) sum(deltas, state.drawerId, settings.drawerPoints)
      break
    }

    case 'blitz':
      for (const [teamId, verdict] of Object.entries(state.judged ?? {})) {
        sum(deltas, teamId, verdict === 'right' ? question.points : -settings.wrongPenalty)
      }
      break

    case 'topics':
      break
  }
  return deltas
}

/** Accepts "8 848", "8848,5", "1e3". */
export function parseNumber(text: string) {
  const cleaned = text.replace(/\s/g, '').replace(',', '.')
  return cleaned ? Number(cleaned) : NaN
}

/** Teams whose guess is nearest to the answer (ties share the win). */
export function closestWinners(answer: number, state: QuestionState, teamIds: string[]) {
  const guesses = teamIds
    .filter((teamId) => Number.isFinite(state.numbers?.[teamId]))
    .map((teamId) => ({ teamId, value: state.numbers![teamId], distance: Math.abs(state.numbers![teamId] - answer) }))
    .sort((a, b) => a.distance - b.distance)
  const best = guesses[0]?.distance
  return { guesses, winners: Number.isFinite(answer) && guesses.length ? guesses.filter((guess) => guess.distance === best) : [] }
}

/** Mechanics where captains can type a free answer on their phones before the reveal. */
export const WRITTEN_ANSWER_MECHANICS: MechanicId[] = ['music', 'video', 'clues', 'pixel', 'draw']

const looseText = (text: string) =>
  normalize(text)
    .replace(/ё/g, 'е')
    .replace(/[’'ʼ`"«»„“”.,!?;:()\-–—]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

/** A forgiving match for typed answers: case, punctuation and partial titles ("Bohemian Rhapsody" for "Queen — Bohemian Rhapsody"). */
export function answerMatches(text: string, answer: string) {
  const given = looseText(text)
  const right = looseText(answer)
  if (!given || !right) return false
  if (given === right) return true
  const shorter = given.length < right.length ? given : right
  const longer = shorter === given ? right : given
  return shorter.length >= 4 && longer.includes(shorter)
}

/**
 * Mechanics that take an optional illustration in `question.image`. Classic, wager and final
 * already have a media field; in pixel and video the picture/clip is the question itself.
 */
export const ILLUSTRATED_MECHANICS: MechanicId[] = ['music', 'clues', 'headline', 'closest', 'draw', 'blitz']

/** Draw shows its illustration only after the reveal — before it, a picture would give the word away. */
export const illustrationVisible = (mechanic: MechanicId, revealed: boolean) =>
  ILLUSTRATED_MECHANICS.includes(mechanic) && (mechanic !== 'draw' || revealed)

/** Mechanics always played by one team per question, teams taking turns (whatever the answer-mode setting says). */
export const ONE_TEAM_MECHANICS: MechanicId[] = ['draw', 'headline']

export const rotatesTeams = (module: GameModule) => module.answerMode === 'sequential' || ONE_TEAM_MECHANICS.includes(module.mechanic)
