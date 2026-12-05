import type { CSSProperties } from 'react'
import { pluralize } from '../data'
import { MECHANICS, ONE_TEAM_MECHANICS, PHONE_SUPPORT } from '../mechanics'
import type { GameModule } from '../types'

export function ModuleIntro({
  module,
  questionCount,
  variant = 'preview',
  round,
}: {
  module: GameModule
  questionCount: number
  variant?: 'preview' | 'stage'
  /** Position of the module in the game — shown as "РАУНД N" on the stage. */
  round?: number
}) {
  const meta = MECHANICS[module.mechanic]
  const phoneSupport = PHONE_SUPPORT[module.mechanic]
  const participation = ONE_TEAM_MECHANICS.includes(module.mechanic)
    ? 'Одна команда на питання, по черзі'
    : module.answerMode === 'sequential'
      ? 'Команди відповідають по черзі'
      : 'Відповідають усі одночасно'
  const scoring = phoneSupport === 'required'
    ? 'Відповіді — через телефони; ведучий перевіряє/зараховує'
    : phoneSupport === 'optional'
      ? 'Відповіді — через телефони або ведучий позначає'
      : 'Відповіді вголос — ведучий позначає'

  return (
    <div className={`module-intro module-intro-${variant}`} style={{ '--module': module.color } as CSSProperties}>
      {round ? (
        <div className="round-banner" aria-label={`Раунд ${round}`}>
          <span>Раунд {round}</span>
          <strong>Fight!</strong>
        </div>
      ) : null}
      <div className="module-intro-emoji" aria-hidden="true">
        {meta.emoji}
      </div>
      <span className="module-intro-kicker">{meta.name}</span>
      <h2>{module.name || meta.name}</h2>
      <p>{meta.rules}</p>
      <div className="module-intro-tags">
        <span className="tag">{participation}</span>
        <span className="tag">{scoring}</span>
        <span className="tag">{pluralize(questionCount, 'питання', 'питання', 'питань')}</span>
      </div>
    </div>
  )
}
