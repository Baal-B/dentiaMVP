import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Phone, Inbox, CalendarDays, UserCheck, Clock, ArrowRight, PhoneCall, CheckCircle2 } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../auth/AuthProvider'
import { APPT_STATUS } from '../../lib/labels'
import { displayStatus } from '../../lib/apptStatus'
import Avatar from '../../components/Avatar'
import WeekCalendar from '../../components/WeekCalendar'

const SLOT = { morning: 'le matin', afternoon: "l'après-midi", any: 'peu importe' }
const hm = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const day = (iso) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'short', day: 'numeric', month: 'short' })

export default function SecretaryHome() {
  const { profile } = useAuth()
  const [today, setToday] = useState([])
  const [requests, setRequests] = useState([])
  const [patients, setPatients] = useState({})
  const [error, setError] = useState('')
  const [refreshKey, setRefreshKey] = useState(0)

  async function load() {
    const start = new Date(); start.setHours(0, 0, 0, 0)
    const end = new Date(start); end.setDate(end.getDate() + 1)
    const [a, r, p] = await Promise.all([
      supabase.from('appointments').select('id, patient_id, starts_at, ends_at, status, reason')
        .gte('starts_at', start.toISOString()).lt('starts_at', end.toISOString()).neq('status', 'cancelled').order('starts_at'),
      supabase.from('booking_requests').select('id, first_name, last_name, phone, preferred_date, preferred_slot, note, created_at')
        .eq('status', 'pending').order('created_at'),
      supabase.from('patients_basic').select('id, first_name, last_name, phone').limit(1000),
    ])
    const err = a.error || r.error || p.error
    if (err) return setError(err.message)
    setToday(a.data); setRequests(r.data)
    setPatients(Object.fromEntries(p.data.map((x) => [x.id, x])))
    setRefreshKey((k) => k + 1)
  }
  useEffect(() => { load() }, [])

  async function loadWeek(from, to) {
    const { data } = await supabase.from('appointments')
      .select('id, patient_id, starts_at, ends_at, status, reason')
      .gte('starts_at', from.toISOString()).lt('starts_at', to.toISOString()).order('starts_at')
    return data ?? []
  }

  async function setStatus(a, status, question) {
    if (!window.confirm(question)) return
    const { error } = await supabase.from('appointments').update({ status }).eq('id', a.id)
    if (error) return setError(error.message)
    load()
  }

  const now = new Date()
  const upcoming = today.filter((a) => a.status === 'scheduled' && new Date(a.ends_at) > now)
  const done = today.filter((a) => a.status === 'completed').length
  const name = (a) => { const p = patients[a.patient_id]; return p ? `${p.last_name} ${p.first_name}` : '—' }
  const hour = now.getHours()
  const hello = hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir'
  const first = profile?.full_name?.split(' ')[0]

  return (
    <>
      <section className="sec-hero">
        <div>
          <span className="pub-eyebrow light">Accueil du cabinet</span>
          <h1>{hello}{first ? ', ' : ''}{first && <em>{first}</em>}</h1>
          <p>
            {upcoming.length} patient{upcoming.length > 1 ? 's' : ''} encore attendu{upcoming.length > 1 ? 's' : ''} aujourd'hui
            {requests.length > 0 && ` · ${requests.length} demande${requests.length > 1 ? 's' : ''} à rappeler`}.
          </p>
        </div>
        <div className="sec-kpis">
          <div><UserCheck size={18} /><strong>{done}</strong><span>reçus</span></div>
          <div><Clock size={18} /><strong>{upcoming.length}</strong><span>à venir</span></div>
          <div className={requests.length ? 'hot' : ''}><PhoneCall size={18} /><strong>{requests.length}</strong><span>à rappeler</span></div>
        </div>
      </section>

      {error && <p className="clinic-error">{error}</p>}

      <div className="dash-grid">
        <section className="clinic-card">
          <div className="clinic-card-header">
            <h2 className="clinic-card-title"><UserCheck size={18} /> Arrivées du jour</h2>
            <Link to="/secretary/agenda" className="clinic-btn clinic-btn-ghost">Agenda</Link>
          </div>
          {today.length === 0 ? (
            <div className="clinic-empty"><span className="clinic-empty-icon"><CalendarDays size={26} /></span><h3>Aucun rendez-vous aujourd'hui</h3></div>
          ) : (
            <ul className="arrivals">
              {today.map((a) => {
                const p = patients[a.patient_id]
                const s = displayStatus(a, APPT_STATUS)
                const next = upcoming[0]?.id === a.id
                return (
                  <li key={a.id} className={next ? 'next' : ''}>
                    <time>{hm(a.starts_at)}</time>
                    <Avatar first={p?.first_name} last={p?.last_name} size={40} />
                    <div className="arr-who">
                      <strong>{name(a)}</strong>
                      <span>{a.reason || 'Consultation'}</span>
                    </div>
                    <div className="arr-actions">
                      {next ? <span className="clinic-pill info">Prochain</span> : <span className={`clinic-pill ${s.cls}`}>{s.text}</span>}
                      {p?.phone && <a className="clinic-icon-btn" href={`tel:${p.phone}`} title={`Appeler ${p.phone}`}><Phone size={16} /></a>}
                      {a.status === 'scheduled' && (
                        <button type="button" className="clinic-btn clinic-btn-ghost arr-btn"
                          onClick={() => setStatus(a, 'no_show', 'Marquer le patient comme absent ?')}>Absent</button>
                      )}
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </section>

        <section className="clinic-card">
          <div className="clinic-card-header">
            <h2 className="clinic-card-title"><PhoneCall size={18} /> Appels à passer</h2>
            <Link to="/secretary/demandes" className="clinic-btn clinic-btn-ghost">Toutes les demandes</Link>
          </div>
          {requests.length === 0 ? (
            <div className="clinic-empty"><span className="clinic-empty-icon"><CheckCircle2 size={26} /></span><h3>Tout est à jour</h3><p>Aucune demande en attente.</p></div>
          ) : (
            <div className="dash-todo">
              {requests.slice(0, 5).map((r) => (
                <div key={r.id} className="call-row">
                  <Avatar first={r.first_name} last={r.last_name} size={40} />
                  <div>
                    <strong>{r.last_name} {r.first_name}</strong>
                    <span>{r.note || 'Demande de rendez-vous'} · souhaite le {day(r.preferred_date)}, {SLOT[r.preferred_slot]}</span>
                  </div>
                  <a className="clinic-btn clinic-btn-primary" href={`tel:${r.phone}`}><Phone size={15} /> {r.phone}</a>
                </div>
              ))}
              <Link to="/secretary/demandes" className="dash-assist">
                <span className="ai-orb"><Inbox size={20} /></span>
                <div><strong>Confirmer un rendez-vous</strong><span>Après l'appel, confirmez la demande pour l'ajouter à l'agenda.</span></div>
                <ArrowRight size={18} />
              </Link>
            </div>
          )}
        </section>
      </div>

      <section className="clinic-card" style={{ marginTop: 24 }}>
        <div className="clinic-card-header"><h2 className="clinic-card-title"><CalendarDays size={18} /> Semaine du cabinet</h2></div>
        <div className="clinic-card-body">
          <WeekCalendar
            load={loadWeek}
            refreshKey={refreshKey}
            nameOf={name}
            statusOf={(a) => displayStatus(a, APPT_STATUS)}
            renderActions={(a) => patients[a.patient_id]?.phone && (
              <a className="clinic-btn clinic-btn-ghost" href={`tel:${patients[a.patient_id].phone}`}><Phone size={15} /> Appeler</a>
            )}
          />
        </div>
      </section>
    </>
  )
}
