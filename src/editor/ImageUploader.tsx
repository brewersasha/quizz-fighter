import { useRef, useState, type DragEvent, type ReactNode } from 'react'
import { Icon } from '../components/Icon'

const MAX_SIDE = 1280

/** Downscales a picture to fit MAX_SIDE and re-encodes it as JPEG, so it stays small enough for browser storage. */
async function fileToDataUrl(file: File) {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  const context = canvas.getContext('2d')
  if (!context) throw new Error('canvas')
  context.fillStyle = '#fff'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return canvas.toDataURL('image/jpeg', 0.82)
}

const sizeLabel = (dataUrl: string) => `${Math.round((dataUrl.length * 0.75) / 1024)} КБ`

/** Picture input: upload, drag & drop, paste from clipboard, or a link. */
export function ImageUploader({
  value,
  onChange,
  label = 'Зображення',
}: {
  value: string
  onChange: (url: string) => void
  label?: ReactNode
}) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const isUpload = value.startsWith('data:')

  const accept = async (file: File | undefined) => {
    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Це не зображення')
      return
    }
    setBusy(true)
    setError(null)
    try {
      onChange(await fileToDataUrl(file))
    } catch {
      setError('Не вдалося прочитати файл')
    } finally {
      setBusy(false)
    }
  }

  const onDrop = (event: DragEvent) => {
    event.preventDefault()
    setDragging(false)
    void accept(event.dataTransfer.files[0])
  }

  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div
        className={dragging ? 'uploader is-dragging' : 'uploader'}
        tabIndex={0}
        onDragOver={(event) => {
          event.preventDefault()
          setDragging(true)
        }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        onPaste={(event) => {
          const file = [...event.clipboardData.files].find((item) => item.type.startsWith('image/'))
          if (file) {
            event.preventDefault()
            void accept(file)
          }
        }}
      >
        {value ? <img className="uploader-thumb" src={value} alt="" /> : <Icon name="image" size={28} />}
        <div className="uploader-text">
          <strong>{busy ? 'Обробляємо…' : value ? 'Замінити картинку' : 'Перетягніть картинку сюди'}</strong>
          <span className="muted">
            або{' '}
            <button type="button" className="link-btn" onClick={() => fileRef.current?.click()}>
              оберіть файл
            </button>
            , або вставте Ctrl+V
          </span>
          {isUpload ? <span className="muted">Завантажено · {sizeLabel(value)}</span> : null}
          {error ? <span className="uploader-error">{error}</span> : null}
        </div>
        {value ? (
          <button type="button" className="icon-btn icon-btn-danger" aria-label="Прибрати картинку" onClick={() => onChange('')}>
            <Icon name="trash" size={16} />
          </button>
        ) : null}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          hidden
          onChange={(event) => {
            void accept(event.target.files?.[0])
            event.target.value = ''
          }}
        />
      </div>
      <input
        type="url"
        className="input"
        aria-label="Посилання на зображення"
        placeholder="…або посилання https://"
        value={isUpload ? '' : value}
        onChange={(event) => onChange(event.target.value)}
      />
    </div>
  )
}
