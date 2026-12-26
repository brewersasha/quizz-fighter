import type { CSSProperties } from 'react'
import { DegradedImage } from '../components/DegradedImage'
import { Icon } from '../components/Icon'
import { Dropdown, MenuItem } from '../components/Dropdown'
import { ColorSwatches, IconButton, Segmented, Stepper } from '../components/ui'
import { PALETTE } from '../data'
import { MECHANICS, MECHANIC_ORDER, ONE_TEAM_MECHANICS, REVEAL_METHODS, SAMPLE_IMAGE, stepValue } from '../mechanics'
import type { AnswerMode, GameModule, MechanicId, ModuleSettings, Scenario } from '../types'
import { formatNumber } from '../format'

function NumberField({
  label,
  hint,
  value,
  onChange,
  step = 10,
}: {
  label: string
  hint?: string
  value: number
  onChange: (value: number) => void
  step?: number
}) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      <input
        type="number"
        className="input input-narrow"
        min={0}
        step={step}
        value={value}
        onChange={(event) => onChange(Math.max(0, Number(event.target.value) || 0))}
      />
      {hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  )
}

function PhoneNote({ required = false }: { required?: boolean }) {
  return (
    <p className="callout callout-accent">
      <span aria-hidden="true">📱</span>
      <span>
        {required
          ? 'Найкраще грати з телефонами капітанів. Без них ведучий відмічає команди вручну.'
          : 'Капітани можуть відповідати з телефонів.'}
      </span>
    </p>
  )
}

function ValueLadder({ steps, label, points = 500 }: { steps: number; label: (step: number) => string; points?: number }) {
  const values = Array.from({ length: steps }, (_, step) => stepValue(points, step, steps))
  return (
    <p className="field-hint">
      {label(steps)} Для питання на {formatNumber(points)} балів: {values.map(formatNumber).join(' → ')}.
    </p>
  )
}

/** Fragment lengths for music/video — shared by the whole module, editable from the module or any of its questions. */
export function FragmentsField({
  fragments,
  onChange,
  points,
  label = 'Фрагменти, секунди',
}: {
  fragments: number[]
  onChange: (fragments: number[]) => void
  points?: number
  label?: string
}) {
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="fragment-editor">
        {fragments.map((seconds, index) => (
          <div key={index} className="fragment-chip">
            <span className="muted">{index + 1}</span>
            <input
              type="number"
              min={1}
              aria-label={`Довжина фрагмента ${index + 1}`}
              value={seconds}
              onChange={(event) =>
                onChange(fragments.map((item, itemIndex) => (itemIndex === index ? Math.max(1, Number(event.target.value) || 1) : item)))
              }
            />
            <span className="muted">с</span>
            <IconButton
              icon="x"
              size={12}
              label="Прибрати фрагмент"
              disabled={fragments.length <= 1}
              onClick={() => onChange(fragments.filter((_, itemIndex) => itemIndex !== index))}
            />
          </div>
        ))}
        {fragments.length < 6 ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange([...fragments, (fragments.at(-1) ?? 5) * 2])}>
            <Icon name="plus" size={14} /> Фрагмент
          </button>
        ) : null}
      </div>
      <ValueLadder
        steps={fragments.length}
        points={points}
        label={() => 'Кожен наступний фрагмент довший, а бали за вгадування менші.'}
      />
    </div>
  )
}

function MechanicSettings({
  mechanic,
  settings,
  sampleImage,
  onChange,
}: {
  mechanic: MechanicId
  settings: ModuleSettings
  sampleImage: string
  onChange: (patch: Partial<ModuleSettings>) => void
}) {
  switch (mechanic) {
    case 'music':
    case 'video':
      return (
        <>
          <FragmentsField fragments={settings.fragments} onChange={(fragments) => onChange({ fragments })} />
          {mechanic === 'video' ? (
            <label className="switch-row">
              <input type="checkbox" checked={settings.videoMuted} onChange={(event) => onChange({ videoMuted: event.target.checked })} />
              <span className="switch" aria-hidden="true" />
              <span>Без звуку — вгадувати лише за картинкою</span>
            </label>
          ) : null}
        </>
      )

    case 'pixel':
      return (
        <>
          <div className="field">
            <span className="field-label">Як відкривати зображення</span>
            <div className="reveal-grid" role="radiogroup" aria-label="Метод відкриття">
              {REVEAL_METHODS.map((method) => (
                <button
                  key={method.id}
                  type="button"
                  role="radio"
                  aria-checked={settings.revealMethod === method.id}
                  className={settings.revealMethod === method.id ? 'reveal-card is-active' : 'reveal-card'}
                  onClick={() => onChange({ revealMethod: method.id })}
                >
                  <span className="reveal-thumb" aria-hidden="true">
                    <DegradedImage
                      src={sampleImage}
                      method={method.id}
                      step={1}
                      steps={settings.steps}
                      revealed={false}
                      seed={`demo-${method.id}`}
                    />
                  </span>
                  <strong>{method.name}</strong>
                  <span className="muted">{method.hint}</span>
                </button>
              ))}
            </div>
          </div>
          <div className="field">
            <span className="field-label">Кроки до повного зображення</span>
            <Stepper label="Кількість кроків" value={settings.steps} min={2} max={8} onChange={(steps) => onChange({ steps })} />
            <ValueLadder steps={settings.steps} label={() => 'Що раніше вгадали — то більше балів.'} />
          </div>
        </>
      )

    case 'headline':
      return (
        <div className="field-grid">
          <NumberField label="Бали за вгадане слово" value={settings.wordPoints} onChange={(wordPoints) => onChange({ wordPoints })} />
          <NumberField
            label="Мінус за відкрите слово"
            value={settings.hintPenalty}
            step={5}
            onChange={(hintPenalty) => onChange({ hintPenalty })}
            hint={`Наприклад, 4 вгадані й 2 відкриті: ${formatNumber(4 * settings.wordPoints - 2 * settings.hintPenalty)} балів.`}
          />
        </div>
      )

    case 'wager':
      return (
        <div className="field">
          <span className="field-label">Максимальна ставка</span>
          <Segmented<number>
            label="Максимальна ставка"
            value={settings.betCap}
            onChange={(betCap) => onChange({ betCap })}
            options={[
              { value: 0, label: 'Усі бали' },
              { value: 300, label: '300' },
              { value: 500, label: '500' },
              { value: 1000, label: '1000' },
            ]}
          />
          <p className="field-hint">Ставка не може перевищувати поточний рахунок команди.</p>
        </div>
      )

    case 'closest':
      return (
        <div className="field-grid">
          <NumberField label="Бали за найближчу відповідь" value={settings.closestPoints} onChange={(closestPoints) => onChange({ closestPoints })} />
          <NumberField
            label="Бонус за точне влучання"
            value={settings.exactBonus}
            onChange={(exactBonus) => onChange({ exactBonus })}
            hint="Нічия — бали отримують усі найближчі."
          />
        </div>
      )

    case 'draw':
      return (
        <>
          <div className="field-grid">
            <NumberField
              label="Час на малювання, с"
              value={settings.drawSeconds}
              onChange={(drawSeconds) => onChange({ drawSeconds })}
              hint="Потім стартує час на відповідь з питання. 0 — без обмеження."
            />
            <NumberField
              label="Бонус команді художника"
              value={settings.drawerPoints}
              onChange={(drawerPoints) => onChange({ drawerPoints })}
              hint="Нараховується, якщо хтось вгадав малюнок. Малюють команди по черзі."
            />
          </div>
          <PhoneNote required />
        </>
      )

    case 'blitz':
      return (
        <>
          <NumberField
            label="Мінус за неправильну відповідь"
            value={settings.wrongPenalty}
            onChange={(wrongPenalty) => onChange({ wrongPenalty })}
          />
          <PhoneNote required />
        </>
      )

    case 'final':
      return (
        <p className="callout callout-accent">
          <Icon name="alert" size={16} />
          <span>Ставки таємні — до всіх набраних балів. Зазвичай у фіналі одне питання.</span>
        </p>
      )

    default:
      return null
  }
}

/** One line that says what the module is set to, shown while the settings are folded. */
function settingsSummary(module: GameModule) {
  const parts = [ONE_TEAM_MECHANICS.includes(module.mechanic) ? 'одна команда на питання' : module.answerMode === 'simultaneous' ? 'усі одночасно' : 'по черзі']
  const { settings } = module
  switch (module.mechanic) {
    case 'pixel':
      parts.push(REVEAL_METHODS.find((method) => method.id === settings.revealMethod)?.name ?? '', `${settings.steps} кроків`)
      break
    case 'music':
    case 'video':
      parts.push(`фрагменти ${settings.fragments.join(' · ')} с`)
      if (module.mechanic === 'video' && settings.videoMuted) parts.push('без звуку')
      break
    case 'headline':
      parts.push(`${formatNumber(settings.wordPoints)} за слово`, `−${formatNumber(settings.hintPenalty)} за відкрите`)
      break
    case 'wager':
      parts.push(settings.betCap ? `ставка до ${formatNumber(settings.betCap)}` : 'ставка до всіх балів')
      break
    case 'closest':
      parts.push(`${formatNumber(settings.closestPoints)} найближчим`, `+${formatNumber(settings.exactBonus)} за точність`)
      break
    case 'draw':
      parts.push(settings.drawSeconds ? `малювання ${settings.drawSeconds} с` : 'малювання без ліміту')
      break
    case 'blitz':
      parts.push(`−${formatNumber(settings.wrongPenalty)} за помилку`)
      break
  }
  return parts.filter(Boolean).join(' · ')
}

/** Module header for the builder workspace: name and actions always visible, settings fold away. */
export function ModuleEditor({
  module,
  sampleImage,
  open,
  onToggle,
  onChange,
  onDuplicate,
  onDelete,
  onMove,
  destinationScenarios,
  onTransfer,
}: {
  module: GameModule
  /** A picture from this module's questions, used for the reveal-method thumbnails. */
  sampleImage?: string
  /** Whether the settings block is unfolded. */
  open: boolean
  onToggle: () => void
  onChange: (patch: Partial<GameModule>) => void
  onDuplicate: () => void
  onDelete: () => void
  onMove: (direction: -1 | 1) => void
  destinationScenarios: Scenario[]
  onTransfer: (scenarioId: string) => void
}) {
  const meta = MECHANICS[module.mechanic]

  return (
    <section className="module-head" style={{ '--round': module.color } as CSSProperties} aria-label="Модуль">
      <header className="module-head-top">
        <span className="module-head-emoji" aria-hidden="true">
          {meta.emoji}
        </span>
        <div className="module-head-name">
          <span className="editor-kicker">Модуль · {meta.name}</span>
          <input
            className="input module-name-input"
            aria-label="Назва модуля"
            value={module.name}
            placeholder={meta.name}
            onChange={(event) => onChange({ name: event.target.value })}
          />
        </div>
        <div className="toolbar-actions">
          {destinationScenarios.length ? (
            <Dropdown
              ariaLabel="Перенести модуль до іншої гри"
              label={<Icon name="shuffle" size={16} />}
              align="right"
            >
              {(close) => (
                <>
                  <div className="menu-label">Перенести модуль разом із питаннями до гри</div>
                  {destinationScenarios.map((scenario) => (
                    <MenuItem
                      key={scenario.id}
                      icon="shuffle"
                      label={scenario.name || 'Без назви'}
                      onClick={() => {
                        onTransfer(scenario.id)
                        close()
                      }}
                    />
                  ))}
                </>
              )}
            </Dropdown>
          ) : null}
          <IconButton icon="up" label="Перемістити модуль вище" onClick={() => onMove(-1)} />
          <IconButton icon="down" label="Перемістити модуль нижче" onClick={() => onMove(1)} />
          <IconButton icon="copy" label="Дублювати модуль" onClick={onDuplicate} />
          <IconButton icon="trash" label="Видалити модуль" tone="danger" onClick={onDelete} />
        </div>
      </header>

      <button type="button" className="module-settings-toggle" aria-expanded={open} onClick={onToggle}>
        <Icon name={open ? 'down' : 'right'} size={16} />
        <strong>Налаштування модуля</strong>
        {open ? null : <span className="muted">{settingsSummary(module)}</span>}
      </button>

      {open ? (
        <div className="module-settings">
          <div className="field-grid">
            <div className="field">
              <label htmlFor="module-mechanic" className="field-label">
                Механіка
              </label>
              <select
                id="module-mechanic"
                className="input"
                value={module.mechanic}
                onChange={(event) => onChange({ mechanic: event.target.value as MechanicId })}
              >
                {MECHANIC_ORDER.map((id) => (
                  <option key={id} value={id} disabled={!MECHANICS[id].available}>
                    {MECHANICS[id].emoji} {MECHANICS[id].name}
                    {MECHANICS[id].available ? '' : ' (в розробці)'}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <span className="field-label">Як відповідають команди</span>
              {ONE_TEAM_MECHANICS.includes(module.mechanic) ? (
                <p className="callout callout-accent">Одна команда на питання — команди чергуються.</p>
              ) : (
                <Segmented<AnswerMode>
                  label="Режим відповідей"
                  value={module.answerMode}
                  onChange={(answerMode) => onChange({ answerMode })}
                  options={[
                    { value: 'simultaneous', label: 'Усі одночасно' },
                    { value: 'sequential', label: 'По черзі' },
                  ]}
                />
              )}
            </div>
          </div>
          <p className="field-hint">{meta.rules}</p>

          <MechanicSettings
            mechanic={module.mechanic}
            settings={module.settings}
            sampleImage={sampleImage ?? SAMPLE_IMAGE}
            onChange={(patch) => onChange({ settings: { ...module.settings, ...patch } })}
          />

          <div className="field">
            <span className="field-label">Колір модуля</span>
            <ColorSwatches label="Колір модуля" colors={PALETTE} value={module.color} onChange={(color) => onChange({ color })} />
          </div>
        </div>
      ) : null}
    </section>
  )
}
