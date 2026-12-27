import { playableOptions } from '../../data'
import { answerMatches, listEntries, stepCount, stepValue } from '../../mechanics'
import type { QuestionState, Team } from '../../types'
import type { StageControls, StageProps } from './types'
import { formatNumber } from '../../format'

const reveal = (props: StageProps, label = 'Показати відповідь'): StageControls['primary'] => ({
  label,
  icon: 'eye',
  run: () => props.update((state) => ({ ...state, revealed: true })),
})

// ---------- classic, music, pixel: host clicks the teams that guessed

export function currentValue({ module, question, state }: StageProps) {
  if (module.mechanic === 'classic') return question.points
  return stepValue(question.points, Math.max(0, state.step ?? 0), stepCount(module, question))
}

function awardChip(props: StageProps): StageControls['chip'] {
  const valueForTeam = (team: Team) => {
    if (props.module.mechanic !== 'clues' && props.module.mechanic !== 'pixel') return currentValue(props)
    const submittedStep = props.state.textSteps?.[team.id]
    if (submittedStep === undefined) return currentValue(props)
    return props.state.textPoints?.[team.id] ?? stepValue(props.question.points, submittedStep, stepCount(props.module, props.question))
  }
  return {
    label: (team) => `+${formatNumber(valueForTeam(team))}`,
    active: (team) => team.id in (props.state.awards ?? {}),
    toggle: (team) =>
      props.update((state) => {
        const awards = { ...state.awards }
        if (team.id in awards) delete awards[team.id]
        else awards[team.id] = valueForTeam(team)
        return { ...state, awards }
      }),
  }
}

/** Teams grouped by the option they picked on their phones. */
export function phoneVoters({ state, teams }: StageProps) {
  const groups: Team[][] = []
  for (const team of teams) {
    const answer = state.answers?.[team.id]
    if (answer !== undefined) (groups[answer] ??= []).push(team)
  }
  return groups
}

/** Toggles the locked-in option; clicking the same one again clears it. */
export const pickOption = (props: StageProps) => (index: number) =>
  props.update((state) => ({ ...state, picked: state.picked === index ? undefined : index }))

export function classicControls(props: StageProps): StageControls {
  const { state, question, turnTeam } = props
  if (state.revealed) return { primary: null, chip: awardChip(props), timer: false }
  return {
    primary: {
      label: 'Показати відповідь',
      icon: 'eye',
      // Score what is already known: the host's locked-in pick for the team on turn, and phone answers.
      run: () =>
        props.update((current) => {
          const correctIndex = playableOptions(question).correctIndex
          const awards = { ...current.awards }
          if (current.picked === correctIndex && turnTeam) awards[turnTeam.id] = question.points
          for (const [teamId, answer] of Object.entries(current.answers ?? {})) {
            if (answer === correctIndex && (!turnTeam || teamId === turnTeam.id)) awards[teamId] = question.points
          }
          return { ...current, revealed: true, awards }
        }),
    },
    chip: awardChip(props),
    timer: true,
    pick: pickOption(props),
  }
}

// ---------- written answers (music, pixel, draw): show what teams typed, then the truth

export const hasWrittenAnswers = (state: QuestionState) => Object.values(state.texts ?? {}).some((text) => text.trim())

const showTeamAnswers = (props: StageProps): NonNullable<StageControls['primary']> => ({
  label: 'Відповіді команд',
  icon: 'list',
  run: () => props.update((state) => ({ ...state, phase: 'answers' })),
})

/** Reveal that also scores typed answers matching the right one; the host can still fix it with the chips. */
const revealWritten = (props: StageProps, label = 'Показати відповідь'): NonNullable<StageControls['primary']> => ({
  label,
  icon: 'eye',
  run: () =>
    props.update((state) => {
      const awards = { ...state.awards }
      const draw = props.module.mechanic === 'draw'
      for (const [teamId, text] of Object.entries(state.texts ?? {})) {
        if (teamId in awards || (draw && teamId === props.turnTeam?.id) || !answerMatches(text, props.question.answer)) continue
        const submittedStep = state.textSteps?.[teamId] ?? state.step ?? 0
        awards[teamId] = draw
          ? props.question.points
          : (props.module.mechanic === 'clues' || props.module.mechanic === 'pixel')
            ? state.textPoints?.[teamId] ?? stepValue(props.question.points, submittedStep, stepCount(props.module, props.question))
            : stepValue(props.question.points, submittedStep, stepCount(props.module, props.question))
      }
      const anyGuess = Object.keys(awards).length > 0
      return { ...state, revealed: true, awards, drawerId: draw && anyGuess ? props.turnTeam?.id : state.drawerId }
    }),
})

/** After "team answers" the next press reveals; before it, typed answers get their own step. */
function writtenFlow(props: StageProps, revealLabel?: string): StageControls['primary'] {
  if (props.state.revealed) return null
  if (props.state.phase === 'answers') return revealWritten(props, 'Показати правильну')
  return hasWrittenAnswers(props.state) ? showTeamAnswers(props) : revealWritten(props, revealLabel)
}

export const musicControls = (props: StageProps): StageControls => ({
  primary: writtenFlow(props),
  chip: awardChip(props),
  timer: !props.state.revealed && props.state.phase !== 'answers',
  timerLabel: 'Відповідь',
})

export function pixelControls(props: StageProps): StageControls {
  const { state } = props
  const canOpen = !state.revealed && state.phase !== 'answers' && (state.step ?? 0) < stepCount(props.module) - 1
  if (canOpen) {
    return {
      primary: {
        label: 'Відкрити більше',
        icon: 'eye',
        run: () => props.update((current) => ({ ...current, step: (current.step ?? 0) + 1 })),
      },
      // Everyone has answered early? Skip straight to their answers.
      secondary: hasWrittenAnswers(state) ? showTeamAnswers(props) : undefined,
      chip: awardChip(props),
      timer: !state.revealed,
      timerLabel: 'Відповідь',
    }
  }
  return { primary: writtenFlow(props), chip: awardChip(props), timer: !state.revealed && state.phase !== 'answers', timerLabel: 'Відповідь' }
}

// ---------- clues: bad descriptions open one by one

export function cluesControls(props: StageProps): StageControls {
  const { state } = props
  const canOpen = !state.revealed && state.phase !== 'answers' && (state.step ?? 0) < stepCount(props.module, props.question) - 1
  if (canOpen) {
    return {
      primary: {
        label: 'Наступний опис',
        icon: 'eye',
        run: () => props.update((current) => ({ ...current, step: (current.step ?? 0) + 1 })),
      },
      secondary: hasWrittenAnswers(state) ? showTeamAnswers(props) : undefined,
      chip: awardChip(props),
      timer: !state.revealed && state.phase !== 'answers',
      timerLabel: 'Відповідь',
    }
  }
  return { primary: writtenFlow(props), chip: awardChip(props), timer: !state.revealed && state.phase !== 'answers', timerLabel: 'Відповідь' }
}

// ---------- headline

const toggle = (list: number[] | undefined, index: number) =>
  list?.includes(index) ? list.filter((item) => item !== index) : [...(list ?? []), index]

/** During the round: a click opens the word as a hint. After the reveal: marks it guessed / not guessed. */
export function clickWord(props: StageProps, index: number) {
  props.update((state) => {
    if (!state.revealed) return state.hints?.includes(index) ? state : { ...state, hints: [...(state.hints ?? []), index] }
    if (state.hints?.includes(index)) return state
    return { ...state, guessed: toggle(state.guessed, index) }
  })
}

export function headlineControls(props: StageProps): StageControls {
  return {
    primary: props.state.revealed
      ? null
      : {
          label: 'Показати заголовок',
          icon: 'eye',
          run: () => props.update((state) => ({ ...state, revealed: true, playerId: props.turnTeam?.id ?? props.teams[0]?.id })),
        },
    chip: null,
    timer: !props.state.revealed,
    timerLabel: 'Відповідь',
  }
}

// ---------- wager & final

export function wagerControls(props: StageProps): StageControls {
  if ((props.state.phase ?? 'bet') === 'bet') {
    return {
      primary: {
        label: props.module.mechanic === 'final' ? 'Показати питання' : 'Ставки зроблено',
        icon: 'check',
        run: () => props.update((state) => ({ ...state, phase: 'question' })),
      },
      chip: null,
      timer: false,
    }
  }
  if (!props.state.revealed) {
    return {
      primary: {
        label: 'Показати відповідь',
        icon: 'eye',
        // Phone answers mark their teams right automatically; the host can still correct it with the chips.
        run: () =>
          props.update((state) => {
            const correctIndex = playableOptions(props.question).correctIndex
            const fromPhones = Object.entries(state.answers ?? {})
              .filter(([, answer]) => answer === correctIndex)
              .map(([teamId]) => teamId)
            return { ...state, revealed: true, correct: [...new Set([...(state.correct ?? []), ...fromPhones])] }
          }),
      },
      chip: null,
      timer: true,
      pick: pickOption(props),
    }
  }
  return {
    primary: null,
    chip: {
      label: (team) => (props.state.correct?.includes(team.id) ? 'вірно' : 'невірно'),
      active: (team) => Boolean(props.state.correct?.includes(team.id)),
      toggle: (team) =>
        props.update((state) => {
          const correct = state.correct ?? []
          return {
            ...state,
            correct: correct.includes(team.id) ? correct.filter((id) => id !== team.id) : [...correct, team.id],
          }
        }),
    },
    timer: false,
  }
}

// ---------- closest

export const closestControls = (props: StageProps): StageControls => ({
  primary: props.state.revealed ? null : reveal(props),
  chip: null,
  timer: !props.state.revealed,
})

// ---------- list naming round

export function listControls(props: StageProps): StageControls {
  const stopRound = () =>
    props.update((state) => {
      return { ...state, phase: 'answers', listCursor: 0, listReviewStarted: false }
    })

  const beginReview = () =>
    props.update((state) => {
      const entries = listEntries(state.listAnswers)
      return { ...state, listCursor: 0, listReviewStarted: true, revealed: entries.length === 0 }
    })

  return {
    primary: props.state.revealed
      ? null
      : props.state.phase === 'answers'
        ? props.state.listReviewStarted
          ? null
          : { label: 'Почати оцінювання', icon: 'check', run: beginReview }
        : props.state.phase !== 'question'
          ? { label: 'Показати завдання · почати раунд', icon: 'play', run: () => props.update((state) => ({ ...state, phase: 'question' })) }
          : { label: 'Зупинити й перейти до оцінювання', icon: 'pause', run: stopRound },
    chip: null,
    timer: !props.state.revealed && props.state.phase === 'question',
    timerLabel: 'Називайте!',
    onTimerEnd: stopRound,
  }
}

// ---------- draw: guessers get the question's points, the drawing team a bonus

export function drawControls(props: StageProps): StageControls {
  const drawer = props.turnTeam
  return {
    ...drawPhase(props),
    chip: {
      label: (team) => (team.id === drawer?.id ? 'малює' : `+${formatNumber(props.question.points)}`),
      active: (team) => team.id in (props.state.awards ?? {}),
      toggle: (team) => {
        if (team.id === drawer?.id) return
        props.update((state) => {
          const awards = { ...state.awards }
          if (team.id in awards) delete awards[team.id]
          else awards[team.id] = props.question.points
          return { ...state, awards, drawerId: drawer?.id }
        })
      },
    },
  }
}

/**
 * Draw runs on two clocks: drawing time (module setting), then the guessing countdown
 * (the question's time). The word itself is revealed only by the host.
 */
function drawPhase(props: StageProps): Pick<StageControls, 'primary' | 'secondary' | 'timer' | 'timerSeconds' | 'timerLabel' | 'onTimerEnd'> {
  const { state } = props
  const toGuessing = () => props.update((current) => ({ ...current, phase: 'guessing' }))
  if (state.revealed || state.phase === 'answers') return { primary: writtenFlow(props, 'Показати слово'), timer: false }
  if (state.phase !== 'guessing') {
    return {
      primary: { label: 'Досить малювати', icon: 'timer', run: toGuessing },
      secondary: hasWrittenAnswers(state) ? showTeamAnswers(props) : undefined,
      timer: props.module.settings.drawSeconds > 0,
      timerSeconds: props.module.settings.drawSeconds,
      timerLabel: 'Малюй',
      onTimerEnd: toGuessing,
    }
  }
  return { primary: writtenFlow(props, 'Показати слово'), timer: props.question.timeLimit > 0, timerLabel: 'Відповідь' }
}

// ---------- blitz

export function judgeBuzz(props: StageProps, teamId: string, verdict: 'right' | 'wrong') {
  props.update((state) => ({
    ...state,
    judged: { ...state.judged, [teamId]: verdict },
    revealed: verdict === 'right' ? true : state.revealed,
  }))
}

export function blitzControls(props: StageProps): StageControls {
  const { state } = props
  return {
    primary: state.revealed ? null : reveal(props),
    // Without phones the host queues teams by hand, in the order they raised hands.
    chip: state.revealed
      ? null
      : {
          label: (team) => (state.buzzes?.some((buzz) => buzz.teamId === team.id) ? 'в черзі' : 'у чергу'),
          active: (team) => Boolean(state.buzzes?.some((buzz) => buzz.teamId === team.id)),
          toggle: (team) =>
            props.update((current) => {
              const buzzes = current.buzzes ?? []
              if (buzzes.some((buzz) => buzz.teamId === team.id)) {
                if (current.judged?.[team.id]) return current
                return { ...current, buzzes: buzzes.filter((buzz) => buzz.teamId !== team.id) }
              }
              return { ...current, buzzes: [...buzzes, { teamId: team.id, at: Date.now() }] }
            }),
        },
    timer: !state.revealed,
    timerLabel: 'Бліц',
  }
}
