import { IconButton } from '../components/ui'
import { MECHANICS, MECHANIC_ORDER, PHONE_SUPPORT } from '../mechanics'
import type { MechanicId } from '../types'

export function MechanicPicker({ onPick, onCancel }: { onPick: (mechanic: MechanicId) => void; onCancel: () => void }) {
  return (
    <div className="mechanic-picker">
      <header className="editor-toolbar">
        <div>
          <h2>Новий модуль</h2>
          <p className="muted">Модуль — це механіка гри. Оберіть, як гратимуть цей блок питань.</p>
        </div>
        <IconButton icon="x" label="Скасувати" onClick={onCancel} />
      </header>

      <div className="mechanic-grid">
        {MECHANIC_ORDER.map((id) => {
          const meta = MECHANICS[id]
          return (
            <button
              key={id}
              type="button"
              className="mechanic-card"
              disabled={!meta.available}
              onClick={() => onPick(id)}
            >
              <span className="mechanic-emoji" aria-hidden="true">
                {meta.emoji}
              </span>
              <strong>
                {meta.name}
                {!meta.available ? <span className="tag tag-soon">в розробці</span> : null}
                {meta.available && PHONE_SUPPORT[id] !== 'none' ? (
                  <span className="tag" title={PHONE_SUPPORT[id] === 'required' ? 'Потрібні телефони' : 'Можна з телефонами'}>
                    {PHONE_SUPPORT[id] === 'required' ? '📱 телефони' : '📱'}
                  </span>
                ) : null}
              </strong>
              <span className="muted">{meta.short}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
