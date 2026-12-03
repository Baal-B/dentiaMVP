import { labelFr } from '../lib/findings'

// FDI dental chart. `findings`: [{ tooth_fdi, label, source }]; teeth with a finding are coloured.
const UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28]
const LOWER = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38]
const KIND = {
  Caries: 'caries',
  'Deep Caries': 'deep',
  'Periapical Lesion': 'lesion',
  Impacted: 'impacted',
}
const isMolar = (t) => t % 10 >= 6
const isPremolar = (t) => t % 10 === 4 || t % 10 === 5

function Tooth({ n, items, upper }) {
  const kind = items.length ? KIND[items[0].label] ?? 'caries' : ''
  const w = isMolar(n) ? 34 : isPremolar(n) ? 28 : 24
  const title = items.length
    ? `Dent ${n} : ${[...new Set(items.map((f) => labelFr(f.label)))].join(', ')}`
    : `Dent ${n}`
  return (
    <div className={`tooth ${kind} ${upper ? 'up' : 'down'}`} title={title} style={{ width: w }}>
      <svg viewBox="0 0 30 44" width={w} height={42} aria-hidden="true">
        {upper ? (
          <path d="M5 30 C4 18 6 6 9 2 C11 6 12 12 15 12 C18 12 19 6 21 2 C24 6 26 18 25 30 C25 38 21 42 15 42 C9 42 5 38 5 30 Z" />
        ) : (
          <path d="M5 14 C4 26 6 38 9 42 C11 38 12 32 15 32 C18 32 19 38 21 42 C24 38 26 26 25 14 C25 6 21 2 15 2 C9 2 5 6 5 14 Z" />
        )}
      </svg>
      <span>{n}</span>
      {items.length > 1 && <b>{items.length}</b>}
    </div>
  )
}

export default function Odontogram({ findings = [] }) {
  const byTooth = {}
  for (const f of findings) {
    if (!f.tooth_fdi) continue
    ;(byTooth[f.tooth_fdi] ||= []).push(f)
  }
  const unplaced = findings.filter((f) => !f.tooth_fdi).length
  return (
    <div className="odonto">
      <div className="odonto-arch">
        <span className="odonto-side">D</span>
        <div className="odonto-row">{UPPER.map((t) => <Tooth key={t} n={t} upper items={byTooth[t] ?? []} />)}</div>
        <span className="odonto-side">G</span>
      </div>
      <div className="odonto-mid" />
      <div className="odonto-arch">
        <span className="odonto-side">D</span>
        <div className="odonto-row">{LOWER.map((t) => <Tooth key={t} n={t} items={byTooth[t] ?? []} />)}</div>
        <span className="odonto-side">G</span>
      </div>
      <div className="odonto-legend">
        <span><i className="caries" /> Carie</span>
        <span><i className="deep" /> Carie profonde</span>
        <span><i className="lesion" /> Lésion péri-apicale</span>
        <span><i className="impacted" /> Dent incluse</span>
        {unplaced > 0 && <span className="rx-muted">· {unplaced} résultat{unplaced > 1 ? 's' : ''} sans dent identifiée</span>}
      </div>
    </div>
  )
}
