import { useState, type CSSProperties } from 'react'
import { DegradedImage } from '../components/DegradedImage'
import { FragmentPlayer } from '../components/FragmentPlayer'
import { HeadlineBoard } from '../components/HeadlineBoard'
import { QuestionCard } from '../components/QuestionCard'
import { ILLUSTRATED_MECHANICS, MECHANICS, filledClues, stepCount, stepValue } from '../mechanics'
import type { GameModule, Question } from '../types'
import { formatNumber } from '../format'

function Prompt({ text, fallback }: { text: string; fallback: string }) {
  return <h2 className={text.trim() ? 'question-prompt' : 'question-prompt is-placeholder'}>{text.trim() || fallback}</h2>
}

function Answer({ text }: { text: string }) {
  return text.trim() ? (
    <p className="preview-answer">
      <span className="muted">Відповідь:</span> {text}
    </p>
  ) : null
}

export function QuestionPreview({ module, question }: { module: GameModule; question: Question }) {
  const [step, setStep] = useState(0)
  const [revealed, setRevealed] = useState(false)
  const steps = stepCount(module)

  const body = (() => {
    switch (module.mechanic) {
      case 'music':
      case 'video':
        return (
          <>
            <Prompt text={question.prompt} fallback={module.mechanic === 'video' ? 'Що це за фільм?' : 'Назвіть виконавця і трек'} />
            <FragmentPlayer
              compact
              visual={module.mechanic === 'video'}
              muted={module.settings.videoMuted}
              url={question.mediaUrl}
              startAt={question.startAt}
              fragments={module.settings.fragments}
              step={step - 1}
              revealed={false}
              onPlay={(index) => setStep(Math.max(step, index + 1))}
            />
            <p className="field-hint">
              Бали за фрагменти: {module.settings.fragments.map((_, index) => formatNumber(stepValue(question.points, index, steps))).join(' → ')}
            </p>
            <Answer text={question.answer} />
          </>
        )

      case 'clues': {
        const clues = filledClues(question)
        return (
          <>
            <Prompt text={question.prompt} fallback="Що це за фільм?" />
            <ol className="clue-list is-preview">
              {clues.map((clue, index) => (
                <li key={index} className="clue-card is-open">
                  <span className="clue-number">Опис {index + 1}</span>
                  <p className="clue-text">{clue}</p>
                  <span className="clue-value">{formatNumber(stepValue(question.points, index, clues.length))}</span>
                </li>
              ))}
              {clues.length === 0 ? <li className="muted">Додайте описи — від найгіршого до найзрозумілішого</li> : null}
            </ol>
            <Answer text={question.answer} />
          </>
        )
      }

      case 'list':
        return (
          <>
            <Prompt text={question.prompt} fallback="Назвіть якомога більше відповідей" />
            <p className="field-hint">Відповіді вводять з телефона, кожну — з нового рядка.</p>
            <Answer text={(question.acceptedAnswers ?? []).filter((answer) => answer.trim()).join(' · ')} />
            <p className="field-hint">
              {formatNumber(question.points)} балів за кожну правильну відповідь · {question.timeLimit ? `${question.timeLimit} с` : 'без обмеження часу'}
            </p>
          </>
        )

      case 'pixel':
        return (
          <>
            <Prompt text={question.prompt} fallback="Що на картинці?" />
            <DegradedImage
              src={question.mediaUrl.trim()}
              method={module.settings.revealMethod}
              step={Math.min(step, steps - 1)}
              steps={steps}
              revealed={revealed}
              seed={question.id}
            />
            <div className="preview-stepper">
              <input
                type="range"
                min={0}
                max={steps}
                value={revealed ? steps : step}
                aria-label="Крок відкриття"
                onChange={(event) => {
                  const value = Number(event.target.value)
                  setRevealed(value === steps)
                  setStep(Math.min(value, steps - 1))
                }}
              />
              <span className="muted">
                {revealed ? 'Повністю' : `Крок ${step + 1} · ${stepValue(question.points, step, steps)} балів`}
              </span>
            </div>
            <Answer text={question.answer} />
          </>
        )

      case 'headline':
        return (
          <>
            {question.prompt.trim() ? <span className="muted center">{question.prompt}</span> : null}
            <HeadlineBoard text={question.answer} revealed={revealed} />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setRevealed((value) => !value)}>
              {revealed ? 'Сховати слова' : 'Показати слова'}
            </button>
          </>
        )

      case 'closest':
        return (
          <>
            <Prompt text={question.prompt} fallback="Питання з числовою відповіддю" />
            <Answer text={question.answer ? `${question.answer} ${question.unit ?? ''}` : ''} />
          </>
        )

      case 'draw':
        return (
          <>
            {question.prompt ? <span className="muted">Тема: {question.prompt}</span> : null}
            <div className="draw-frame draw-frame-preview">
              <div className="draw-placeholder">
                <span aria-hidden="true">🎨</span>
                <strong>{question.answer || 'Слово для малювання'}</strong>
                <span className="muted">бачить лише художник</span>
              </div>
            </div>
          </>
        )

      case 'blitz':
        return (
          <>
            <Prompt text={question.prompt} fallback="Питання бліцу" />
            <Answer text={question.answer} />
          </>
        )

      default:
        return <QuestionCard question={question} revealed />
    }
  })()

  return (
    <div className="question-card question-card-preview">
      <div className="question-card-meta">
        <span className="round-chip" style={{ '--chip': module.color } as CSSProperties}>
          {MECHANICS[module.mechanic].emoji} {module.name}
        </span>
        {MECHANICS[module.mechanic].usesPoints ? (
          <span className="muted">{module.mechanic === 'list' ? `${formatNumber(question.points)} за відповідь` : `до ${formatNumber(question.points)} балів`}</span>
        ) : null}
      </div>
      {ILLUSTRATED_MECHANICS.includes(module.mechanic) && question.image ? (
        <div className="media-frame question-illustration">
          <img src={question.image} alt="" />
          {module.mechanic === 'draw' ? <span className="tag">після відповіді</span> : null}
        </div>
      ) : null}
      {body}
    </div>
  )
}
