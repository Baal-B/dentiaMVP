import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../auth/AuthProvider'
import { fullName } from '../../lib/format'
import { APPT_STATUS } from '../../lib/labels'
import { displayStatus } from '../../lib/apptStatus'
import EventsBell from '../events/EventsBell'
import WeekCalendar from '../../components/WeekCalendar'
import Avatar from '../../components/Avatar'
import {
  Users, CalendarDays, Scan, ClipboardCheck, Bell, ArrowRight, Clock, MessageSquare, Plus,
  AlertTriangle, FileText, BarChart3, FolderOpen, Sparkles, Coffee, PenLine,
} from 'lucide-react'

function todayRange() {
  const start = new Date()
  start.setHours(0, 0, 0, 0)
  const end = new Date(start)
  end.setDate(end.getDate() + 1)
  return [start.toISOString(), end.toISOString()]
}

const head = { count: 'exact', head: true }
const hm = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

export default function Dashboard() {
  const { profile } = useAuth()
  const [stats, setStats] = useState(null)
  const [todayList, setTodayList] = useState([])
  const [toValidate, setToValidate] = useState([])
  const [names, setNames] = useState({})
  const [error, setError] = useState('')
  const [spot, setSpot] = useState(undefined)   // next patient (undefined = loading, null = none)
  const [weeks, setWeeks] = useState([])
  const [recentReports, setRecentReports] = useState([])

  useEffect(() => {
    async function load() {
      const [start, end] = todayRange()
      const results = await Promise.all([
        supabase.from('patients').select('*', head),
        supabase.from('appointments').select('*', head)
          .eq('status', 'scheduled').gte('starts_at', start).lt('starts_at', end),
        supabase.from('radiographs').select('*', head),
        supabase.from('analyses').select('*', head)
          .eq('status', 'completed').eq('validation_status', 'pending'),
        supabase.from('appointments')
          .select('id, starts_at, ends_at, status, reason, patient_id')
          .gte('starts_at', start).lt('starts_at', end).neq('status', 'cancelled')
          .order('starts_at'),
        supabase.from('reports').select('*', head).eq('status', 'draft'),
        supabase.from('notifications').select('*', head).is('read_at', null).neq('kind', 'event'),
        supabase.from('analyses')
          .select('id, radiograph_id, created_at')
          .eq('status', 'completed').eq('validation_status', 'pending')
          .order('created_at', { ascending: false }).limit(4),
      ])

      const failed = results.slice(0, 5).find((r) => r.error)
      if (failed) return setError(failed.error.message)

      const [patients, today, radiographs, pendingAnalyses, list, requests, unread, analyses] = results
      setStats({
        patients: patients.count,
        today: today.count,
        radiographs: radiographs.count,
        toValidate: pendingAnalyses.count,
        drafts: requests.count ?? 0,
        unread: unread.count ?? 0,
      })
      setTodayList(list.data ?? [])

      // radiograph -> patient for the "to validate" list
      let rgs = []
      if (analyses.data?.length) {
        const { data } = await supabase.from('radiographs')
          .select('id, patient_id').in('id', analyses.data.map((a) => a.radiograph_id))
        rgs = data ?? []
      }
      const rgPatient = Object.fromEntries(rgs.map((r) => [r.id, r.patient_id]))
      setToValidate((analyses.data ?? []).map((a) => ({ ...a, patient_id: rgPatient[a.radiograph_id] })))

      const ids = [...new Set([...(list.data ?? []).map((a) => a.patient_id), ...rgs.map((r) => r.patient_id)])]
      if (ids.length) {
        const { data } = await supabase.from('patients').select('id, first_name, last_name').in('id', ids)
        setNames((n) => ({ ...n, ...Object.fromEntries((data ?? []).map((p) => [p.id, p])) }))
      }
    }
    load()

    async function loadExtras() {
      const nowIso = new Date().toISOString()
      const since = new Date(); since.setHours(0, 0, 0, 0); since.setDate(since.getDate() - 7 * 8 + 1 - ((since.getDay() + 6) % 7))
      const [nx, hist, reps] = await Promise.all([
        supabase.from('appointments').select('id, patient_id, starts_at, ends_at, reason')
          .eq('status', 'scheduled').gte('ends_at', nowIso).order('starts_at').limit(1),
        supabase.from('appointments').select('starts_at, status')
          .gte('starts_at', since.toISOString()).lt('starts_at', nowIso),
        supabase.from('reports').select('id, title, status, signed_at, created_at')
          .order('created_at', { ascending: false }).limit(4),
      ])
      const a = nx.data?.[0]
      if (a) {
        const { data: p } = await supabase.from('patients')
          .select('id, first_name, last_name, birth_date, medical_history').eq('id', a.patient_id).maybeSingle()
        setSpot({ ...a, patient: p })
      } else setSpot(null)

      const buckets = Array.from({ length: 8 }, (_, i) => {
        const start = new Date(since); start.setDate(start.getDate() + i * 7)
        return { start, done: 0, missed: 0 }
      })
      for (const x of hist.data ?? []) {
        const idx = Math.floor((new Date(x.starts_at) - since) / (7 * 86400000))
        if (idx < 0 || idx > 7) continue
        if (x.status === 'completed') buckets[idx].done++
        else if (x.status === 'no_show' || x.status === 'cancelled') buckets[idx].missed++
      }
      setWeeks(buckets)
      setRecentReports(reps.data ?? [])
    }
    loadExtras()
  }, [])

  async function loadWeek(from, to) {
    const { data } = await supabase.from('appointments')
      .select('id, patient_id, starts_at, ends_at, status, reason')
      .gte('starts_at', from.toISOString()).lt('starts_at', to.toISOString()).order('starts_at')
    const missing = [...new Set((data ?? []).map((a) => a.patient_id))].filter((id) => !names[id])
    if (missing.length) {
      const { data: p } = await supabase.from('patients').select('id, first_name, last_name').in('id', missing)
      setNames((n) => ({ ...n, ...Object.fromEntries((p ?? []).map((x) => [x.id, x])) }))
    }
    return data ?? []
  }

  const firstName = profile?.full_name?.split(' ')[0]
  const hour = new Date().getHours()
  const hello = hour < 12 ? 'Bonjour' : hour < 18 ? 'Bon après-midi' : 'Bonsoir'
  const nextAppt = todayList.find((a) => a.status === 'scheduled' && new Date(a.ends_at) > new Date())
  const todo = (stats?.toValidate ?? 0) + (stats?.drafts ?? 0)

  return (
    <>
      <div className="dash-top">
      <section className="dash-hero">
        <div className="dash-hero-text">
          <span className="pub-eyebrow light">Aperçu du cabinet</span>
          <h1>{hello}{firstName ? ', ' : ''}{firstName && <em>{firstName}</em>}</h1>
          <p>
            {stats == null ? 'Chargement de votre journée…'
              : stats.today === 0 ? "Aucun rendez-vous prévu aujourd'hui."
              : `${stats.today} rendez-vous aujourd'hui${nextAppt ? ` · prochain à ${hm(nextAppt.starts_at)}` : ''}.`}
            {stats && todo > 0 && ` ${todo} élément${todo > 1 ? 's' : ''} à traiter.`}
          </p>
          <div className="dash-hero-actions">
            <Link to="/analysis" className="clinic-btn pub-btn-light"><Scan size={17} /> Nouvelle analyse</Link>
            <Link to="/appointments" className="clinic-btn dash-btn-glass"><Plus size={17} /> Rendez-vous</Link>
            <EventsBell />
          </div>
        </div>
        <div className="dash-hero-photo">
          <Link to="/analysis" className="pub-glass dash-hero-chip">
            <strong>{stats?.toValidate ?? '…'}</strong>
            <span>analyse{stats?.toValidate === 1 ? '' : 's'}<br />à valider</span>
          </Link>
        </div>
      </section>

      <section className="spot">
        <span className="spot-label">Prochain patient</span>
        {spot === undefined ? (
          <div className="spot-empty">Chargement…</div>
        ) : spot === null ? (
          <div className="spot-empty"><span className="clinic-empty-icon light"><Coffee size={24} /></span><span>Aucun rendez-vous à venir.</span></div>
        ) : (
          <>
            <div className="spot-who">
              <Avatar first={spot.patient?.first_name} last={spot.patient?.last_name} size={58} />
              <div>
                <strong>{fullName(spot.patient)}</strong>
                <span>{spot.reason || 'Consultation'}</span>
              </div>
            </div>
            <div className="spot-time">
              <b>{hm(spot.starts_at)}</b>
              <span>{(() => {
                const mins = Math.round((new Date(spot.starts_at) - new Date()) / 60000)
                if (mins <= 0) return 'en cours'
                if (mins < 60) return `dans ${mins} min`
                const sameDay = new Date(spot.starts_at).toDateString() === new Date().toDateString()
                return sameDay ? `dans ${Math.floor(mins / 60)} h ${String(mins % 60).padStart(2, '0')}`
                  : (() => { const t = new Date(spot.starts_at).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }); return t[0].toUpperCase() + t.slice(1) })()
              })()}</span>
            </div>
            {spot.patient?.medical_history?.trim() && (
              <div className="spot-alert"><AlertTriangle size={15} /> {spot.patient.medical_history}</div>
            )}
            <div className="spot-actions">
              <Link to={`/patients/${spot.patient_id}`} className="clinic-btn pub-btn-light"><FolderOpen size={16} /> Dossier</Link>
              <Link to={`/analysis?patient=${spot.patient_id}`} className="clinic-btn dash-btn-glass"><Scan size={16} /> Analyse</Link>
            </div>
          </>
        )}
      </section>
      </div>

      {error && <p className="clinic-error">{error}</p>}

      <div className="clinic-stats">
        <Link to="/patients" className="clinic-card clinic-stat">
          <div className="clinic-stat-icon"><Users size={20} /></div>
          <div className="clinic-stat-label">Patients</div>
          <div className="clinic-stat-value">{stats?.patients ?? '…'}</div>
        </Link>
        <Link to="/appointments" className="clinic-card clinic-stat">
          <div className="clinic-stat-icon mint"><CalendarDays size={20} /></div>
          <div className="clinic-stat-label">Rendez-vous aujourd'hui</div>
          <div className="clinic-stat-value">{stats?.today ?? '…'}</div>
        </Link>
        <Link to="/analysis" className="clinic-card clinic-stat">
          <div className="clinic-stat-icon violet"><Scan size={20} /></div>
          <div className="clinic-stat-label">Radiographies</div>
          <div className="clinic-stat-value">{stats?.radiographs ?? '…'}</div>
        </Link>
        <Link to="/analysis" className="clinic-card clinic-stat">
          <div className="clinic-stat-icon warm"><ClipboardCheck size={20} /></div>
          <div className="clinic-stat-label">Analyses à valider</div>
          <div className="clinic-stat-value">{stats?.toValidate ?? '…'}</div>
        </Link>
      </div>

      <div className="dash-grid">
        {/* Today */}
        <section className="clinic-card">
          <div className="clinic-card-header">
            <h2 className="clinic-card-title"><Clock size={18} /> Aujourd'hui</h2>
            <Link to="/appointments" className="clinic-btn clinic-btn-ghost">Agenda</Link>
          </div>
          {todayList.length === 0 ? (
            <div className="clinic-empty">
              <span className="clinic-empty-icon"><Coffee size={26} /></span>
              <h3>Journée libre</h3>
              <p>Aucun rendez-vous aujourd'hui.</p>
            </div>
          ) : (
            <ol className="dash-timeline">
              {todayList.map((a) => {
                const s = displayStatus(a, APPT_STATUS)
                const isNext = nextAppt?.id === a.id
                return (
                  <li key={a.id} className={isNext ? 'next' : ''}>
                    <time>{hm(a.starts_at)}</time>
                    <div className="dash-tl-card">
                      <Link to={`/patients/${a.patient_id}`} className="clinic-link-name"><strong>{fullName(names[a.patient_id])}</strong></Link>
                      <span>{a.reason || 'Consultation'} · jusqu'à {hm(a.ends_at)}</span>
                    </div>
                    {isNext ? <span className="clinic-pill info">Prochain</span> : <span className={`clinic-pill ${s.cls}`}>{s.text}</span>}
                  </li>
                )
              })}
            </ol>
          )}
        </section>

        {/* To do */}
        <section className="clinic-card">
          <div className="clinic-card-header">
            <h2 className="clinic-card-title"><ClipboardCheck size={18} /> À traiter</h2>
          </div>
          <div className="dash-todo">
            <Link to="/reports" className={'dash-todo-row' + (stats?.drafts ? ' hot' : '')}>
              <span className="clinic-stat-icon mint"><PenLine size={18} /></span>
              <div><strong>Rapports à signer</strong><span>Brouillons en attente de votre signature</span></div>
              <b>{stats?.drafts ?? '…'}</b>
              <ArrowRight size={16} />
            </Link>
            <Link to="/notifications" className={'dash-todo-row' + (stats?.unread ? ' hot' : '')}>
              <span className="clinic-stat-icon violet"><Bell size={18} /></span>
              <div><strong>Notifications non lues</strong><span>Nouvelles publications de votre veille</span></div>
              <b>{stats?.unread ?? '…'}</b>
              <ArrowRight size={16} />
            </Link>
            <div className="dash-todo-sub">Radiographies à valider</div>
            {toValidate.length === 0 ? (
              <p className="dash-todo-empty">Tout est validé. 🎉</p>
            ) : toValidate.map((a) => (
              <Link key={a.id} to={`/analysis/${a.radiograph_id}`} className="dash-todo-row">
                <span className="clinic-stat-icon warm"><Scan size={18} /></span>
                <div><strong>{fullName(names[a.patient_id])}</strong><span>Analyse IA prête · à revoir</span></div>
                <span className="clinic-btn clinic-btn-primary dash-mini-btn">Valider</span>
              </Link>
            ))}
            <Link to="/assistant" className="dash-assist">
              <span className="ai-orb"><Sparkles size={22} /></span>
              <div><strong>Une question clinique ?</strong><span>Demandez à l'assistant, réponses sourcées.</span></div>
              <MessageSquare size={18} />
            </Link>
          </div>
        </section>
      </div>

      <div className="dash-grid" style={{ marginTop: 24 }}>
        <section className="clinic-card">
          <div className="clinic-card-header">
            <h2 className="clinic-card-title"><BarChart3 size={18} /> Activité des 8 dernières semaines</h2>
            <span className="chart-legend"><i className="done" /> Consultations <i className="missed" /> Absences / annulations</span>
          </div>
          <div className="clinic-card-body">
            {(() => {
              const max = Math.max(1, ...weeks.map((w) => w.done + w.missed))
              const total = weeks.reduce((n, w) => n + w.done, 0)
              return (
                <>
                  <div className="chart-kpi"><strong>{total}</strong><span>consultations réalisées</span></div>
                  <div className="bars">
                    {weeks.map((w, i) => (
                      <div className="bar" key={i} title={`${w.done} consultations, ${w.missed} absences/annulations`}>
                        <div className="bar-stack" style={{ height: `${((w.done + w.missed) / max) * 100}%` }}>
                          <i className="missed" style={{ flex: w.missed }} />
                          <i className="done" style={{ flex: w.done }} />
                        </div>
                        <span>{w.start.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}</span>
                      </div>
                    ))}
                  </div>
                </>
              )
            })()}
          </div>
        </section>

        <section className="clinic-card">
          <div className="clinic-card-header">
            <h2 className="clinic-card-title"><FileText size={18} /> Rapports récents</h2>
            <Link to="/reports" className="clinic-btn clinic-btn-ghost">Tous</Link>
          </div>
          <div className="dash-todo">
            {recentReports.length === 0 ? <p className="dash-todo-empty">Aucun rapport pour le moment.</p> : recentReports.map((r) => (
              <Link key={r.id} to={`/reports/${r.id}`} className="dash-todo-row">
                <span className={`clinic-stat-icon ${r.status === 'signed' ? 'mint' : ''}`}><FileText size={18} /></span>
                <div><strong>{r.title || 'Sans titre'}</strong><span>{new Date(r.signed_at ?? r.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</span></div>
                <span className={`clinic-pill ${r.status === 'signed' ? 'ok' : 'info'}`}>{r.status === 'signed' ? 'Signé' : 'Brouillon'}</span>
              </Link>
            ))}
          </div>
        </section>
      </div>

      <section className="clinic-card" style={{ marginTop: 24 }}>
        <div className="clinic-card-header">
          <h2 className="clinic-card-title"><CalendarDays size={18} /> Semaine</h2>
          <Link to="/appointments" className="clinic-btn clinic-btn-ghost">Gérer les rendez-vous</Link>
        </div>
        <div className="clinic-card-body">
          <WeekCalendar
            load={loadWeek}
            nameOf={(a) => fullName(names[a.patient_id])}
            statusOf={(a) => displayStatus(a, APPT_STATUS)}
            renderActions={(a) => <Link to={`/patients/${a.patient_id}`} className="clinic-btn clinic-btn-ghost">Dossier patient</Link>}
          />
        </div>
      </section>
    </>
  )
}
