import type { CSSProperties } from 'react'
import { QuestionCard } from '../../components/QuestionCard'
import { maxBet } from '../../mechanics'
import { phoneVoters, pickOption } from './controls'
import { StagePrompt, TeamRows } from './shared'
import type { StageProps } from './types'
import { formatNumber } from '../../format'

function BetInput({ props, teamId, hidden }: { props: StageProps; teamId: string; hidden: boolean }) {
  const { module, state, update, scoresBefore } = props
  const limit = maxBet(module, scoresBefore[teamId] ?? 0)
  const bet = state.bets?.[teamId] ?? 0
  const setBet = (value: number) =>
    update((current) => ({ ...current, bets: { ...current.bets, [teamId]: Math.min(limit, Math.max(0, value)) } }))

  return (
    <div className="bet-row">
      <input
        className={hidden ? 'input input-narrow is-secret' : 'input input-narrow'}
        inputMode="numeric"
        autoComplete="off"
        aria-label="Ставка"
        value={bet || ''}
        placeholder="0"
        onChange={(event) => setBet(Number(event.target.value.replace(/\D/g, '')) || 0)}
      />
      <div className="bet-quick">
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setBet(Math.round(limit / 2 / 10) * 10)} disabled={!limit}>
          ½
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setBet(limit)} disabled={!limit}>
          Ва-банк
        </button>
      </div>
      <span className="muted bet-limit">{limit ? `до ${limit}` : 'немає балів для ставки'}</span>
    </div>
  )
}

export function WagerBody(props: StageProps) {
  const { module, question, state, teams } = props
  const phase = state.phase ?? 'bet'
  const isFinal = module.mechanic === 'final'

  if (phase === 'bet') {
    return (
      <div className="stage-stack">
        {isFinal ? (
          <StagePrompt kicker="Фінальний ризик" text="Зробіть таємну ставку. Питання з’явиться після ставок." />
        ) : (
          <>
            <StagePrompt kicker="Спершу ставка" text={question.prompt} />
          </>
        )}
        <TeamRows title={isFinal ? 'Таємні ставки' : 'Ставки команд'} teams={teams} secret={isFinal}>
          {(team, hidden) => <BetInput props={props} teamId={team.id} hidden={hidden} />}
        </TeamRows>
      </div>
    )
  }

  return (
    <div className="stage-stack">
      <QuestionCard
        question={question}
        revealed={Boolean(state.revealed)}
        variant="stage"
        picked={state.picked}
        onPick={pickOption(props)}
        voters={phoneVoters(props)}
      />
      {state.revealed ? (
        <section className="host-panel">
          <div className="host-panel-head">
            <span className="host-panel-title">Ставки · позначте, хто відповів правильно (клік по команді внизу)</span>
          </div>
          <div className="bet-results">
            {teams.map((team) => {
              const bet = state.bets?.[team.id] ?? 0
              const correct = state.correct?.includes(team.id)
              return (
                <div key={team.id} className="bet-result" style={{ '--team': team.color } as CSSProperties}>
                  <span className="team-row-name">{team.name}</span>
                  <span className="muted">ставка {formatNumber(bet)}</span>
                  <strong className={bet ? (correct ? 'delta-plus' : 'delta-minus') : 'muted'}>
                    {bet ? (correct ? `+${formatNumber(bet)}` : `−${formatNumber(bet)}`) : '0'}
                  </strong>
                </div>
              )
            })}
          </div>
        </section>
      ) : null}
    </div>
  )
}
