import type { MechanicId } from '../../types'
import { CluesBody, ClassicBody, MusicBody, PixelBody, VideoBody } from './awards'
import {
  blitzControls,
  closestControls,
  drawControls,
  classicControls,
  cluesControls,
  headlineControls,
  listControls,
  musicControls,
  pixelControls,
  wagerControls,
} from './controls'
import { BlitzBody, ClosestBody, DrawBody, ListBody } from './extra'
import { HeadlineBody } from './headline'
import type { StageDef } from './types'
import { WagerBody } from './wager'

export const STAGES: Record<MechanicId, StageDef> = {
  classic: { Body: ClassicBody, controls: classicControls },
  music: { Body: MusicBody, controls: musicControls },
  video: { Body: VideoBody, controls: musicControls },
  clues: { Body: CluesBody, controls: cluesControls },
  pixel: { Body: PixelBody, controls: pixelControls },
  headline: { Body: HeadlineBody, controls: headlineControls },
  wager: { Body: WagerBody, controls: wagerControls },
  final: { Body: WagerBody, controls: wagerControls },
  closest: { Body: ClosestBody, controls: closestControls },
  draw: { Body: DrawBody, controls: drawControls },
  blitz: { Body: BlitzBody, controls: blitzControls },
  list: { Body: ListBody, controls: listControls },
  topics: { Body: ClassicBody, controls: classicControls },
}

export type { StageControls, StageProps } from './types'
