export type AnswerMode = 'simultaneous' | 'sequential'
export type MediaType = 'none' | 'image' | 'video'
export type MechanicId =
  | 'classic'
  | 'music'
  | 'video'
  | 'clues'
  | 'pixel'
  | 'headline'
  | 'wager'
  | 'final'
  | 'closest'
  | 'draw'
  | 'blitz'
  | 'list'
  | 'topics'
export type RevealMethod = 'pixelate' | 'blur' | 'tiles' | 'zoom' | 'spotlight' | 'puzzle' | 'sketch'

/** One settings bag per module; each mechanic reads only the fields it needs. */
export type ModuleSettings = {
  /** music, video: fragment lengths in seconds, one per step. */
  fragments: number[]
  /** video: play fragments without sound — guess from the picture alone. */
  videoMuted: boolean
  /** pixel: how many reveal steps before the full image. */
  steps: number
  revealMethod: RevealMethod
  /** wager: maximum bet; 0 means "up to all points". */
  betCap: number
  wordPoints: number
  hintPenalty: number
  /** closest: points for the nearest guess, bonus for an exact one. */
  closestPoints: number
  exactBonus: number
  /** draw: points for the drawing team when someone guesses. */
  drawerPoints: number
  /** draw: seconds the artist gets before the guessing countdown starts. */
  drawSeconds: number
  /** blitz: points lost for a wrong buzz. */
  wrongPenalty: number
}

export type GameModule = {
  id: string
  scenarioId: string
  name: string
  color: string
  mechanic: MechanicId
  answerMode: AnswerMode
  settings: ModuleSettings
}

export type Question = {
  id: string
  moduleId: string
  prompt: string
  mediaType: MediaType
  mediaUrl: string
  options: string[]
  correctIndex: number
  /** Free-text answer: track name, picture answer, the truth, a headline. */
  answer: string
  /** Optional fact or explanation shown with the revealed answer. */
  explanation?: string
  /** Optional illustration shown with the question (mechanics whose own media isn't a picture). */
  image?: string
  /** clues: bad descriptions, opened one by one — worst first. */
  clues?: string[]
  /** music: a video played with the answer (e.g. the full ad); empty = the track's own YouTube video. */
  revealUrl?: string
  /** music: where fragments start, seconds. */
  startAt: number
  points: number
  /** Seconds; 0 means no limit. */
  timeLimit: number
  /** closest: unit shown after the number (м, кг, роки). */
  unit?: string
}

export type Team = {
  id: string
  name: string
  color: string
}

export type Scenario = {
  id: string
  name: string
  description: string
  minTeams: number
  maxTeams: number
}

export type Project = {
  version: 3
  scenarios: Scenario[]
  modules: GameModule[]
  questions: Question[]
  teams: Team[]
}

/** Per-question live state. Each mechanic uses its own subset. */
export type QuestionState = {
  revealed?: boolean
  phase?: 'bet' | 'question' | 'answers' | 'drawing' | 'guessing'
  step?: number
  /** teamId → points won (classic, music, pixel). */
  awards?: Record<string, number>
  bets?: Record<string, number>
  correct?: string[]
  /** teamId → answer typed on a phone (music, video, pixel, draw). */
  texts?: Record<string, string>
  /** music, pixel: the reveal step each team's written answer arrived at (earlier = more points). */
  textSteps?: Record<string, number>
  /** pixel, clues: points locked in when each team's first written answer arrived. */
  textPoints?: Record<string, number>
  /** list: host's sequential review cursor and per-answer verdicts. */
  listAnswers?: { id: string; teamId: string; answer: string; at: number }[]
  listCursor?: number
  listReviewStarted?: boolean
  listVerdicts?: Record<string, boolean>
  /** clues: teams whose submitted answer matched automatically at the hint stage. */
  clueCorrect?: string[]
  /** headline: words the host opened during the round (each is a hint and costs points). */
  hints?: number[]
  /** headline: after the reveal, the words the host marks as guessed by the team. */
  guessed?: number[]
  /** headline: the team that played this headline (set on reveal). */
  playerId?: string
  /** Option the host locked in before the reveal (index among playable options). */
  picked?: number
  /** teamId → option index chosen on the captain's phone. */
  answers?: Record<string, number>
  /** closest: teamId → guess. */
  numbers?: Record<string, number>
  /** draw: latest picture from the drawer's phone (data URL), and who drew it. */
  drawing?: string
  drawerId?: string
  /** blitz: buzzes in arrival order, and the host's verdicts. */
  buzzes?: { teamId: string; at: number }[]
  judged?: Record<string, 'right' | 'wrong'>
}

export type GameStep =
  | { kind: 'intro'; moduleId: string }
  | { kind: 'question'; moduleId: string; questionId: string }

export type GameSession = {
  scenarioId: string
  teamIds: string[]
  steps: GameStep[]
  index: number
  states: Record<string, QuestionState>
  finished: boolean
}

export type SetProject = (update: (project: Project) => Project) => void
