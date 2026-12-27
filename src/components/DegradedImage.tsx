import { useEffect, useId, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { RevealMethod } from '../types'
import { Icon } from './Icon'

const TILE_COLS = 6
const TILE_ROWS = 4
const PUZZLE_COLS = 5
const PUZZLE_ROWS = 4

function seededRandom(seed: string) {
  let hash = 2166136261
  for (const char of seed) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619)
  return () => {
    hash = Math.imul(hash ^ (hash >>> 15), 2246822507)
    hash = Math.imul(hash ^ (hash >>> 13), 3266489909)
    return ((hash ^= hash >>> 16) >>> 0) / 4294967296
  }
}

function seededOrder(random: () => number, count: number) {
  const order = Array.from({ length: count }, (_, index) => index)
  for (let index = count - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1))
    ;[order[index], order[swap]] = [order[swap], order[index]]
  }
  return order
}

/**
 * Puzzle layout for a step: the first `fixed` positions (in a seeded order) hold
 * their own piece, the rest are cycled by one so none of them sits in place.
 */
function puzzlePositions(order: number[], fixed: number) {
  const positionOf = new Map<number, number>()
  order.slice(0, fixed).forEach((position) => positionOf.set(position, position))
  const rest = order.slice(fixed)
  rest.forEach((position, index) => positionOf.set(rest[(index + 1) % rest.length], position))
  return positionOf
}

/**
 * Shows an image at reveal stage `step` of `steps` (0 = hardest).
 * pixelate — tiny canvas upscaled without smoothing; blur — halves every step;
 * tiles — covers open in random order; zoom — extreme close-up that pulls back;
 * spotlight — light spots appear on a dark picture; puzzle — shuffled pieces
 * settle into place; sketch — edge-detected outline that gains colour.
 */
export function DegradedImage({
  src,
  method,
  step,
  steps,
  revealed,
  seed,
}: {
  src: string
  method: RevealMethod
  step: number
  steps: number
  revealed: boolean
  seed: string
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const filterId = `sketch-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  // Load results are keyed by src, so a stale image is ignored without resetting state in an effect.
  const [loaded, setLoaded] = useState<{ src: string; image: HTMLImageElement | null }>({ src: '', image: null })
  const image = loaded.src === src ? loaded.image : null
  const failed = loaded.src === src && !loaded.image

  const layout = useMemo(() => {
    const random = seededRandom(seed)
    return {
      tiles: seededOrder(random, TILE_COLS * TILE_ROWS),
      puzzle: seededOrder(random, PUZZLE_COLS * PUZZLE_ROWS),
      focus: { x: 20 + random() * 60, y: 20 + random() * 60 },
      spots: Array.from({ length: 10 }, () => ({ x: 12 + random() * 76, y: 12 + random() * 76 })),
    }
  }, [seed])

  useEffect(() => {
    if (!src) return
    const img = new Image()
    img.onload = () => setLoaded({ src, image: img })
    img.onerror = () => setLoaded({ src, image: null })
    img.src = src
    return () => {
      img.onload = null
      img.onerror = null
    }
  }, [src])

  const pixelsAcross = Math.round(6 * Math.pow(1.9, step))

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !image || method !== 'pixelate' || revealed) return
    const ratio = image.naturalHeight / image.naturalWidth || 0.66
    canvas.width = pixelsAcross
    canvas.height = Math.max(1, Math.round(pixelsAcross * ratio))
    const context = canvas.getContext('2d')
    if (!context) return
    context.imageSmoothingEnabled = true
    context.drawImage(image, 0, 0, canvas.width, canvas.height)
  }, [image, method, pixelsAcross, revealed])

  if (!src || failed) {
    return (
      <div className="media-frame media-error">
        <Icon name="alert" />
        <span>{src ? 'Не вдалося завантажити зображення' : 'Додайте посилання на зображення'}</span>
      </div>
    )
  }

  const ratio = image ? image.naturalWidth / image.naturalHeight : 1.5
  // Width follows the height cap so tall pictures don't push the controls off screen.
  const frameStyle = { aspectRatio: String(ratio), '--ratio': ratio } as CSSProperties
  const progress = steps > 0 ? step / steps : 1

  if (method === 'pixelate' && !revealed) {
    return (
      <div className="media-frame degraded" style={frameStyle}>
        <canvas ref={canvasRef} className="degraded-canvas" aria-label="Зображення, що поступово відкривається" />
      </div>
    )
  }

  if (method === 'puzzle' && !revealed) {
    const fixed = Math.round((PUZZLE_COLS * PUZZLE_ROWS * step) / steps)
    const positionOf = puzzlePositions(layout.puzzle, fixed)
    const url = `url("${src.replace(/"/g, '%22')}")`
    return (
      <div className="media-frame degraded puzzle" style={frameStyle} aria-label="Перемішане зображення">
        {Array.from({ length: PUZZLE_COLS * PUZZLE_ROWS }, (_, piece) => {
          const position = positionOf.get(piece) ?? piece
          return (
            <span
              key={piece}
              className={position === piece ? 'puzzle-piece is-placed' : 'puzzle-piece'}
              style={{
                left: `${((position % PUZZLE_COLS) * 100) / PUZZLE_COLS}%`,
                top: `${(Math.floor(position / PUZZLE_COLS) * 100) / PUZZLE_ROWS}%`,
                width: `${100 / PUZZLE_COLS}%`,
                height: `${100 / PUZZLE_ROWS}%`,
                backgroundImage: url,
                backgroundSize: `${PUZZLE_COLS * 100}% ${PUZZLE_ROWS * 100}%`,
                backgroundPosition: `${((piece % PUZZLE_COLS) * 100) / (PUZZLE_COLS - 1)}% ${(Math.floor(piece / PUZZLE_COLS) * 100) / (PUZZLE_ROWS - 1)}%`,
              }}
            />
          )
        })}
      </div>
    )
  }

  let imageStyle: CSSProperties | undefined
  if (!revealed) {
    if (method === 'blur') {
      imageStyle = { filter: `blur(${36 / Math.pow(1.9, step)}px)`, transform: 'scale(1.08)' }
    } else if (method === 'zoom') {
      imageStyle = {
        transform: `scale(${Math.pow(8, 1 - progress).toFixed(3)})`,
        transformOrigin: `${layout.focus.x}% ${layout.focus.y}%`,
      }
    } else if (method === 'spotlight') {
      // Ellipse radii in % of each side; scaling the vertical one by the aspect ratio keeps the spots round.
      const radius = 11 + step * 2.5
      const mask = layout.spots
        .slice(0, step + 1)
        .map(
          (spot) =>
            `radial-gradient(${radius}% ${radius * ratio}% at ${spot.x}% ${spot.y}%, #000 70%, transparent 100%)`,
        )
        .join(', ')
      imageStyle = { maskImage: mask, WebkitMaskImage: mask }
    }
  }

  return (
    <div className={`media-frame degraded degraded-${method}${method === 'zoom' && image ? ' is-ready' : ''}`} style={frameStyle}>
      {method === 'sketch' && !revealed ? (
        <>
          <svg width="0" height="0" className="sr-only" aria-hidden="true">
            <filter id={filterId} colorInterpolationFilters="sRGB">
              <feColorMatrix type="saturate" values="0" />
              <feConvolveMatrix order="3" kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1" preserveAlpha="true" />
              <feComponentTransfer>
                <feFuncR type="linear" slope="-4" intercept="1" />
                <feFuncG type="linear" slope="-4" intercept="1" />
                <feFuncB type="linear" slope="-4" intercept="1" />
              </feComponentTransfer>
            </filter>
          </svg>
          <img src={src} alt="" className="degraded-img" style={{ filter: `url(#${filterId})` }} />
          <img
            src={src}
            alt=""
            className="degraded-img degraded-layer"
            style={{ opacity: Math.min(0.75, progress * 0.9) }}
          />
        </>
      ) : (
        <img src={src} alt="" className="degraded-img" style={imageStyle} />
      )}
      {method === 'tiles' ? (
        <div className="tile-cover" style={{ '--cols': TILE_COLS, '--rows': TILE_ROWS } as CSSProperties} aria-hidden="true">
          {layout.tiles.map((_, position) => (
            <span
              key={position}
              className={
                revealed ||
                layout.tiles.indexOf(position) < Math.round((TILE_COLS * TILE_ROWS * (step + 1)) / (steps + 1))
                  ? 'tile is-open'
                  : 'tile'
              }
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}
