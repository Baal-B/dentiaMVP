import { useEffect, useState } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import { CalendarDays, Home, Inbox, LogOut, Users } from 'lucide-react'
import { useAuth } from '../auth/AuthProvider'
import { supabase } from '../../lib/supabase'
import Logo from '../../components/Logo'

export default function SecretaryLayout() {
  const { profile, signOut } = useAuth()
  const [pending, setPending] = useState(0)
  const cls = ({ isActive }) => 'sec-link' + (isActive ? ' active' : '')
  const initials = (profile?.full_name || '?').split(/\s/).filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join('')

  useEffect(() => {
    const load = () => supabase.from('booking_requests').select('id', { count: 'exact', head: true })
      .eq('status', 'pending').then(({ count }) => setPending(count ?? 0))
    load()
    const t = setInterval(load, 60000)
    return () => clearInterval(t)
  }, [])

  return (
    <div className="sec-shell">
      <header className="sec-bar">
        <div className="sec-brand">
          <Logo height={36} />
          <span className="sec-brand-text">Secrétariat</span>
        </div>
        <nav className="sec-nav">
          <NavLink to="/secretary" end className={cls}><Home size={18} /> Accueil</NavLink>
          <NavLink to="/secretary/demandes" className={cls}><Inbox size={18} /> Demandes{pending > 0 && <span className="clinic-badge">{pending}</span>}</NavLink>
          <NavLink to="/secretary/agenda" className={cls}><CalendarDays size={18} /> Agenda</NavLink>
          <NavLink to="/secretary/patients" className={cls}><Users size={18} /> Patients</NavLink>
        </nav>
        <div className="sec-user">
          <div className="clinic-avatar">{initials}</div>
          <span style={{ display: 'grid', lineHeight: 1.2 }}>
            <strong>{profile?.full_name}</strong>
            <span style={{ color: 'var(--clinic-muted)', fontSize: 12 }}>Secrétaire</span>
          </span>
          <button className="clinic-btn clinic-btn-ghost" onClick={signOut} title="Déconnexion"><LogOut size={18} /></button>
        </div>
      </header>
      <main className="sec-main"><Outlet /></main>
    </div>
  )
}
