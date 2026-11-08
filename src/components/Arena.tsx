import { memo, type ReactNode } from 'react'

/* Fighting-game stage backdrop: sunset sky, retro sun, mountains, two pagodas
   and a perspective floor. Pure SVG drawn on a 640×360 pixel grid with crisp
   edges, so it scales to any screen and still reads as pixel art. */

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

function mountains(points: number[][]) {
  return [[0, HORIZON], ...points, [W, HORIZON]].map((point) => point.join(',')).join(' ')
}

export const Arena = memo(function Arena() {
  const floorRows = Array.from({ length: 9 }, (_, index) => HORIZON + (360 - HORIZON) * ((index + 1) / 9) ** 1.9)
  const floorCols = Array.from({ length: 23 }, (_, index) => index - 11)

  return (
    <svg className="arena" viewBox={`0 0 ${W} 360`} preserveAspectRatio="xMidYMax slice" shapeRendering="crispEdges" aria-hidden="true">
      <defs>
        <linearGradient id="arena-sun" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff27a" />
          <stop offset="0.55" stopColor="#ffb03b" />
          <stop offset="1" stopColor="#ff4f6d" />
        </linearGradient>
        <linearGradient id="arena-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4a1660" />
          <stop offset="1" stopColor="#14062a" />
        </linearGradient>
        <clipPath id="arena-sun-clip">
          <circle cx="320" cy="214" r="64" />
        </clipPath>
      </defs>

      {SKY.map(([y], index) => (
        <rect key={y} x="0" y={y} width={W} height={(SKY[index + 1]?.[0] ?? HORIZON) - y} fill={SKY[index][1]} />
      ))}

      {STARS.map((star) => (
        <rect
          key={`${star.x}-${star.y}`}
          x={star.x}
          y={star.y}
          width={star.big ? 2 : 1}
          height={star.big ? 2 : 1}
          fill="#fff"
          className="arena-star"
          style={{ animationDelay: `${star.delay}s` }}
        />
      ))}

      {/* Retro striped sun sinking behind the mountains. */}
      <g clipPath="url(#arena-sun-clip)">
        {Array.from({ length: 16 }, (_, index) => {
          const y = 150 + index * 6
          const gap = index < 7 ? 0 : Math.min(4, (index - 6) * 0.8)
          return <rect key={y} x="256" y={y + gap} width="128" height={6 - gap} fill="url(#arena-sun)" />
        })}
      </g>

      <g className="arena-clouds">
        <path d="M60 70h40v4h12v6H40v-6h20z M420 52h30v4h10v5h-58v-5h18z" fill="#3a1566" />
        <path d="M520 96h36v4h10v6h-64v-6h18z M190 104h26v4h8v5h-46v-5h12z" fill="#5a1c6e" />
      </g>

      <polygon
        fill="#3b1257"
        points={mountains([
          [30, 196], [70, 176], [96, 188], [140, 160], [180, 184], [214, 172], [250, 200], [290, 188],
          [350, 204], [392, 178], [430, 190], [470, 158], [512, 182], [552, 168], [600, 190], [640, 176],
        ])}
      />
      <polygon
        fill="#26093d"
        points={mountains([
          [0, 214], [52, 198], [100, 212], [150, 194], [204, 216], [250, 206], [300, 222], [356, 214],
          [404, 224], [452, 204], [500, 214], [548, 196], [600, 212], [640, 202],
        ])}
      />

      <Pagoda cx={150} base={HORIZON + 4} s={0.75} />
      <Pagoda cx={490} base={HORIZON + 4} s={0.75} />
      <Pagoda cx={58} base={HORIZON + 22} s={1.35} />
      <Pagoda cx={582} base={HORIZON + 22} s={1.35} />

      {/* Floor: perspective tiles that fan out from the vanishing point. */}
      <rect x="0" y={HORIZON} width={W} height={360 - HORIZON} fill="url(#arena-floor)" />
      <g fill="#ffb347" opacity="0.32">
        {[0, 1, 2, 3, 4].map((index) => (
          <rect key={index} x={286 - index * 6} y={HORIZON + 2 + index * 7} width={68 + index * 12} height={2 + index} />
        ))}
      </g>
      <g stroke="#7a2f8f" strokeWidth="1.5" opacity="0.75">
        {floorRows.map((y) => (
          <line key={y} x1="0" y1={y} x2={W} y2={y} />
        ))}
        {floorCols.map((k) => (
          <line key={k} x1={320 + k * 14} y1={HORIZON} x2={320 + k * 96} y2="360" />
        ))}
      </g>
      <rect x="0" y={HORIZON} width={W} height="2" fill="#ff8a5c" opacity="0.6" />
    </svg>
  )
})
