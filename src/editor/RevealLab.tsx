import { useEffect, useState } from 'react'
import { DegradedImage } from '../components/DegradedImage'
import { Icon } from '../components/Icon'
import { Stepper } from '../components/ui'
import { REVEAL_METHODS, stepValue } from '../mechanics'
import type { ModuleSettings, RevealMethod } from '../types'

/**
 * A playground for "Що на картинці?": try every reveal method on the real picture,
 * scrub through the steps or play the whole reveal like it will run in the game.
 * Method and step count belong to the module, so changes here apply to all its questions.
 */
export function RevealLab({
  src,
  seed,
  points,
  settings,
  onSettings,
}: {
  src: string
  seed: string
  points: number
  settings: ModuleSettings
  onSettings: (patch: Partial<ModuleSettings>) => void
}) {
  const steps = settings.steps
  // position === steps means the full picture is shown.
  const [position, setPosition] = useState(0)
  const [playing, setPlaying] = useState(false)
  const at = Math.min(position, steps)

  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(() => {
      if (at >= steps) setPlaying(false)
      else setPosition(at + 1)
    }, at === 0 ? 700 : 1100)
    return () => window.clearTimeout(timer)
  }, [playing, at, steps])

  const play = (method?: RevealMethod) => {
    if (method) onSettings({ revealMethod: method })
    setPosition(0)
    setPlaying(true)
  }

  return (
    <section className="reveal-lab">
      <div className="field-label-row">
        <span className="field-label">Лабораторія відкриття</span>
        <span className="field-hint">метод і кроки — для всього модуля</span>
      </div>

      <div className="reveal-lab-methods" role="radiogroup" aria-label="Метод відкриття">
        {REVEAL_METHODS.map((method) => (
          <button
            key={method.id}
            type="button"
            role="radio"
            aria-checked={settings.revealMethod === method.id}
            title={method.hint}
            className={settings.revealMethod === method.id ? 'lab-chip is-active' : 'lab-chip'}
            onClick={() => play(method.id)}
          >
            {method.name}
          </button>
        ))}
      </div>

      <div className="reveal-lab-stage">
        <DegradedImage
          src={src}
          method={settings.revealMethod}
          step={Math.min(at, steps - 1)}
          steps={steps}
          revealed={at >= steps}
          seed={seed}
        />
      </div>

      <div className="reveal-lab-controls">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => (playing ? setPlaying(false) : play())}
          disabled={!src}
        >
          <Icon name={playing ? 'pause' : 'play'} size={12} /> {playing ? 'Стоп' : 'Програти'}
        </button>
        <input
          type="range"
          min={0}
          max={steps}
          value={at}
          aria-label="Крок відкриття"
          onChange={(event) => {
            setPlaying(false)
            setPosition(Number(event.target.value))
          }}
        />
        <span className="reveal-lab-step">
          {at >= steps ? 'Повністю' : `Крок ${at + 1}/${steps} · ${stepValue(points, at, steps)} б.`}
        </span>
      </div>

      <div className="reveal-lab-steps">
        <span className="field-hint">Кроків до повного зображення</span>
        <Stepper
          label="Кількість кроків"
          value={steps}
          min={2}
          max={8}
          onChange={(value) => {
            onSettings({ steps: value })
            setPosition(0)
          }}
        />
      </div>
    </section>
  )
}
