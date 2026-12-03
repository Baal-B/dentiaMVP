// Initials avatar with a stable soft colour per person
const PALETTE = [
  ['#e8efff', '#2457e6'], ['#e6f7f4', '#1f9e8c'], ['#fff1e6', '#d9731f'],
  ['#f0edff', '#6c5ce7'], ['#ffeaf0', '#d6336c'], ['#e9f7ec', '#2f9e44'],
]

export function initialsOf(first = '', last = '') {
  return ((first?.[0] ?? '') + (last?.[0] ?? '')).toUpperCase() || '?'
}

export default function Avatar({ first, last, size = 40, className = '' }) {
  const key = `${first ?? ''}${last ?? ''}`
  let h = 0
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  const [bg, fg] = PALETTE[h % PALETTE.length]
  return (
    <span
      className={'avatar ' + className}
      style={{ width: size, height: size, background: bg, color: fg, fontSize: Math.round(size * 0.36) }}
      aria-hidden="true"
    >
      {initialsOf(first, last)}
    </span>
  )
}
