import QRCode from 'qrcode'
import { useEffect, useState, type CSSProperties } from 'react'
import { Icon } from '../components/Icon'
import type { Team } from '../types'
import { useRoom } from './room'

function useQr(text: string | null) {
  const [qr, setQr] = useState<{ text: string; url: string } | null>(null)
  useEffect(() => {
    if (!text) return
    let alive = true
    QRCode.toDataURL(text, { margin: 1, width: 360, color: { dark: '#0b0b14', light: '#ffffff' } })
      .then((url) => alive && setQr({ text, url }))
      .catch(() => undefined)
    return () => {
      alive = false
    }
  }, [text])
  return qr?.text === text ? qr.url : null
}

/** QR code, room code and which teams have a captain connected. */
export function ConnectPanel({ teams, compact = false }: { teams: Team[]; compact?: boolean }) {
  const room = useRoom()
  const qr = useQr(room?.joinUrl ?? null)
  if (!room) return null

  if (!room.enabled) {
    return (
      <div className="connect-panel is-off">
        <div className="connect-intro">
          <span className="connect-emoji" aria-hidden="true">
            📱
          </span>
          <div>
            <strong>Телефони капітанів</strong>
            <p className="muted">
              Капітани відповідають зі своїх телефонів: варіанти, ставки, фейки, малюнки, кнопка бліцу. Потрібна та сама Wi-Fi мережа.
            </p>
          </div>
        </div>
        <button type="button" className="btn btn-primary" onClick={room.enable}>
          <Icon name="play" size={14} /> Підключити телефони
        </button>
      </div>
    )
  }

  const seated = teams.filter((team) => room.seats[team.id]).length

  return (
    <div className={compact ? 'connect-panel is-compact' : 'connect-panel'}>
      <div className="connect-qr">
        {qr ? <img src={qr} alt={`QR-код для входу: ${room.joinUrl}`} /> : <div className="connect-qr-placeholder" />}
      </div>
      <div className="connect-info">
        <span className="connect-label">Код кімнати</span>
        <strong className="connect-code">{room.code ?? '····'}</strong>
        {room.joinUrl ? <code className="connect-url">{room.joinUrl}</code> : null}
        <span className={`connect-status is-${room.status}`}>
          {room.status === 'online'
            ? `Онлайн · капітанів ${seated} з ${teams.length}`
            : room.status === 'connecting'
              ? 'Підключення…'
              : 'Сервер кімнат недоступний — запустіть гру через npm run dev'}
        </span>
        <ul className="connect-teams">
          {teams.map((team) => (
            <li key={team.id} className={room.seats[team.id] ? 'is-seated' : undefined} style={{ '--team': team.color } as CSSProperties}>
              <span className="connect-dot" />
              {team.name}
              <span className="muted">{room.seats[team.id] ? 'на зв’язку' : 'чекаємо'}</span>
            </li>
          ))}
        </ul>
        <details className="connect-help">
          <summary>Телефон не підключається?</summary>
          <ul>
            <li>Телефон має бути в тій самій Wi-Fi, що й ноутбук (не мобільний інтернет і не гостьова мережа).</li>
            <li>Спробуйте відкрити адресу вище в браузері телефона вручну.</li>
            <li>Сторінка не відкривається — Windows блокує вхідні з’єднання: дозвольте Node.js у брандмауері або позначте Wi-Fi як приватну мережу.</li>
          </ul>
        </details>
        <button type="button" className="link-btn" onClick={room.disable}>
          Вимкнути телефони
        </button>
      </div>
    </div>
  )
}
