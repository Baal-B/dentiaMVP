import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { APPT_STATUS } from '../../lib/labels'
import Pager from '../../components/Pager'
import { usePager } from '../../lib/usePager'
import { displayStatus, isPast } from '../../lib/apptStatus'
import { CalendarDays, List } from 'lucide-react'
import WeekCalendar from '../../components/WeekCalendar'

const day = (iso) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const hm = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

export default function SecretaryAgenda() {
  const [appts, setAppts] = useState([])
  const [patients, setPatients] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const pager = usePager(appts, 15)
  const [view, setView] = useState('week')
  const [refreshKey, setRefreshKey] = useState(0)

  async function load() {
    const from = new Date(); from.setHours(0, 0, 0, 0)
    const to = new Date(from.getTime() + 30 * 86400000)
    const [a, p] = await Promise.all([
      supabase.from('appointments')
        .select('id, patient_id, starts_at, ends_at, status, reason')   // not "notes"
        .gte('starts_at', from.toISOString()).lt('starts_at', to.toISOString()).order('starts_at'),
      supabase.from('patients_basic').select('id, first_name, last_name, phone').limit(1000),
    ])
    const err = a.error || p.error
    if (err) setError(err.message)
    else { setAppts(a.data); setPatients(Object.fromEntries(p.data.map((x) => [x.id, x]))) }
    setLoading(false)
    setRefreshKey((k) => k + 1)
  }

  async function loadWeek(from, to) {
    const { data } = await supabase.from('appointments')
      .select('id, patient_id, starts_at, ends_at, status, reason')
      .gte('starts_at', from.toISOString()).lt('starts_at', to.toISOString()).order('starts_at')
    return data ?? []
  }
  const nameOf = (a) => { const p = patients[a.patient_id]; return p ? `${p.last_name} ${p.first_name}` : '—' }
  useEffect(() => { load() }, [])

  async function setStatus(a, status, question) {
    if (!window.confirm(question)) return
    const { error } = await supabase.from('appointments').update({ status }).eq('id', a.id)
    if (error) return setError(error.message)
    load()
  }

  // group the visible page by day
  const groups = []
  for (const a of pager.slice) {
    const d = day(a.starts_at)
    if (!groups.length || groups[groups.length - 1].d !== d) groups.push({ d, items: [] })
    groups[groups.length - 1].items.push(a)
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="clinic-page-title">Agenda</h1>
          <p className="clinic-page-sub">{view === 'week' ? 'Vue de la semaine.' : 'Les 30 prochains jours.'}</p>
        </div>
        <div className="seg" role="tablist" aria-label="Affichage">
          <button type="button" role="tab" aria-selected={view === 'week'} className={view === 'week' ? 'on' : ''} onClick={() => setView('week')}><CalendarDays size={16} /> Semaine</button>
          <button type="button" role="tab" aria-selected={view === 'list'} className={view === 'list' ? 'on' : ''} onClick={() => setView('list')}><List size={16} /> Liste</button>
        </div>
      </div>
      {error && <p className="clinic-error">{error}</p>}
      {view === 'week' ? (
        <section className="clinic-card">
          <div className="clinic-card-body">
            <WeekCalendar
              load={loadWeek}
              refreshKey={refreshKey}
              nameOf={nameOf}
              statusOf={(a) => displayStatus(a, APPT_STATUS)}
              renderActions={(a) => a.status === 'scheduled' && (
                <>
                  {patients[a.patient_id]?.phone && <a className="clinic-btn clinic-btn-ghost" href={`tel:${patients[a.patient_id].phone}`}>Appeler</a>}
                  <button className="clinic-btn clinic-btn-ghost" onClick={() => setStatus(a, 'cancelled', 'Annuler ce rendez-vous ?')}>Annuler</button>
                  <button className="clinic-btn clinic-btn-ghost" onClick={() => setStatus(a, 'no_show', 'Marquer le patient comme absent ?')}>Absent</button>
                </>
              )}
            />
          </div>
        </section>
      ) : loading ? (
        <div className="clinic-loading">Chargement…</div>
      ) : appts.length === 0 ? (
        <div className="clinic-empty">Aucun rendez-vous à venir.</div>
      ) : (
        <>
          {groups.map((g) => (
            <section className="clinic-card" style={{ marginBottom: 16 }} key={g.d}>
              <div className="clinic-card-header">
                <h2 className="clinic-card-title" style={{ textTransform: 'capitalize' }}>{g.d}</h2>
              </div>
              <table className="clinic-table">
                <tbody>
                  {g.items.map((a) => {
                    const p = patients[a.patient_id]
                    const s = displayStatus(a, APPT_STATUS)
                    return (
                      <tr key={a.id}>
                        <td>{hm(a.starts_at)} – {hm(a.ends_at)}</td>
                        <td className="clinic-patient-name">{p ? `${p.last_name} ${p.first_name}` : '—'}</td>
                        <td className="rx-muted">{p?.phone || ''}</td>
                        <td className="rx-muted">{a.reason || '—'}</td>
                        <td><span className={`clinic-pill ${s.cls}`}>{s.text}</span></td>
                        <td>
                          {a.status === 'scheduled' && (
                            <>
                              <button className="clinic-btn clinic-btn-ghost"
                                onClick={() => setStatus(a, 'cancelled', 'Annuler ce rendez-vous ?')}>Annuler</button>
                              <button className="clinic-btn clinic-btn-ghost"
                                onClick={() => setStatus(a, 'no_show', 'Marquer le patient comme absent ?')}>Absent</button>
                            </>
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </section>
          ))}
          <Pager pager={pager} />
        </>
      )}
    </>
  )
}