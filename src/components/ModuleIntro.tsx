import type { CSSProperties } from 'react'
import { pluralize } from '../data'
import { MECHANICS, ONE_TEAM_MECHANICS } from '../mechanics'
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
        <span className="tag">
          {ONE_TEAM_MECHANICS.includes(module.mechanic)
            ? 'Одна команда на питання, по черзі'
            : module.answerMode === 'simultaneous'
              ? 'Відповідають усі одночасно'
              : 'Команди відповідають по черзі'}
        </span>
        <span className="tag">{pluralize(questionCount, 'питання', 'питання', 'питань')}</span>
      </div>
    </div>
  )
}
