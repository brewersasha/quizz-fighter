import { HeadlineBoard } from '../../components/HeadlineBoard'
import { formatNumber, formatSigned } from '../../format'
import { headlineScore, headlineWords } from '../../mechanics'
import { clickWord } from './controls'
import { StagePrompt, ValueBadge } from './shared'
import type { StageProps } from './types'

/**
 * One team per headline. During the round a click on a letter opens that word (a hint, costs points).
 * After "Показати заголовок" the host clicks the words the team guessed; the score is shown live.
 */
export function HeadlineBody(props: StageProps) {
  const { module, question, state, teams, turnTeam } = props
  const words = headlineWords(question.answer)
  const hints = state.hints?.length ?? 0
  const guessed = state.guessed?.length ?? 0
  const player = teams.find((team) => team.id === state.playerId) ?? turnTeam

  return (
    <div className="stage-stack">
      {question.prompt ? <StagePrompt kicker="Тема" text={question.prompt} /> : null}
      <HeadlineBoard
        text={question.answer}
        hints={state.hints}
        guessed={state.guessed}
        revealed={Boolean(state.revealed)}
        onWordClick={(index) => clickWord(props, index)}
      />
      {state.revealed ? (
        <section className="host-panel headline-score">
          <span className="host-panel-title">Клацніть слова, які вгадала команда{player ? ` «${player.name}»` : ''}</span>
          <span className="headline-sum">
            {guessed} × {formatNumber(module.settings.wordPoints)}
            {hints ? ` − ${hints} × ${formatNumber(module.settings.hintPenalty)}` : ''} = <strong>{formatSigned(headlineScore(module, state))}</strong>
          </span>
        </section>
      ) : (
        <ValueBadge
          value={module.settings.wordPoints}
          note={`за вгадане слово · підказок ${hints} з ${words.length} (−${formatNumber(module.settings.hintPenalty)} за кожну) · клік на літеру відкриває слово`}
        />
      )}
      {state.revealed && question.explanation?.trim() ? (
        <p className="answer-explanation">{question.explanation.trim()}</p>
      ) : null}
    </div>
  )
}
