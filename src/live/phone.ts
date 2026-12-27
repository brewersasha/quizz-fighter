import { playableOptions } from '../data'
import { MECHANICS, WRITTEN_ANSWER_MECHANICS, answerMatches, maxBet, parseNumber, stepCount, stepValue } from '../mechanics'
import type { GameModule, Question, QuestionState, Team } from '../types'
import type { HostSync, PhoneScreen, Submission, TeamPrivate } from './protocol'
import { formatNumber } from '../format'

export type PhoneContext = {
  module: GameModule
  question: Question | null
  state: QuestionState
  teams: Team[]
  scoresBefore: Record<string, number>
  deltas: Record<string, number>
  turnTeam: Team | null
  /** draw: the team whose captain draws this question. */
  drawer: Team | null
}

function revealText(module: GameModule, question: Question) {
  switch (module.mechanic) {
    case 'classic':
    case 'wager':
    case 'final': {
      const { options, correctIndex } = playableOptions(question)
      return options[correctIndex]
    }
    case 'closest': {
      const value = parseNumber(question.answer)
      return `${Number.isFinite(value) ? formatNumber(value) : question.answer} ${question.unit ?? ''}`.trim()
    }
    case 'list':
      return 'Раунд завершено'
    default:
      return question.answer
  }
}

/** What captains' phones show for the current host screen. */
export function phoneSync(ctx: PhoneContext | null, teams: Team[]): HostSync {
  const teamInfo = teams.map(({ id, name, color }) => ({ id, name, color }))
  const byTeam: Record<string, TeamPrivate> = {}
  const result = (screen: PhoneScreen): HostSync => ({ teams: teamInfo, screen, byTeam })

  if (!ctx) return result({ kind: 'lobby', title: 'Чекаємо на старт гри', emoji: '🎮' })
  const { module, question, state } = ctx
  const meta = MECHANICS[module.mechanic]

  if (!question) return result({ kind: 'lobby', title: module.name, text: meta.rules, emoji: meta.emoji })

  if (state.revealed) {
    for (const team of teams) byTeam[team.id] = { delta: ctx.deltas[team.id] ?? 0 }
    return result({ kind: 'reveal', title: 'Правильна відповідь', text: revealText(module, question), explanation: question.explanation?.trim() || undefined })
  }

  const blockOthers = () => {
    if (!ctx.turnTeam) return
    for (const team of teams) {
      if (team.id !== ctx.turnTeam.id) byTeam[team.id] = { ...byTeam[team.id], blocked: `Відповідає «${ctx.turnTeam.name}»` }
    }
  }
  const echo = (values: Record<string, string | number> | undefined) => {
    for (const team of teams) {
      const value = values?.[team.id]
      if (value !== undefined && value !== '') byTeam[team.id] = { ...byTeam[team.id], value: String(value) }
    }
  }
  // Written answers are locked once the host puts them on the big screen.
  const collected = (): HostSync => {
    echo(state.texts)
    return result({ kind: 'lobby', title: 'Відповіді на екрані', text: 'Зараз ведучий покаже правильну відповідь 👀', emoji: meta.emoji })
  }
  const options = (): HostSync => {
    echo(state.answers)
    return result({ kind: 'options', qid: question.id, prompt: question.prompt, options: playableOptions(question).options })
  }

  switch (module.mechanic) {
    case 'classic':
      if (module.answerMode === 'sequential') blockOthers()
      return options()

    case 'wager':
    case 'final':
      if ((state.phase ?? 'bet') === 'bet') {
        for (const team of teams) byTeam[team.id] = { maxBet: maxBet(module, ctx.scoresBefore[team.id] ?? 0) }
        echo(state.bets)
        return result({
          kind: 'bet',
          qid: question.id,
          prompt: module.mechanic === 'final' ? 'Таємна ставка. Питання — після ставок.' : question.prompt,
          secret: module.mechanic === 'final',
        })
      }
      return options()

    case 'closest':
      echo(state.numbers)
      return result({ kind: 'number', qid: question.id, prompt: question.prompt, unit: question.unit ?? '' })

    case 'music':
    case 'video':
    case 'clues':
    case 'pixel':
      if (state.phase === 'answers') return collected()
      if (module.answerMode === 'sequential') blockOthers()
      echo(state.texts)
      if (module.mechanic === 'clues' || module.mechanic === 'pixel') {
        for (const team of teams) {
          if (state.texts?.[team.id] !== undefined) byTeam[team.id] = { ...byTeam[team.id], locked: true }
        }
      }
      return result({ kind: 'text', qid: question.id, prompt: question.prompt || 'Ваша відповідь', placeholder: 'Ваша відповідь' })

    case 'list':
      if (state.phase === 'answers') {
        for (const team of teams) {
          const answers = (state.listAnswers ?? []).filter((entry) => entry.teamId === team.id).map((entry) => entry.answer)
          if (answers.length) byTeam[team.id] = { ...byTeam[team.id], answers }
        }
        return result({ kind: 'lobby', title: 'Раунд завершено', text: 'Ведучий готується перевірити відповіді. Слідкуйте за екраном 👀', emoji: meta.emoji })
      }
      if (module.answerMode === 'sequential') blockOthers()
      for (const team of teams) {
        const answers = (state.listAnswers ?? []).filter((entry) => entry.teamId === team.id).map((entry) => entry.answer)
        if (answers.length) byTeam[team.id] = { answers }
      }
      return result({ kind: 'list', qid: question.id, prompt: question.prompt, placeholder: 'Введіть варіант', active: state.phase === 'question' })

    case 'draw': {
      if (!ctx.drawer) break
      if (state.phase === 'answers') return collected()
      echo(state.texts)
      // Drawing time over: the artist's pad closes, the others keep typing guesses.
      byTeam[ctx.drawer.id] =
        state.phase === 'guessing' ? { blocked: 'Час малювати вийшов — команди відповідають' } : { word: question.answer }
      return result({ kind: 'draw', qid: question.id, drawerId: ctx.drawer.id, prompt: question.prompt })
    }

    case 'blitz': {
      const order = state.buzzes ?? []
      order.forEach((buzz, index) => (byTeam[buzz.teamId] = { buzzPlace: index + 1 }))
      return result({ kind: 'buzz', qid: question.id, prompt: question.prompt })
    }
  }

  return result({ kind: 'lobby', title: module.name, text: 'Відповідайте вголос — ведучий усе бачить 👀', emoji: meta.emoji })
}

/** Writes an answer from a captain's phone into the question state; ignores anything that doesn't fit the moment. */
export function applySubmission(
  ctx: PhoneContext,
  state: QuestionState,
  teamId: string,
  submission: Submission,
  at: number,
): QuestionState {
  const { module, question } = ctx
  if (!question || state.revealed) return state

  switch (submission.kind) {
    case 'option': {
      const accepts =
        (module.mechanic === 'classic' && !(module.answerMode === 'sequential' && ctx.turnTeam && ctx.turnTeam.id !== teamId)) ||
        ((module.mechanic === 'wager' || module.mechanic === 'final') && state.phase === 'question')
      return accepts ? { ...state, answers: { ...state.answers, [teamId]: submission.value } } : state
    }
    case 'text': {
      const isList = module.mechanic === 'list'
      const text = submission.value.slice(0, isList ? 100 : 120)
      if ((!WRITTEN_ANSWER_MECHANICS.includes(module.mechanic) && !isList) || state.phase === 'answers') return state
      if (module.mechanic === 'draw' && ctx.drawer?.id === teamId) return state
      if (module.mechanic !== 'draw' && module.answerMode === 'sequential' && ctx.turnTeam && ctx.turnTeam.id !== teamId) return state
      if (!text.trim()) return state
      if (isList) {
        if (state.phase !== 'question') return state
        const answer = text.trim().split(/[\r\n;]/)[0].trim().slice(0, 100)
        if (!answer) return state
        const answers = state.listAnswers ?? []
        return {
          ...state,
          listAnswers: [...answers, { id: `${teamId}:${at}:${answers.length}`, teamId, answer, at }],
        }
      }
      if ((module.mechanic === 'clues' || module.mechanic === 'pixel') && state.texts?.[teamId] !== undefined) return state

      const alreadyCorrect = module.mechanic === 'clues' && state.clueCorrect?.includes(teamId)
      if (alreadyCorrect) return state

      const exactMatch = module.mechanic === 'clues' && answerMatches(text, question.answer)
      const submittedStep = state.step ?? 0
      const textSteps = { ...state.textSteps, [teamId]: submittedStep }
      const textPoints = module.mechanic === 'clues' || module.mechanic === 'pixel'
        ? { ...state.textPoints, [teamId]: stepValue(question.points, submittedStep, stepCount(module, question)) }
        : state.textPoints

      return {
        ...state,
        texts: { ...state.texts, [teamId]: text },
        textSteps,
        textPoints,
        clueCorrect: exactMatch
          ? [...new Set([...(state.clueCorrect ?? []), teamId])]
          : state.clueCorrect,
      }
    }
    case 'bet': {
      if ((module.mechanic !== 'wager' && module.mechanic !== 'final') || (state.phase ?? 'bet') !== 'bet') return state
      const limit = maxBet(module, ctx.scoresBefore[teamId] ?? 0)
      return { ...state, bets: { ...state.bets, [teamId]: Math.min(limit, Math.max(0, Math.round(submission.value))) } }
    }
    case 'number':
      if (module.mechanic !== 'closest' || !Number.isFinite(submission.value)) return state
      return { ...state, numbers: { ...state.numbers, [teamId]: submission.value } }
    case 'drawing':
      if (module.mechanic !== 'draw' || ctx.drawer?.id !== teamId || (state.phase && state.phase !== 'drawing')) return state
      return { ...state, drawing: submission.value }
    case 'buzz':
      if (module.mechanic !== 'blitz' || state.buzzes?.some((buzz) => buzz.teamId === teamId)) return state
      return { ...state, buzzes: [...(state.buzzes ?? []), { teamId, at }] }
  }
}
