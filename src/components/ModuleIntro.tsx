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
    ? { title: 'ПО ЧЕРЗІ', detail: 'Одна команда на питання' }
    : module.answerMode === 'sequential'
      ? { title: 'ПО ЧЕРЗІ', detail: 'Команди відповідають по черзі' }
      : { title: 'УСІ ОДНОЧАСНО', detail: 'Відповідають усі команди' }
  const scoring = phoneSupport === 'required'
    ? { title: 'ЧЕРЕЗ ТЕЛЕФОН', detail: 'Відповідь приймає ведучий/телефон' }
    : phoneSupport === 'optional'
      ? { title: 'ТЕЛЕФОН АБО ВЕДУЧИЙ', detail: 'Капітани або ведучий позначає' }
      : { title: 'ВЕДУЧИЙ ПОЗНАЧАЄ', detail: 'Відповідайте вголос' }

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
      <div className="module-intro-facts">
        <div className="module-intro-fact">
          <span className="module-intro-fact-label">Хто відповідає</span>
          <strong>{participation.title}</strong>
          <span>{participation.detail}</span>
        </div>
        <div className="module-intro-fact">
          <span className="module-intro-fact-label">Як приймається</span>
          <strong>{scoring.title}</strong>
          <span>{scoring.detail}</span>
        </div>
      </div>
      <div className="module-intro-count">{pluralize(questionCount, 'питання', 'питання', 'питань')}</div>
    </div>
  )
}
