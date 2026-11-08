import { memo, type ReactNode } from 'react'

/* Fighting-game stage backdrop: sunset sky, synthwave sun, mountains, pagodas and a glossy
   perspective floor. Smooth SVG (gradients, glow, soft clouds) — a 32-bit look that scales to any screen. */

const W = 640
const HORIZON = 232

const SKY: [number, string][] = [
  [0, '#0b0526'],
  [44, '#150838'],
  [80, '#220b4f'],
  [110, '#361062'],
  [136, '#52166f'],
  [158, '#761e72'],
  [176, '#9d296c'],
  [192, '#c43a5f'],
  [206, '#e3574c'],
  [218, '#f6823f'],
  [228, '#ffad45'],
]

// Fixed star field (deterministic so the picture never jumps between renders).
const STARS = Array.from({ length: 46 }, (_, index) => {
  const x = (index * 137.5) % W
  const y = (index * 53.3) % 120
  return { x: Math.round(x), y: Math.round(y), big: index % 7 === 0, delay: (index % 5) * 0.7 }
})

function Pagoda({ cx, base, s, lit = '#ff9a3c' }: { cx: number; base: number; s: number; lit?: string }) {
  const tiers = 4
  const parts: ReactNode[] = []
  let y = base
  let width = 62 * s
  for (let tier = 0; tier < tiers; tier += 1) {
    const bodyH = 18 * s
    const roofH = 9 * s
    const overhang = 12 * s
    y -= bodyH
    parts.push(<rect key={`b${tier}`} x={cx - width / 2} y={y} width={width} height={bodyH} />)
    // Lit windows: a row of small warm squares.
    const count = Math.max(2, Math.round(width / (14 * s)))
    for (let i = 0; i < count; i += 1) {
      const wx = cx - width / 2 + ((i + 0.5) * width) / count - 2 * s
      parts.push(<rect key={`w${tier}-${i}`} x={wx} y={y + 6 * s} width={4 * s} height={6 * s} fill={lit} className="arena-window" />)
    }
    y -= roofH
    const left = cx - width / 2 - overhang
    const right = cx + width / 2 + overhang
    parts.push(
      <polygon
        key={`r${tier}`}
        points={[
          [left - 5 * s, y + roofH - 6 * s],
          [left, y + roofH],
          [right, y + roofH],
          [right + 5 * s, y + roofH - 6 * s],
          [cx + width * 0.32, y],
          [cx - width * 0.32, y],
        ]
          .map((point) => point.join(','))
          .join(' ')}
      />,
    )
    // Lanterns under the eaves of the lowest roof.
    if (tier === 0) {
      parts.push(
        <rect key="l1" x={left + 2 * s} y={y + roofH + 2 * s} width={5 * s} height={7 * s} fill="#ff3b4f" className="arena-lantern" />,
        <rect key="l2" x={right - 7 * s} y={y + roofH + 2 * s} width={5 * s} height={7 * s} fill="#ff3b4f" className="arena-lantern" />,
      )
    }
    width *= 0.8
  }
  parts.push(<rect key="spire" x={cx - 1.5 * s} y={y - 14 * s} width={3 * s} height={14 * s} />)
  return <g fill="#12041f">{parts}</g>
}

/** Turns a jagged ridge into a smooth one: quadratic curves through the midpoints. */
function smoothRidge(points: number[][]) {
  const all = [[0, HORIZON], ...points, [W, HORIZON]]
  let d = `M${all[0][0]} ${all[0][1]} L${all[1][0]} ${all[1][1]}`
  for (let index = 1; index < all.length - 2; index += 1) {
    const [x, y] = all[index]
    const [nx, ny] = all[index + 1]
    d += ` Q${x} ${y} ${(x + nx) / 2} ${(y + ny) / 2}`
  }
  const last = all[all.length - 2]
  return `${d} T${last[0]} ${last[1]} L${W} ${HORIZON} Z`
}

export const Arena = memo(function Arena() {
  const floorRows = Array.from({ length: 10 }, (_, index) => HORIZON + (360 - HORIZON) * ((index + 1) / 10) ** 1.9)
  const floorCols = Array.from({ length: 23 }, (_, index) => index - 11)

  return (
    <svg className="arena" viewBox={`0 0 ${W} 360`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="arena-sky" x1="0" y1="0" x2="0" y2={HORIZON} gradientUnits="userSpaceOnUse">
          {SKY.map(([y, color]) => (
            <stop key={y} offset={y / HORIZON} stopColor={color} />
          ))}
        </linearGradient>
        <linearGradient id="arena-sun" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff6a8" />
          <stop offset="0.45" stopColor="#ffbe45" />
          <stop offset="0.8" stopColor="#ff5e7a" />
          <stop offset="1" stopColor="#d6337f" />
        </linearGradient>
        <radialGradient id="arena-glow">
          <stop offset="0" stopColor="#ffb35c" stopOpacity="0.75" />
          <stop offset="0.45" stopColor="#ff4f8b" stopOpacity="0.28" />
          <stop offset="1" stopColor="#ff4f8b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="arena-ridge-far" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#6b2a7d" />
          <stop offset="1" stopColor="#3b1257" />
        </linearGradient>
        <linearGradient id="arena-ridge-near" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a1158" />
          <stop offset="1" stopColor="#1a0632" />
        </linearGradient>
        <linearGradient id="arena-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5a1a6e" />
          <stop offset="0.35" stopColor="#2a0b4a" />
          <stop offset="1" stopColor="#0c0320" />
        </linearGradient>
        <linearGradient id="arena-reflection" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffb35c" stopOpacity="0.55" />
          <stop offset="1" stopColor="#ff4f8b" stopOpacity="0" />
        </linearGradient>
        {/* Classic synthwave sun: horizontal cuts that widen towards the bottom. */}
        <mask id="arena-sun-cuts">
          <rect x="230" y="120" width="180" height="140" fill="#fff" />
          {Array.from({ length: 8 }, (_, index) => (
            <rect key={index} x="230" y={196 + index * 7} width="180" height={1 + index * 0.7} fill="#000" />
          ))}
        </mask>
        <filter id="arena-soft" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        <filter id="arena-neon" x="-20%" y="-20%" width="140%" height="140%">
          <feGaussianBlur stdDeviation="1.4" result="blur" />
          <feMerge>
            <feMergeNode in="blur" />
            <feMergeNode in="SourceGraphic" />
          </feMerge>
        </filter>
      </defs>

      <rect x="0" y="0" width={W} height={HORIZON} fill="url(#arena-sky)" />

      {STARS.map((star) => (
        <circle
          key={`${star.x}-${star.y}`}
          cx={star.x}
          cy={star.y}
          r={star.big ? 1.3 : 0.7}
          fill="#fff"
          className="arena-star"
          style={{ animationDelay: `${star.delay}s` }}
        />
      ))}

      <circle cx="320" cy="200" r="150" fill="url(#arena-glow)" />
      <circle cx="320" cy="200" r="66" fill="url(#arena-sun)" mask="url(#arena-sun-cuts)" />

      <g className="arena-clouds" filter="url(#arena-soft)" opacity="0.55">
        <ellipse cx="90" cy="76" rx="70" ry="9" fill="#7a2f8f" />
        <ellipse cx="450" cy="58" rx="60" ry="7" fill="#5a2482" />
        <ellipse cx="545" cy="104" rx="70" ry="8" fill="#a3367f" />
        <ellipse cx="200" cy="110" rx="50" ry="6" fill="#a3367f" />
      </g>

      <path
        fill="url(#arena-ridge-far)"
        stroke="#ff8fb0"
        strokeOpacity="0.35"
        strokeWidth="0.8"
        d={smoothRidge([
          [30, 196], [70, 176], [96, 188], [140, 160], [180, 184], [214, 172], [250, 200], [290, 188],
          [350, 204], [392, 178], [430, 190], [470, 158], [512, 182], [552, 168], [600, 190], [640, 176],
        ])}
      />
      <path
        fill="url(#arena-ridge-near)"
        d={smoothRidge([
          [0, 214], [52, 198], [100, 212], [150, 194], [204, 216], [250, 206], [300, 222], [356, 214],
          [404, 224], [452, 204], [500, 214], [548, 196], [600, 212], [640, 202],
        ])}
      />

      <Pagoda cx={150} base={HORIZON + 4} s={0.75} />
      <Pagoda cx={490} base={HORIZON + 4} s={0.75} />
      <Pagoda cx={58} base={HORIZON + 22} s={1.35} />
      <Pagoda cx={582} base={HORIZON + 22} s={1.35} />

      {/* Floor: glossy perspective grid that reflects the sun. */}
      <rect x="0" y={HORIZON} width={W} height={360 - HORIZON} fill="url(#arena-floor)" />
      <ellipse cx="320" cy={HORIZON + 30} rx="120" ry="34" fill="url(#arena-reflection)" filter="url(#arena-soft)" />
      <g stroke="#ff5fd2" strokeWidth="1" opacity="0.55" filter="url(#arena-neon)">
        {floorRows.map((y) => (
          <line key={y} x1="0" y1={y} x2={W} y2={y} />
        ))}
        {floorCols.map((k) => (
          <line key={k} x1={320 + k * 14} y1={HORIZON} x2={320 + k * 96} y2="360" />
        ))}
      </g>
      <rect x="0" y={HORIZON - 1} width={W} height="3" fill="#ffb35c" opacity="0.8" filter="url(#arena-neon)" />
    </svg>
  )
})
