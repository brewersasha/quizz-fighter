import { IconButton, Stepper } from '../components/ui'
import type { Scenario } from '../types'

export function ScenarioSettings({
  scenario,
  onChange,
  onDuplicate,
  onDelete,
}: {
  scenario: Scenario
  onChange: (patch: Partial<Scenario>) => void
  onDuplicate: () => void
  onDelete: () => void
}) {
  return (
    <div className="question-editor">
      <header className="editor-toolbar">
        <span className="editor-kicker">Налаштування сценарію</span>
        <div className="toolbar-actions">
          <IconButton icon="copy" label="Дублювати сценарій" onClick={onDuplicate} />
          <IconButton icon="trash" label="Видалити сценарій" tone="danger" onClick={onDelete} />
        </div>
      </header>

      <div className="field">
        <label htmlFor="scenario-name" className="field-label">
          Назва
        </label>
        <input
          id="scenario-name"
          className="input input-lg"
          value={scenario.name}
          onChange={(event) => onChange({ name: event.target.value })}
        />
      </div>

      <div className="field">
        <label htmlFor="scenario-description" className="field-label">
          Опис <span className="field-hint">необов’язково</span>
        </label>
        <textarea
          id="scenario-description"
          className="input"
          rows={2}
          value={scenario.description}
          placeholder="Для кого і про що ця гра"
          onChange={(event) => onChange({ description: event.target.value })}
        />
      </div>

      <div className="field">
        <span className="field-label">Кількість команд</span>
        <div className="range-row">
          <span className="muted">від</span>
          <Stepper
            label="Мінімум команд"
            value={scenario.minTeams}
            min={1}
            max={scenario.maxTeams}
            onChange={(minTeams) => onChange({ minTeams })}
          />
          <span className="muted">до</span>
          <Stepper
            label="Максимум команд"
            value={scenario.maxTeams}
            min={scenario.minTeams}
            max={12}
            onChange={(maxTeams) => onChange({ maxTeams })}
          />
        </div>
      </div>

      <p className="field-hint">Режим відповідей і правила тепер налаштовуються в кожному модулі окремо.</p>
    </div>
  )
}
