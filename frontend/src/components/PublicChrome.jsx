import { Link } from 'react-router-dom'
import { ArrowRight, MapPin, Phone, Clock, Mail } from 'lucide-react'
import Logo from './Logo'

// Top info bar + navigation of the clinic website
export function PublicNav({ doctor }) {
  return (
    <>
      {doctor && (
        <div className="site-topbar">
          <div className="site-wrap">
            <span><MapPin size={14} /> {[doctor.practice_address, doctor.practice_city].filter(Boolean).join(', ') || 'Cabinet dentaire'}</span>
            <span><Clock size={14} /> Consultations sur rendez-vous</span>
            {doctor.practice_phone && <a href={`tel:${doctor.practice_phone}`}><Phone size={14} /> {doctor.practice_phone}</a>}
          </div>
        </div>
      )}
      <header className="site-nav">
        <div className="site-wrap">
          <Link to="/cabinets" className="site-brand"><Logo height={42} /></Link>
          <nav className="site-links">
            <a href="#accueil">Accueil</a>
            <a href="#soins">Nos soins</a>
            <a href="#cabinet">Le cabinet</a>
            <a href="#avis">Avis</a>
            <a href="#faq">Questions</a>
            <a href="#contact">Contact</a>
          </nav>
          <a href="#rdv" className="clinic-btn clinic-btn-primary">Prendre rendez-vous <ArrowRight size={16} /></a>
        </div>
      </header>
    </>
  )
}

export function PublicFooter({ doctor }) {
  return (
    <footer className="site-footer">
      <div className="site-wrap site-footer-grid">
        <div>
          <Logo height={46} tone="light" />
          <p>Des soins dentaires attentifs, appuyés par l'imagerie numérique et l'aide au diagnostic par IA.</p>
        </div>
        <div>
          <h4>Le cabinet</h4>
          <a href="#soins">Nos soins</a>
          <a href="#cabinet">Le cabinet</a>
          <a href="#faq">Questions fréquentes</a>
          <a href="#rdv">Prendre rendez-vous</a>
        </div>
        <div>
          <h4>Contact</h4>
          {doctor?.practice_address && <span><MapPin size={14} /> {[doctor.practice_address, doctor.practice_city].filter(Boolean).join(', ')}</span>}
          {doctor?.practice_phone && <a href={`tel:${doctor.practice_phone}`}><Phone size={14} /> {doctor.practice_phone}</a>}
          {doctor?.practice_email && <a href={`mailto:${doctor.practice_email}`}><Mail size={14} /> {doctor.practice_email}</a>}
        </div>
        <div>
          <h4>Espace professionnel</h4>
          <Link to="/login">Connexion praticien et secrétariat</Link>
        </div>
      </div>
      <div className="site-wrap site-footer-bottom">
        <span>© {new Date().getFullYear()} {doctor?.practice_name || 'DentIA'}</span>
        <span>En cas d'urgence, appelez directement le cabinet ou le 190 (SAMU).</span>
      </div>
    </footer>
  )
}
