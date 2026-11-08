import type { ComponentType } from 'react'
import type { IconName } from '../../components/Icon'
import type { GameModule, Question, QuestionState, Team } from '../../types'

export type StageProps = {
  module: GameModule
  question: Question
  state: QuestionState
  update: (update: (state: QuestionState) => QuestionState) => void
  teams: Team[]
  /** Totals before this question — used to cap bets. */
  scoresBefore: Record<string, number>
  turnTeam: Team | null
}

export type StageControls = {
  /** Main host action, bound to Space. Null means "go to the next step". */
  primary: { label: string; icon: IconName; run: () => void } | null
  /** What clicking a team chip (or pressing 1–9) does on this screen. */
  chip: {
    label: (team: Team) => string
    active: (team: Team) => boolean
    toggle: (team: Team) => void
  } | null
  /** Optional second action shown next to the main one (e.g. "team answers" while the picture still opens). */
  secondary?: { label: string; icon: IconName; run: () => void }
  timer: boolean
  /** Seconds for the timer on this screen (defaults to the question's time limit). */
  timerSeconds?: number
  /** Label over the clock, e.g. "Малюй" (defaults to "Time"). */
  timerLabel?: string
  /** Called once when the clock hits zero. */
  onTimerEnd?: () => void
  /** Lock in an answer option (A–F keys); absent when the screen has no options to pick. */
  pick?: (index: number) => void
}

export type StageDef = {
  Body: ComponentType<StageProps>
  controls: (props: StageProps) => StageControls
}
