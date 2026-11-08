import { headlineWords } from '../mechanics'

export function HeadlineBoard({
  text,
  hints = [],
  guessed = [],
  revealed,
  onWordClick,
}: {
  text: string
  /** Words opened as hints during the round. */
  hints?: number[]
  /** After the reveal: words the team guessed. */
  guessed?: number[]
  revealed: boolean
  onWordClick?: (index: number) => void
}) {
  const words = headlineWords(text)
  if (!words.length) return <p className="muted center">Введіть заголовок — тут з’являться перші літери</p>

  return (
    <div className="headline-board">
      {words.map(({ word, initial }, index) => {
        const isHint = hints.includes(index)
        const isGuessed = guessed.includes(index)
        const visible = revealed || isHint
        const className = ['headline-word', visible ? 'is-open' : '', isHint ? 'is-hint' : '', isGuessed ? 'is-guessed' : ''].join(' ')
        const content = (
          <>
            <span className="headline-text">{visible ? word : initial}</span>
            {isHint ? <span className="headline-badge">підказка</span> : null}
            {isGuessed ? <span className="headline-badge">✓</span> : null}
          </>
        )
        // Clickable: closed letters during the round, then (after the reveal) every word that was not a hint.
        const clickable = onWordClick && !isHint
        return clickable ? (
          <button key={index} type="button" className={className} aria-pressed={revealed ? isGuessed : undefined} onClick={() => onWordClick(index)}>
            {content}
          </button>
        ) : (
          <span key={index} className={className}>
            {content}
          </span>
        )
      })}
    </div>
  )
}
