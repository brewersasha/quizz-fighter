/* Quizz Fighter sound: 16-bit style effects and countdown music, synthesised with
   the Web Audio API (square/triangle oscillators + noise), so no audio files ship. */

const MUTE_KEY = 'trivia-builder:muted'

let ctx: AudioContext | null = null
let master: GainNode | null = null
let noiseBuffer: AudioBuffer | null = null
let muted = readMuted()
const listeners = new Set<(muted: boolean) => void>()

function readMuted() {
  try {
    return localStorage.getItem(MUTE_KEY) === 'true'
  } catch {
    return false
  }
}

/** The audio graph is created lazily: browsers only allow sound after a user gesture. */
function audio() {
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Ctor) return null
    ctx = new Ctor()
    master = ctx.createGain()
    master.gain.value = muted ? 0 : 0.5
    // A gentle compressor keeps stacked effects from clipping.
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -10
    master.connect(limiter).connect(ctx.destination)
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate)
    const data = noiseBuffer.getChannelData(0)
    for (let index = 0; index < data.length; index += 1) data[index] = Math.random() * 2 - 1
  }
  if (ctx.state === 'suspended') void ctx.resume()
  return ctx
}

/** Call from any click/keypress so the first sound isn't swallowed by autoplay rules. */
export function unlockAudio() {
  audio()
}

export function isMuted() {
  return muted
}

export function setMuted(value: boolean) {
  muted = value
  try {
    localStorage.setItem(MUTE_KEY, String(value))
  } catch {
    // Storage may be unavailable; the setting just won't persist.
  }
  if (master && ctx) master.gain.setTargetAtTime(value ? 0 : 0.5, ctx.currentTime, 0.02)
  if (value) stopMusic()
  listeners.forEach((listener) => listener(value))
}

export function onMuteChange(listener: (muted: boolean) => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

// ---------------------------------------------------------------- primitives

const NOTE: Record<string, number> = { C: -9, 'C#': -8, D: -7, 'D#': -6, E: -5, F: -4, 'F#': -3, G: -2, 'G#': -1, A: 0, 'A#': 1, B: 2 }

/** "A4" → 440 Hz. */
function hz(note: string) {
  const match = /^([A-G]#?)(\d)$/.exec(note)
  if (!match) return 440
  return 440 * 2 ** ((NOTE[match[1]] + (Number(match[2]) - 4) * 12) / 12)
}

type Wave = OscillatorType

function tone(
  at: number,
  freq: number,
  length: number,
  { wave = 'square' as Wave, volume = 0.18, slideTo, attack = 0.005, release = 0.04 }: { wave?: Wave; volume?: number; slideTo?: number; attack?: number; release?: number } = {},
) {
  const context = audio()
  if (!context || !master) return
  const osc = context.createOscillator()
  const gain = context.createGain()
  osc.type = wave
  osc.frequency.setValueAtTime(freq, at)
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + length)
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(volume, at + attack)
  gain.gain.setValueAtTime(volume, at + Math.max(attack, length - release))
  gain.gain.linearRampToValueAtTime(0, at + length)
  osc.connect(gain).connect(master)
  osc.start(at)
  osc.stop(at + length + 0.02)
}

function noise(at: number, length: number, { volume = 0.15, highpass = 1000 }: { volume?: number; highpass?: number } = {}) {
  const context = audio()
  if (!context || !master || !noiseBuffer) return
  const source = context.createBufferSource()
  source.buffer = noiseBuffer
  const filter = context.createBiquadFilter()
  filter.type = 'highpass'
  filter.frequency.value = highpass
  const gain = context.createGain()
  gain.gain.setValueAtTime(volume, at)
  gain.gain.exponentialRampToValueAtTime(0.001, at + length)
  source.connect(filter).connect(gain).connect(master)
  source.start(at)
  source.stop(at + length + 0.02)
}

function kick(at: number, volume = 0.5) {
  tone(at, 150, 0.14, { wave: 'sine', volume, slideTo: 40, release: 0.1 })
}

function snare(at: number, volume = 0.18) {
  noise(at, 0.12, { volume, highpass: 1500 })
  tone(at, 220, 0.06, { wave: 'triangle', volume: volume * 0.8, slideTo: 120 })
}

function hat(at: number, volume = 0.05) {
  noise(at, 0.03, { volume, highpass: 7000 })
}

/** Plays notes back to back: [note, beats] with an optional rest written as "-". */
function melody(notes: [string, number][], { beat = 0.09, wave = 'square' as Wave, volume = 0.16, start = 0 } = {}) {
  const context = audio()
  if (!context || muted) return
  let at = context.currentTime + 0.02 + start
  for (const [note, beats] of notes) {
    if (note !== '-') tone(at, hz(note), beats * beat * 0.95, { wave, volume })
    at += beats * beat
  }
}

// ---------------------------------------------------------------- effects

export type Sfx =
  | 'select'
  | 'correct'
  | 'wrong'
  | 'reveal'
  | 'coin'
  | 'tick'
  | 'timeUp'
  | 'round'
  | 'buzz'
  | 'answer'
  | 'step'
  | 'victory'

export function play(effect: Sfx) {
  const context = audio()
  if (!context || muted) return
  const now = context.currentTime + 0.01

  switch (effect) {
    case 'select':
      // Menu cursor: two quick rising blips.
      tone(now, hz('E6'), 0.05, { volume: 0.12 })
      tone(now + 0.055, hz('B6'), 0.08, { volume: 0.12 })
      break

    case 'correct':
      melody([['C5', 1], ['E5', 1], ['G5', 1], ['C6', 3]], { beat: 0.08, volume: 0.15 })
      melody([['E4', 1], ['G4', 1], ['C5', 1], ['E5', 3]], { beat: 0.08, wave: 'triangle', volume: 0.2 })
      noise(now + 0.24, 0.3, { volume: 0.05, highpass: 6000 })
      break

    case 'wrong':
      tone(now, hz('A3'), 0.22, { wave: 'sawtooth', volume: 0.12, slideTo: hz('D3') })
      tone(now + 0.24, hz('D3'), 0.4, { wave: 'sawtooth', volume: 0.12, slideTo: hz('A2') })
      noise(now, 0.25, { volume: 0.06, highpass: 300 })
      break

    case 'reveal':
      for (let index = 0; index < 6; index += 1) tone(now + index * 0.035, hz('C6') * 1.12 ** index, 0.05, { volume: 0.08 })
      break

    case 'coin':
      tone(now, hz('B5'), 0.07, { volume: 0.13 })
      tone(now + 0.07, hz('E6'), 0.28, { volume: 0.13 })
      break

    case 'tick':
      tone(now, hz('A5'), 0.05, { volume: 0.12 })
      break

    case 'timeUp':
      for (let index = 0; index < 3; index += 1) {
        tone(now + index * 0.22, hz('A5'), 0.16, { volume: 0.14 })
        tone(now + index * 0.22, hz('A4'), 0.16, { wave: 'triangle', volume: 0.2 })
      }
      break

    case 'round':
      // Drum roll into a power chord: "ROUND N … FIGHT!"
      for (let index = 0; index < 8; index += 1) snare(now + index * 0.05, 0.06 + index * 0.015)
      kick(now + 0.42)
      melody([['-', 5], ['A4', 2], ['A4', 1], ['E5', 6]], { beat: 0.09, volume: 0.14 })
      melody([['-', 5], ['A3', 2], ['A3', 1], ['A3', 6]], { beat: 0.09, wave: 'triangle', volume: 0.24 })
      melody([['-', 5], ['C5', 2], ['C5', 1], ['A5', 6]], { beat: 0.09, volume: 0.09 })
      break

    case 'buzz':
      tone(now, 180, 0.35, { wave: 'square', volume: 0.14 })
      tone(now, 184, 0.35, { wave: 'sawtooth', volume: 0.08 })
      break

    case 'answer':
      tone(now, hz('G5'), 0.04, { volume: 0.08 })
      tone(now + 0.05, hz('D6'), 0.06, { volume: 0.08 })
      break

    case 'step':
      tone(now, hz('C5'), 0.04, { volume: 0.07, slideTo: hz('G5') })
      break

    case 'victory':
      melody(
        [['G4', 1], ['C5', 1], ['E5', 1], ['G5', 2], ['E5', 1], ['G5', 6], ['-', 1], ['A5', 1], ['G5', 1], ['F5', 1], ['G5', 1], ['C6', 8]],
        { beat: 0.1, volume: 0.15 },
      )
      melody(
        [['C3', 3], ['C3', 2], ['C3', 1], ['E3', 7], ['F3', 2], ['F3', 2], ['C3', 8]],
        { beat: 0.1, wave: 'triangle', volume: 0.25 },
      )
      for (let index = 0; index < 12; index += 1) {
        if (index % 2 === 0) kick(now + index * 0.2, 0.35)
        else snare(now + index * 0.2, 0.1)
      }
      break
  }
}

// ---------------------------------------------------------------- countdown music

// Am – F – G – E, four bars of sixteenths: bass on triangle, arpeggio on square, light drums.
const CHORDS: { bass: string; arp: string[] }[] = [
  { bass: 'A2', arp: ['A4', 'C5', 'E5', 'A5'] },
  { bass: 'F2', arp: ['F4', 'A4', 'C5', 'F5'] },
  { bass: 'G2', arp: ['G4', 'B4', 'D5', 'G5'] },
  { bass: 'E2', arp: ['E4', 'G#4', 'B4', 'E5'] },
]
const LEAD = ['E5', '-', 'E5', 'D5', 'C5', '-', 'A4', '-', 'C5', '-', 'D5', '-', 'E5', '-', '-', '-']

let musicTimer: number | null = null
let nextStepAt = 0
let stepIndex = 0
let tempo = 150

function scheduleStep(at: number, index: number) {
  const bar = Math.floor(index / 16) % CHORDS.length
  const sixteenth = index % 16
  const chord = CHORDS[bar]
  const step = 60 / tempo / 4

  if (sixteenth % 2 === 0) tone(at, hz(sixteenth % 4 === 0 ? chord.bass : chord.bass.replace(/\d/, (octave) => String(Number(octave) + 1))), step * 1.8, { wave: 'triangle', volume: 0.22 })
  tone(at, hz(chord.arp[sixteenth % 4]), step * 0.7, { wave: 'square', volume: 0.045 })
  const lead = LEAD[sixteenth]
  if (bar % 2 === 1 && lead !== '-') tone(at, hz(lead), step * 1.6, { wave: 'square', volume: 0.06 })

  if (sixteenth % 8 === 0) kick(at, 0.32)
  if (sixteenth % 8 === 4) snare(at, 0.1)
  if (sixteenth % 2 === 1) hat(at)
}

/** Starts (or speeds up) the countdown loop. `urgent` = last seconds: faster tempo. */
export function startMusic(urgent = false) {
  tempo = urgent ? 190 : 150
  const context = audio()
  if (!context || muted || musicTimer !== null) return
  nextStepAt = context.currentTime + 0.05
  stepIndex = 0
  // Look-ahead scheduler: a timer wakes every 25 ms and queues notes due in the next 120 ms.
  musicTimer = window.setInterval(() => {
    if (!ctx) return
    while (nextStepAt < ctx.currentTime + 0.12) {
      scheduleStep(nextStepAt, stepIndex)
      nextStepAt += 60 / tempo / 4
      stepIndex += 1
    }
  }, 25)
}

export function stopMusic() {
  if (musicTimer !== null) window.clearInterval(musicTimer)
  musicTimer = null
}
