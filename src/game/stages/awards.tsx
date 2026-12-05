import { DegradedImage } from '../../components/DegradedImage'
import { FragmentPlayer } from '../../components/FragmentPlayer'
import { QuestionCard } from '../../components/QuestionCard'
import { formatNumber } from '../../format'
import { filledClues, stepCount, stepValue } from '../../mechanics'
import { currentValue, phoneVoters, pickOption } from './controls'
import { AnswerReveal, StagePrompt, ValueBadge } from './shared'
import type { StageProps } from './types'

export function ClassicBody(props: StageProps) {
  const { question, state } = props
  return (
    <QuestionCard
      question={question}
      revealed={Boolean(state.revealed)}
      variant="stage"
      picked={state.picked}
      onPick={pickOption(props)}
      voters={phoneVoters(props)}
    />
  )
}

export function MusicBody(props: StageProps) {
  const { module, question, state, update } = props
  const step = state.step ?? -1
  return (
    <div className="stage-stack">
      <StagePrompt text={question.prompt || 'Назвіть виконавця і трек'} />
      <FragmentPlayer
        revealUrl={question.revealUrl}
        url={question.mediaUrl}
        startAt={question.startAt}
        fragments={module.settings.fragments}
        step={step}
        revealed={Boolean(state.revealed)}
        onPlay={(index) => update((current) => ({ ...current, step: Math.max(current.step ?? -1, index) }))}
      />
      {state.revealed ? (
        <AnswerReveal text={question.answer} explanation={question.explanation} />
      ) : (
        <ValueBadge value={currentValue(props)} note={step < 0 ? 'за перший фрагмент' : `фрагмент ${step + 1}`} />
      )}
    </div>
  )
}

export function VideoBody(props: StageProps) {
  const { module, question, state, update } = props
  const step = state.step ?? -1
  return (
    <div className="stage-stack">
      <StagePrompt text={question.prompt || 'Що це за фільм?'} />
      <FragmentPlayer
        visual
        muted={module.settings.videoMuted}
        url={question.mediaUrl}
        startAt={question.startAt}
        fragments={module.settings.fragments}
        step={step}
        revealed={Boolean(state.revealed)}
        onPlay={(index) => update((current) => ({ ...current, step: Math.max(current.step ?? -1, index) }))}
      />
      {state.revealed ? (
        <AnswerReveal text={question.answer} explanation={question.explanation} />
      ) : (
        <ValueBadge value={currentValue(props)} note={step < 0 ? 'за перший фрагмент' : `фрагмент ${step + 1}`} />
      )}
    </div>
  )
}

export function CluesBody(props: StageProps) {
  const { module, question, state } = props
  const clues = filledClues(question)
  const step = state.step ?? 0
  return (
    <div className="stage-stack">
      <StagePrompt text={question.prompt || 'Що це за фільм?'} />
      <ol className="clue-list">
        {clues.map((clue, index) => {
          const open = state.revealed || index <= step
          return (
            <li key={index} className={['clue-card', open ? 'is-open' : '', index === step && !state.revealed ? 'is-current' : ''].join(' ')}>
              <span className="clue-number">Опис {index + 1}</span>
              <p className="clue-text">{open ? clue : '???'}</p>
              <span className="clue-value">{formatNumber(stepValue(question.points, index, clues.length))}</span>
            </li>
          )
        })}
      </ol>
      {state.revealed ? (
        <AnswerReveal text={question.answer} explanation={question.explanation} />
      ) : (
        <ValueBadge value={currentValue(props)} note={`опис ${step + 1} з ${stepCount(module, question)}`} />
      )}
    </div>
  )
}

export function PixelBody(props: StageProps) {
  const { module, question, state } = props
  const steps = stepCount(module)
  const step = state.step ?? 0
  return (
    <div className="stage-stack">
      <StagePrompt text={question.prompt || 'Що на картинці?'} />
      <div className="stage-picture">
        <DegradedImage
          src={question.mediaUrl}
          method={module.settings.revealMethod}
          step={step}
          steps={steps}
          revealed={Boolean(state.revealed)}
          seed={question.id}
        />
      </div>
      {state.revealed ? (
        <AnswerReveal text={question.answer} explanation={question.explanation} />
      ) : (
        <ValueBadge value={currentValue(props)} note={`крок ${step + 1} з ${steps}`} />
      )}
    </div>
  )
}
