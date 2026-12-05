import { useState, type CSSProperties } from 'react'
import { OPTION_COLORS, optionLetter, playableOptions, toVideoEmbed } from '../data'
import type { Question } from '../types'
import { Icon } from './Icon'

export function QuestionMedia({ question }: { question: Question }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const url = question.mediaUrl.trim()

  if (question.mediaType === 'none' || !url) return null

  if (question.mediaType === 'image') {
    if (failedUrl === url) {
      return (
        <div className="media-frame media-error">
          <Icon name="alert" />
          <span>Не вдалося завантажити зображення</span>
        </div>
      )
    }
    return (
      <div className="media-frame">
        <img src={url} alt="" onError={() => setFailedUrl(url)} />
      </div>
    )
  }

  const embed = toVideoEmbed(url)
  return (
    <div className="media-frame media-video">
      {embed.kind === 'file' ? (
        <video src={embed.src} controls />
      ) : (
        <iframe
          src={embed.src}
          title="Відео до питання"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
        />
      )}
    </div>
  )
}

/**
 * Sizes the card to its text so long questions still fit one screen: long options go one per row,
 * three short ones share a row, and type shrinks step by step as the text grows.
 */
function fitText(prompt: string, options: string[]) {
  const longest = Math.max(0, ...options.map((option) => option.trim().length))
  const promptLength = prompt.trim().length
  return {
    layout: `${longest > 32 ? 'is-list' : options.length === 3 ? 'is-three' : ''}${longest > 14 ? ' is-wide' : ''}`,
    optionScale: longest > 110 ? 0.66 : longest > 70 ? 0.76 : longest > 32 ? 0.88 : 1,
    promptScale: promptLength > 180 ? 0.58 : promptLength > 110 ? 0.7 : promptLength > 60 ? 0.84 : 1,
  }
}

export function QuestionCard({
  question,
  revealed = false,
  variant = 'preview',
  picked,
  onPick,
  voters,
}: {
  question: Question
  revealed?: boolean
  variant?: 'preview' | 'stage'
  /** Option the host locked in (index among playable options). */
  picked?: number
  onPick?: (index: number) => void
  /** After the reveal: which teams chose each option on their phones. */
  voters?: { name: string; color: string }[][]
}) {
  const { options, correctIndex } = playableOptions(question)
  const canPick = Boolean(onPick) && !revealed
  const fit = fitText(question.prompt, options)

  return (
    <article
      className={`question-card question-card-${variant}${question.mediaType !== 'none' && question.mediaUrl.trim() ? ' has-media' : ''}`}
      style={{ '--prompt-scale': fit.promptScale, '--option-scale': fit.optionScale } as CSSProperties}
    >
      <QuestionMedia question={question} />

      <h2 className={question.prompt.trim() ? 'question-prompt' : 'question-prompt is-placeholder'}>
        {question.prompt.trim() || 'Текст питання з’явиться тут'}
      </h2>

      <ol className={`option-grid ${fit.layout}`}>
        {options.map((option, index) => {
          const isPicked = index === picked
          // A wrong option someone chose — the host's lock-in or a team's phone — stays visible in red.
          const chosen = isPicked || Boolean(voters?.[index]?.length)
          const isCorrect = index === correctIndex
          const state = !revealed ? (isPicked ? 'is-picked' : '') : isCorrect ? 'is-correct' : chosen ? 'is-wrong' : 'is-dimmed'
          const content = (
            <>
              <span className="option-letter">{optionLetter(index)}</span>
              <span className="option-text">{option}</span>
              {revealed && voters?.[index]?.length ? (
                <span className="voters">
                  {voters[index].map((team) => (
                    <span key={team.name} className="voter-chip" style={{ '--team': team.color } as CSSProperties}>
                      {team.name}
                    </span>
                  ))}
                </span>
              ) : null}
              {revealed && isCorrect ? <Icon name="check" size={20} /> : null}
              {revealed && chosen && !isCorrect ? <Icon name="x" size={20} /> : null}
              {!revealed && isPicked ? <span className="picked-tag">Відповідь</span> : null}
            </>
          )
          return (
            <li
              key={index}
              className={`option-tile ${state}`}
              style={{ '--option': OPTION_COLORS[index % OPTION_COLORS.length] } as CSSProperties}
            >
              {canPick ? (
                <button
                  type="button"
                  className="option-pick"
                  aria-pressed={isPicked}
                  title={`${optionLetter(index)} — обрати варіант`}
                  onClick={() => onPick?.(index)}
                >
                  {content}
                </button>
              ) : (
                content
              )}
            </li>
          )
        })}
        {options.length === 0 ? <li className="option-tile is-placeholder">Додайте варіанти відповідей</li> : null}
      </ol>
      {revealed && question.explanation?.trim() ? (
        <p className="answer-explanation">{question.explanation.trim()}</p>
      ) : null}
    </article>
  )
}
