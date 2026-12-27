/**
 * Messages between the host screen, the room server and captains' phones.
 * The host is the source of truth: the server only relays, and phones render
 * whatever screen the host last published.
 */

export type TeamInfo = { id: string; name: string; color: string }

export type PhoneScreen =
  | { kind: 'lobby'; title: string; text?: string; emoji?: string }
  | { kind: 'options'; qid: string; prompt: string; options: string[] }
  | { kind: 'text'; qid: string; prompt: string; placeholder: string }
  | { kind: 'number'; qid: string; prompt: string; unit: string }
  | { kind: 'list'; qid: string; prompt: string; placeholder: string; active: boolean }
  | { kind: 'bet'; qid: string; prompt: string; secret: boolean }
  | { kind: 'draw'; qid: string; drawerId: string; prompt: string }
  | { kind: 'buzz'; qid: string; prompt: string }
  | { kind: 'reveal'; title: string; text?: string; explanation?: string }

/** Per-team part of a screen; the server sends each phone only its own team's slice. */
export type TeamPrivate = {
  /** What the host has recorded for this team, echoed back so the phone shows the accepted answer. */
  value?: string
  /** Accepted list entries, echoed to that team's phone. */
  answers?: string[]
  /** The answer is locked and cannot be changed (pixel and bad-description mechanics). */
  locked?: boolean
  maxBet?: number
  /** Drawing word, only for the drawer. */
  word?: string
  /** Why this team can't answer right now (e.g. another team's turn). */
  blocked?: string
  buzzPlace?: number
  delta?: number
}

export type HostSync = {
  teams: TeamInfo[]
  screen: PhoneScreen
  byTeam: Record<string, TeamPrivate>
}

export type Submission =
  | { kind: 'option'; value: number }
  | { kind: 'text'; value: string }
  | { kind: 'number'; value: number }
  | { kind: 'bet'; value: number }
  | { kind: 'drawing'; value: string }
  | { kind: 'buzz' }

export type ClientMessage =
  | { t: 'host:open'; code?: string }
  | { t: 'host:sync'; sync: HostSync }
  | { t: 'player:join'; code: string; playerId: string }
  | { t: 'player:seat'; teamId: string | null }
  | { t: 'player:submit'; qid: string; submission: Submission }

export type ServerMessage =
  | { t: 'room'; code: string }
  | { t: 'seats'; seats: Record<string, string>; online: number }
  | { t: 'submit'; teamId: string; qid: string; submission: Submission; at: number }
  | {
      t: 'view'
      teams: TeamInfo[]
      screen: PhoneScreen | null
      mine: TeamPrivate | null
      teamId: string | null
      taken: string[]
      hostOnline: boolean
    }
  | { t: 'error'; message: string }

export const WS_PATH = '/trivia-ws'
export const INFO_PATH = '/trivia-info'

/** The game plan saved on the server (shared by every computer that logs in). */
export const PROJECT_PATH = '/api/project'
export type StoredProject = { revision: number; updatedAt: string | null; project: unknown }
