import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../../lib/supabase'
import AgentJournal from '../agent/AgentJournal'
import {
  Bell, BookOpen, CalendarDays, Scan, Info, CheckCheck, Settings as SettingsIcon, ExternalLink, Check, MapPin, Ticket, ArrowRight,
} from 'lucide-react'

const KIND = {
  new_article: { icon: BookOpen, label: 'Publication', cls: '', group: 'articles' },
  appointment: { icon: CalendarDays, label: 'Rendez-vous', cls: 'mint', group: 'practice' },
  analysis_ready: { icon: Scan, label: 'Analyse', cls: 'warm', group: 'practice' },
  system: { icon: Info, label: 'Système', cls: 'violet', group: 'practice' },
}
const TABS = [
  { id: 'all', label: 'Toutes' },
  { id: 'unread', label: 'Non lues' },
  { id: 'articles', label: 'Publications' },
  { id: 'practice', label: 'Cabinet' },
]

function dayLabel(iso) {
  const d = new Date(iso); d.setHours(0, 0, 0, 0)
  const t = new Date(); t.setHours(0, 0, 0, 0)
  const diff = Math.round((t - d) / 86400000)
  if (diff === 0) return "Aujourd'hui"
  if (diff === 1) return 'Hier'
  if (diff < 7) return 'Cette semaine'
  return d.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
}
function ago(iso) {
  const m = Math.round((Date.now() - new Date(iso)) / 60000)
  if (m < 60) return `il y a ${Math.max(1, m)} min`
  const h = Math.round(m / 60)
  if (h < 24) return `il y a ${h} h`
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}

export default function Notifications() {
  const [items, setItems] = useState([])
  const [events, setEvents] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [tab, setTab] = useState('all')

  async function load() {
    const { data, error } = await supabase
      .from('notifications')
      .select('id, kind, title, body, link, read_at, created_at')
      .neq('kind', 'event')
      .order('created_at', { ascending: false })
      .limit(100)
    if (error) setError(error.message)
    else setItems(data)
    setLoading(false)
  }

  useEffect(() => {
    load()
    const today = new Date().toISOString().slice(0, 10)
    supabase.from('events').select('id, title, starts_on, ends_on, location, url, detail_url')
      .gte('starts_on', today).order('starts_on').limit(3)
      .then(({ data }) => setEvents(data ?? []))
  }, [])

  const changed = () => window.dispatchEvent(new Event('notifs-changed'))

  async function markRead(id) {
    const now = new Date().toISOString()
    setItems((list) => list.map((n) => (n.id === id && !n.read_at ? { ...n, read_at: now } : n)))
    await supabase.from('notifications').update({ read_at: now }).eq('id', id).is('read_at', null)
    changed()
  }

  async function markAll() {
    const { error } = await supabase
      .from('notifications').update({ read_at: new Date().toISOString() })
      .is('read_at', null).neq('kind', 'event')
    if (error) return setError(error.message)
    await load()
    changed()
  }

  const unread = items.filter((n) => !n.read_at).length
  const count = (id) => id === 'all' ? items.length
    : id === 'unread' ? unread
    : items.filter((n) => (KIND[n.kind] ?? KIND.system).group === id).length
  const visible = items.filter((n) => tab === 'all' ? true
    : tab === 'unread' ? !n.read_at
    : (KIND[n.kind] ?? KIND.system).group === tab)

  const groups = []
  for (const n of visible) {
    const g = dayLabel(n.created_at)
    if (!groups.length || groups[groups.length - 1].g !== g) groups.push({ g, items: [] })
    groups[groups.length - 1].items.push(n)
  }

  function action(n) {
    if (n.kind === 'new_article' && n.link) {
      return <a className="clinic-btn clinic-btn-primary" href={n.link} target="_blank" rel="noopener noreferrer" onClick={() => markRead(n.id)}>Lire l'article <ExternalLink size={14} /></a>
    }
    if (n.kind === 'appointment') return <Link className="clinic-btn clinic-btn-primary" to="/appointments" onClick={() => markRead(n.id)}>Voir l'agenda <ArrowRight size={14} /></Link>
    if (n.kind === 'analysis_ready') return <Link className="clinic-btn clinic-btn-primary" to="/analysis" onClick={() => markRead(n.id)}>Valider l'analyse <ArrowRight size={14} /></Link>
    return null
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="clinic-page-title">Notifications</h1>
          <p className="clinic-page-sub">{unread > 0 ? `${unread} nouveauté${unread > 1 ? 's' : ''} à lire.` : 'Vous êtes à jour.'}</p>
        </div>
        <div className="clinic-actions">
          <Link to="/settings" className="clinic-btn clinic-btn-ghost"><SettingsIcon size={16} /> Centres d'intérêt</Link>
          {unread > 0 && (
            <button className="clinic-btn clinic-btn-primary" onClick={markAll}><CheckCheck size={16} /> Tout marquer comme lu</button>
          )}
        </div>
      </div>
      {error && <p className="clinic-error">{error}</p>}

      {events.length > 0 && (
        <section className="invites">
          <div className="invites-head">
            <h2><Ticket size={18} /> Invitations et congrès</h2>
            <Link to="/events" className="clinic-btn clinic-btn-ghost">Tous les événements</Link>
          </div>
          <div className="invites-grid">
            {events.map((e) => {
              const d = new Date(e.starts_on)
              return (
                <article className="invite" key={e.id}>
                  <div className="invite-date">
                    <span>{d.toLocaleDateString('fr-FR', { month: 'short' })}</span>
                    <strong>{d.getDate()}</strong>
                    <span>{d.getFullYear()}</span>
                  </div>
                  <div className="invite-body">
                    <strong>{e.title}</strong>
                    {e.location && <span><MapPin size={13} /> {e.location}</span>}
                    <a className="clinic-btn clinic-btn-primary" href={e.detail_url || e.url} target="_blank" rel="noreferrer">
                      Voir l'événement <ExternalLink size={14} />
                    </a>
                  </div>
                </article>
              )
            })}
          </div>
        </section>
      )}

      <div className="seg notif-tabs" role="tablist" aria-label="Filtrer">
        {TABS.map((t) => (
          <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
            {t.label} <em>{count(t.id)}</em>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="clinic-card"><div className="clinic-loading">Chargement…</div></div>
      ) : visible.length === 0 ? (
        <div className="clinic-card">
          <div className="clinic-empty">
            <span className="clinic-empty-icon"><Bell size={26} /></span>
            <h3>Rien ici</h3>
            <p>{items.length === 0
              ? <><Link to="/settings">Choisissez vos centres d'intérêt</Link> pour recevoir les nouveaux articles.</>
              : 'Aucune notification dans ce filtre.'}</p>
          </div>
        </div>
      ) : (
        groups.map((grp) => (
          <div key={grp.g} className="notif-group">
            <div className="notif-day">{grp.g}</div>
            <div className="notif-feed">
              {grp.items.map((n) => {
                const k = KIND[n.kind] ?? KIND.system
                const Icon = k.icon
                const title = n.title.replace(/^Nouvel article\s*:\s*/i, '')
                return (
                  <article key={n.id} className={'notif-card' + (n.read_at ? '' : ' unread')}>
                    <span className={`notif-icon ${k.cls}`}><Icon size={20} /></span>
                    <div className="notif-main">
                      <div className="notif-meta">
                        <span className={`notif-kind ${k.cls}`}>{k.label}</span>
                        <span>{ago(n.created_at)}</span>
                        {!n.read_at && <i className="notif-dot" aria-label="Non lue" />}
                      </div>
                      <strong>{title}</strong>
                      {n.body && <p>{n.body}</p>}
                      <div className="notif-actions">
                        {action(n)}
                        {!n.read_at && (
                          <button type="button" className="clinic-btn clinic-btn-ghost" onClick={() => markRead(n.id)}>
                            <Check size={14} /> Marquer comme lu
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          </div>
        ))
      )}

      <AgentJournal />
    </>
  )
}
