import { Link, NavLink, Outlet } from 'react-router-dom'

import { useAuth } from '../features/auth/AuthProvider'
import '../styles/clinic.css'

import Logo from './Logo'

import {
  LayoutDashboard, Users, Scan, CalendarDays,
  MessageSquare, FileText, Bell, Settings as SettingsIcon, LogOut, Pill,
} from 'lucide-react'
import { useUnread } from '../features/notifications/useUnread'

// Same pages as before, grouped so the menu is easier to scan
const sections = [
  {
    title: 'Cabinet',
    items: [
      { to: '/', label: 'Tableau de bord', icon: LayoutDashboard, end: true },
      { to: '/patients', label: 'Patients', icon: Users },
      { to: '/appointments', label: 'Agenda', icon: CalendarDays },
    ],
  },
  {
    title: 'Clinique',
    items: [
      { to: '/analysis', label: 'Nouvelle analyse', icon: Scan },
      { to: '/reports', label: 'Rapports', icon: FileText },
      { to: '/prescriptions', label: 'Ordonnances', icon: Pill },
      { to: '/assistant', label: 'Assistant clinique', icon: MessageSquare },
    ],
  },
  {
    title: 'Compte',
    items: [
      { to: '/notifications', label: 'Notifications', icon: Bell, badge: true },
      { to: '/settings', label: 'Paramètres', icon: SettingsIcon },
    ],
  },
]

const today = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })

export default function AppLayout() {
  const { user, profile, signOut } = useAuth()
  const unread = useUnread()

  const initials = (profile?.full_name || user?.email || '?')
    .split(/\s|@/)
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0].toUpperCase())
    .join('')

  const date = today.format(new Date())

  return (
    <div className="clinic-shell">
      <aside className="clinic-sidebar">
        <div className="clinic-brand">
          <Logo height={40} className="clinic-brand-mark" />
        </div>

        <nav className="clinic-nav">
          {sections.map((section) => (
            <div key={section.title} style={{ display: 'grid', gap: 2 }}>
              <div className="clinic-nav-section">{section.title}</div>
              {section.items.map(({ to, label, icon: Icon, end, badge }) => (
                <NavLink
                  key={to}
                  to={to}
                  end={end}
                  title={label}
                  className={({ isActive }) => 'clinic-nav-link' + (isActive ? ' active' : '')}
                >
                  <Icon size={19} />
                  <span className="clinic-nav-label">{label}</span>
                  {badge && unread > 0 && <span className="clinic-badge">{unread}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>

        <div className="clinic-sidebar-user">
          <div className="clinic-sidebar-help">
            <strong>Aide à la décision</strong>
            Les suggestions de l'IA doivent toujours être validées par le praticien.
          </div>
          <button onClick={signOut} className="clinic-btn clinic-btn-ghost clinic-btn-block" title="Déconnexion">
            <LogOut size={18} />
            <span className="clinic-nav-label">Déconnexion</span>
          </button>
        </div>
      </aside>

      <div className="clinic-content">
        <header className="clinic-topbar">
          <div className="clinic-topbar-left">
            <CalendarDays size={18} />
            <span style={{ textTransform: 'capitalize' }}>{date}</span>
          </div>

          <div className="clinic-topbar-user">
            <Link to="/notifications" className="clinic-icon-btn" title="Notifications">
              <Bell size={19} />
              {unread > 0 && <span className="clinic-badge">{unread}</span>}
            </Link>
            <Link to="/settings" className="clinic-topbar-me" style={{ textDecoration: 'none', color: 'inherit' }}>
              <div className="clinic-avatar">{initials}</div>
              <div className="clinic-user-meta" style={{ minWidth: 0 }}>
                <strong>{profile?.full_name || user?.email}</strong>
                <span>{profile?.role === 'admin' ? 'Administrateur' : 'Praticien'}</span>
              </div>
            </Link>
          </div>
        </header>

        <main className="clinic-main">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
