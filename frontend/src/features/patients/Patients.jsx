import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, UserPlus, X, AlertTriangle, CalendarClock, ChevronRight } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../auth/AuthProvider'
import Avatar from '../../components/Avatar'

const emptyForm = { first_name: '', last_name: '', birth_date: '', sex: '' }
const SEX = { F: 'Femme', M: 'Homme', other: 'Autre' }
const ALERT = /allerg|anticoag|apixaban|warfarin|grossesse|valv|diab|hypertens|intol/i

function ageOf(birth) {
  if (!birth) return null
  const [y, m, d] = birth.split('-').map(Number)
  const now = new Date()
  let age = now.getFullYear() - y
  if (now < new Date(now.getFullYear(), m - 1, d)) age--
  return age
}
const shortDate = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

export default function Patients() {
  const { user } = useAuth()
  const [patients, setPatients] = useState([])
  const [visits, setVisits] = useState({})
  const [form, setForm] = useState(emptyForm)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)
  const [isPatientFormOpen, setIsPatientFormOpen] = useState(false)
  const [q, setQ] = useState('')

  async function load() {
    const [{ data, error }, { data: appts }] = await Promise.all([
      supabase.from('patients')
        .select('id, first_name, last_name, birth_date, sex, phone, medical_history, created_at')
        .order('last_name'),
      supabase.from('appointments').select('patient_id, starts_at, status').order('starts_at'),
    ])
    if (error) setError(error.message)
    else setPatients(data)
    // last completed visit and next scheduled visit per patient
    const now = new Date()
    const v = {}
    for (const a of appts ?? []) {
      const e = (v[a.patient_id] ||= { last: null, next: null, count: 0 })
      const t = new Date(a.starts_at)
      if (a.status === 'completed') { e.last = a.starts_at; e.count++ }
      if (a.status === 'scheduled' && t > now && !e.next) e.next = a.starts_at
    }
    setVisits(v)
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  async function addPatient(e) {
    e.preventDefault()
    setError('')
    const { error } = await supabase.from('patients').insert({
      doctor_id: user.id,
      first_name: form.first_name,
      last_name: form.last_name,
      birth_date: form.birth_date || null,
      sex: form.sex || null,
    })
    if (error) return setError(error.message)
    setForm(emptyForm)
    setIsPatientFormOpen(false)
    load()
  }

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value })

  const shown = useMemo(() => {
    const s = q.trim().toLowerCase()
    if (!s) return patients
    return patients.filter((p) => `${p.first_name} ${p.last_name} ${p.phone ?? ''}`.toLowerCase().includes(s))
  }, [patients, q])

  const withNext = patients.filter((p) => visits[p.id]?.next).length
  const withAlert = patients.filter((p) => ALERT.test(p.medical_history ?? '')).length

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="clinic-page-title">Patients</h1>
          <p className="clinic-page-sub">
            {loading ? 'Chargement…' : `${patients.length} dossiers · ${withNext} avec un rendez-vous à venir · ${withAlert} avec une alerte médicale`}
          </p>
        </div>
        <button type="button" className="clinic-btn clinic-btn-primary"
          aria-expanded={isPatientFormOpen} aria-controls="new-patient-form-panel"
          onClick={() => setIsPatientFormOpen((o) => !o)}>
          {isPatientFormOpen ? <><X size={17} /> Fermer</> : <><UserPlus size={17} /> Nouveau patient</>}
        </button>
      </div>

      <div className="clinic-notice">
        <strong>Données synthétiques uniquement.</strong>
        <span>Ne saisissez jamais de données patients réelles.</span>
      </div>

      {isPatientFormOpen && (
        <section className="clinic-card" style={{ marginBottom: 24 }} id="new-patient-form-panel">
          <div className="clinic-card-header"><h2 className="clinic-card-title"><UserPlus size={18} /> Nouveau patient</h2></div>
          <div className="clinic-card-body">
            <form onSubmit={addPatient} className="clinic-form-grid clinic-form-grid--spacious">
              <div className="clinic-field clinic-col-3">
                <label htmlFor="first_name">Prénom</label>
                <input id="first_name" className="clinic-input" placeholder="Camille" value={form.first_name} onChange={set('first_name')} required />
              </div>
              <div className="clinic-field clinic-col-3">
                <label htmlFor="last_name">Nom</label>
                <input id="last_name" className="clinic-input" placeholder="Durand" value={form.last_name} onChange={set('last_name')} required />
              </div>
              <div className="clinic-field clinic-col-2">
                <label htmlFor="birth_date">Naissance</label>
                <input id="birth_date" className="clinic-input" type="date" value={form.birth_date} onChange={set('birth_date')} />
              </div>
              <div className="clinic-field clinic-col-2">
                <label htmlFor="sex">Sexe</label>
                <select id="sex" className="clinic-input" value={form.sex} onChange={set('sex')}>
                  <option value="">—</option>
                  <option value="F">F</option>
                  <option value="M">M</option>
                  <option value="other">Autre</option>
                </select>
              </div>
              <div className="clinic-col-2 clinic-form-submit">
                <button type="submit" className="clinic-btn clinic-btn-primary clinic-btn-block">Ajouter</button>
              </div>
            </form>
            {error && <p className="clinic-error">{error}</p>}
          </div>
        </section>
      )}

      <section className="clinic-card">
        <div className="clinic-card-header">
          <div className="search-pill">
            <Search size={18} />
            <input placeholder="Rechercher un patient (nom, téléphone)…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un patient" />
          </div>
          <span className="rx-muted" style={{ fontSize: 14 }}>{shown.length} résultat{shown.length > 1 ? 's' : ''}</span>
        </div>

        {loading ? (
          <div className="clinic-loading">Chargement…</div>
        ) : shown.length === 0 ? (
          <div className="clinic-empty">
            <span className="clinic-empty-icon"><Search size={26} /></span>
            <h3>{patients.length === 0 ? 'Aucun patient' : 'Aucun résultat'}</h3>
            <p>{patients.length === 0 ? 'Ajoutez votre premier patient.' : 'Essayez un autre nom.'}</p>
          </div>
        ) : (
          <ul className="pt-list">
            {shown.map((p) => {
              const v = visits[p.id] ?? {}
              const age = ageOf(p.birth_date)
              const alert = ALERT.test(p.medical_history ?? '')
              return (
                <li key={p.id}>
                  <Link to={`/patients/${p.id}`} className="pt-row">
                    <Avatar first={p.first_name} last={p.last_name} size={46} />
                    <div className="pt-name">
                      <strong>{p.last_name} {p.first_name}</strong>
                      <span>{[age != null && `${age} ans`, SEX[p.sex], p.phone].filter(Boolean).join(' · ') || '—'}</span>
                    </div>
                    <div className="pt-tags">
                      {alert && <span className="clinic-pill danger" title={p.medical_history}><AlertTriangle size={12} /> Alerte médicale</span>}
                    </div>
                    <div className="pt-visit">
                      <span>Dernière visite</span>
                      <strong>{v.last ? shortDate(v.last) : '—'}</strong>
                    </div>
                    <div className="pt-visit">
                      <span>Prochain RDV</span>
                      {v.next ? <strong className="pt-next"><CalendarClock size={14} /> {shortDate(v.next)}</strong> : <strong>—</strong>}
                    </div>
                    <ChevronRight size={18} className="pt-chev" />
                  </Link>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </>
  )
}
