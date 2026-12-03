import { ScanSearch, CalendarCheck, FileText } from 'lucide-react'
import Logo from './Logo'

// Photo panel shown next to the login / register forms (layout only)
export default function AuthAside() {
  return (
    <aside className="auth-aside">
      <div className="auth-aside-content">
        <Logo height={48} tone="light" />
        <h2>Le cabinet dentaire, <span>simplement mieux organisé.</span></h2>
        <ul>
          <li><ScanSearch size={18} /> Analyse des radiographies assistée par IA</li>
          <li><CalendarCheck size={18} /> Agenda, secrétariat et demandes des patients</li>
          <li><FileText size={18} /> Rapports et ordonnances</li>
        </ul>
        <p className="auth-aside-note">Aide à la décision : le praticien valide toujours.</p>
      </div>
    </aside>
  )
}
