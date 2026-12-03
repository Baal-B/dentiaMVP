import { useEffect, useMemo, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'

// Week view of appointments. Data loading stays with the page: `load(from, to)` must return
// [{ id, patient_id, starts_at, ends_at, status, reason }]. `nameOf(a)` gives the patient name,
// `renderActions(a)` renders the page's own buttons for the selected appointment.
const HOUR_START = 8
const HOUR_END = 19
const ROW = 56 // px per hour

const startOfWeek = (d) => {
  const x = new Date(d)
  x.setHours(0, 0, 0, 0)
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7)) // Monday
  return x
}
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x }
const sameDay = (a, b) => a.toDateString() === b.toDateString()
const hm = (d) => d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

export default function WeekCalendar({ load, nameOf, renderActions, refreshKey = 0, statusOf }) {
  const [week, setWeek] = useState(() => startOfWeek(new Date()))
  const [items, setItems] = useState([])
  const [loading, setLoading] = useState(true)
  const [selected, setSelected] = useState(null)

  const days = useMemo(() => Array.from({ length: 6 }, (_, i) => addDays(week, i)), [week]) // Mon-Sat
  const today = new Date()

  useEffect(() => {
    let alive = true
    setLoading(true)
    Promise.resolve(load(week, addDays(week, 7)))
      .then((rows) => { if (alive) setItems(rows || []) })
      .finally(() => { if (alive) setLoading(false) })
    return () => { alive = false }
  }, [week, refreshKey])

  useEffect(() => {
    if (selected) setSelected(items.find((a) => a.id === selected.id) || null)
  }, [items])

  const label = `${days[0].toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })} – ${days[5].toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}`
  const hours = Array.from({ length: HOUR_END - HOUR_START }, (_, i) => HOUR_START + i)

  const nowTop = (() => {
    const h = today.getHours() + today.getMinutes() / 60
    return h >= HOUR_START && h <= HOUR_END ? (h - HOUR_START) * ROW : null
  })()

  return (
    <div className="wcal">
      <div className="wcal-toolbar">
        <div className="wcal-nav">
          <button type="button" className="clinic-icon-btn" onClick={() => setWeek(addDays(week, -7))} aria-label="Semaine précédente"><ChevronLeft size={18} /></button>
          <button type="button" className="clinic-btn clinic-btn-ghost wcal-today" onClick={() => setWeek(startOfWeek(new Date()))}>Aujourd'hui</button>
          <button type="button" className="clinic-icon-btn" onClick={() => setWeek(addDays(week, 7))} aria-label="Semaine suivante"><ChevronRight size={18} /></button>
        </div>
        <strong className="wcal-label">{label}</strong>
        <span className="wcal-legend">
          <i className="dot info" /> Prévu <i className="dot ok" /> Terminé <i className="dot danger" /> Absent <i className="dot muted" /> Annulé
        </span>
      </div>

      <div className={'wcal-grid' + (loading ? ' is-loading' : '')}>
        <div className="wcal-head wcal-corner" />
        {days.map((d) => (
          <div key={d.toISOString()} className={'wcal-head' + (sameDay(d, today) ? ' today' : '')}>
            <span>{d.toLocaleDateString('fr-FR', { weekday: 'short' })}</span>
            <strong>{d.getDate()}</strong>
          </div>
        ))}

        <div className="wcal-hours" style={{ height: hours.length * ROW }}>
          {hours.map((h) => <span key={h} style={{ top: (h - HOUR_START) * ROW }}>{String(h).padStart(2, '0')}:00</span>)}
        </div>

        {days.map((d) => {
          const dayItems = items.filter((a) => sameDay(new Date(a.starts_at), d))
          return (
            <div key={d.toISOString()} className={'wcal-col' + (sameDay(d, today) ? ' today' : '')} style={{ height: hours.length * ROW }}>
              {hours.map((h) => <div key={h} className="wcal-slot" style={{ top: (h - HOUR_START) * ROW, height: ROW }} />)}
              {sameDay(d, today) && nowTop !== null && <div className="wcal-now" style={{ top: nowTop }} />}
              {dayItems.map((a) => {
                const s = new Date(a.starts_at)
                const e = new Date(a.ends_at)
                const startH = Math.max(HOUR_START, s.getHours() + s.getMinutes() / 60)
                const endH = Math.min(HOUR_END, e.getHours() + e.getMinutes() / 60)
                const top = (startH - HOUR_START) * ROW
                const height = Math.max(26, (endH - startH) * ROW - 3)
                const st = statusOf ? statusOf(a) : { cls: 'info' }
                return (
                  <button
                    type="button"
                    key={a.id}
                    className={`wcal-event ${st.cls || 'muted'}` + (selected?.id === a.id ? ' selected' : '') + (height < 46 ? ' compact' : '')}
                    style={{ top, height }}
                    onClick={() => setSelected(a)}
                    title={`${hm(s)} – ${nameOf(a)}`}
                  >
                    <span className="wcal-ev-in">
                      {height < 46 ? (
                        <span className="wcal-ev-line"><b>{hm(s)}</b> {nameOf(a)}</span>
                      ) : (
                        <>
                          <strong>{nameOf(a)}</strong>
                          <span>{hm(s)} – {hm(e)}</span>
                        </>
                      )}
                    </span>
                  </button>
                )
              })}
            </div>
          )
        })}
      </div>

      {selected && (
        <div className="wcal-detail">
          <div>
            <strong>{nameOf(selected)}</strong>
            <span>
              {new Date(selected.starts_at).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}
              {' · '}{hm(new Date(selected.starts_at))} – {hm(new Date(selected.ends_at))}
            </span>
            {selected.reason && <span className="rx-muted">{selected.reason}</span>}
          </div>
          <div className="wcal-detail-actions">
            {statusOf && <span className={`clinic-pill ${statusOf(selected).cls}`}>{statusOf(selected).text}</span>}
            {renderActions && renderActions(selected)}
            <button type="button" className="clinic-icon-btn" onClick={() => setSelected(null)} aria-label="Fermer"><X size={16} /></button>
          </div>
        </div>
      )}
    </div>
  )
}
