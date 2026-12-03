import { useId } from 'react'

// DentIA logo (vector version of the brand artwork): tooth with a teal orbit and sparkle,
// "Dent" in navy, "IA" in teal with a smile underneath.
// variant: 'full' | 'mark' ; tone: 'dark' (light backgrounds) | 'light' (dark backgrounds)
export default function Logo({ height = 40, variant = 'full', tone = 'dark', className = '' }) {
  const uid = useId().replace(/:/g, '')
  const ink = tone === 'light' ? '#ffffff' : '#0a1f3c'
  const t = `t${uid}`, w = `w${uid}`
  const defs = (
    <defs>
      <linearGradient id={t} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#6aa6ff" /><stop offset="1" stopColor="#1e56d6" /></linearGradient>
      <linearGradient id={w} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#dbe7ff" /></linearGradient>
    </defs>
  )
  const mark = (
    <g>
      <ellipse cx="31" cy="34" rx="27" ry="9" transform="rotate(-22 31 34)" fill="none" stroke={`url(#${t})`} strokeWidth="3.2" opacity="0.5" />
      <path
        d="M16.5 18c0-6 6-9.5 11.2-6.3 1.9 1.2 3.1 1.6 5 1.6s3.1-.4 5-1.6c5.2-3.2 11.2.3 11.2 6.3 0 7.6-2 13.6-3.9 19.6-1.5 4.8-2.6 11.6-6.4 11.6-3.2 0-3.6-5-4.4-8.8-.4-1.8-.9-2.6-1.5-2.6s-1.1.8-1.5 2.6c-.8 3.8-1.2 8.8-4.4 8.8-3.8 0-4.9-6.8-6.4-11.6-1.9-6-3.9-12-3.9-19.6z"
        fill={`url(#${w})`} stroke="#1e56d6" strokeWidth="1.6" strokeLinejoin="round"
      />
      <path d="M21.5 16.5c1.2-2.4 3.6-3 5.4-2" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" fill="none" />
      <path d="M6.2 44.6C12 50 34 46 51 33.5" fill="none" stroke={`url(#${t})`} strokeWidth="3.6" strokeLinecap="round" transform="rotate(-6 31 34)" />
      <path d="M53 4l1.9 4.9 4.9 1.9-4.9 1.9-1.9 4.9-1.9-4.9-4.9-1.9 4.9-1.9z" fill="#3d7bff" />
    </g>
  )
  if (variant === 'mark') {
    return <svg className={'logo ' + className} height={height} viewBox="0 0 62 62" role="img" aria-label="DentIA">{defs}{mark}</svg>
  }
  return (
    <svg className={'logo ' + className} height={height} viewBox="0 0 182 62" role="img" aria-label="DentIA">
      {defs}
      {mark}
      <text x="68" y="38" fontFamily="'Plus Jakarta Sans','Inter',sans-serif" fontSize="31" fontWeight="800" letterSpacing="-1" fill={ink}>
        Dent<tspan fill={`url(#${t})`}>IA</tspan>
      </text>
      <path d="M140 43q12 8 25-2" fill="none" stroke={`url(#${t})`} strokeWidth="3" strokeLinecap="round" />
      <text x="69" y="56" fontFamily="'Plus Jakarta Sans','Inter',sans-serif" fontSize="8.4" fontWeight="700" letterSpacing="3" fill={ink}>
        AI DENTAL CARE
      </text>
    </svg>
  )
}
