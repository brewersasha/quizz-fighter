/** No-break space: a number never wraps between its digit groups. */
const GROUP = ' '

/** 12500 → "12 500", -1500 → "−1 500", 3.5 → "3,5" (Ukrainian style: space for thousands, comma for decimals). */
export function formatNumber(value: number) {
  if (!Number.isFinite(value)) return String(value)
  const [whole, fraction] = String(Math.abs(Math.round(value * 100) / 100)).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, GROUP)
  return `${value < 0 ? '−' : ''}${grouped}${fraction ? `,${fraction}` : ''}`
}

/** Score changes: "+1 000", "−500", "0". */
export function formatSigned(value: number) {
  return value > 0 ? `+${formatNumber(value)}` : formatNumber(value)
}
