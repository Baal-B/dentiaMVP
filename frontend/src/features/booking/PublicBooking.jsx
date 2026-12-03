import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import {
  MapPin, Phone, CheckCircle2, CalendarDays, PhoneCall, User, ShieldCheck, ArrowRight, Clock, ScanLine,
  Star, ExternalLink, Mail, Sparkles, HeartHandshake, CalendarCheck, Cpu, Smile, Plus,
} from 'lucide-react'
import { PublicNav, PublicFooter } from '../../components/PublicChrome'

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'
const img = (id, w = 1200) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`

// Photos: free Unsplash licence. Put your own photos in /public/photos to replace them.
const PH = {
  hero: img('1489278353717-f64c6ee8a4d2', 1400),
  thumb1: img('1677026010083-78ec7f1b84ed', 400),
  thumb2: img('1606811856475-5e6fcdc6e509', 400),
  thumb3: img('1643660526741-094639fbe53a', 400),
  clinic: img('1643660526741-094639fbe53a', 1400),
  waiting: img('1762625570087-6d98fca29531', 900),
  xray: img('1588776814546-1ffcf47267a5', 1600),
  booking: img('1609840113929-b130355987e1', 1000),
}

// General dental practice services (presentation content: edit to match the practice)
const SERVICES = [
  { title: 'Soins et prévention', text: 'Bilan, détartrage et soins des caries.', photo: img('1606811971618-4486d14f3f99', 700) },
  { title: 'Esthétique du sourire', text: 'Blanchiment et facettes.', photo: img('1677026010083-78ec7f1b84ed', 700) },
  { title: 'Orthodontie', text: 'Bagues et aligneurs transparents.', photo: img('1609840113929-b130355987e1', 700) },
  { title: 'Implants et prothèses', text: 'Remplacer durablement une dent.', photo: img('1771442873035-474765b40ac6', 700) },
]

const WHY = [
  { icon: Cpu, title: 'Imagerie et IA', text: "Radiographies numériques relues avec l'aide d'une IA, toujours validées par le praticien." },
  { icon: HeartHandshake, title: 'Soins personnalisés', text: 'Un plan de traitement expliqué clairement avant chaque soin.' },
  { icon: ShieldCheck, title: 'Hygiène stricte', text: 'Stérilisation et traçabilité du matériel à chaque patient.' },
  { icon: CalendarCheck, title: 'Rendez-vous simples', text: 'Demande en ligne en 2 minutes, le secrétariat vous rappelle.' },
]

const FAQ = [
  ['Comment prendre rendez-vous ?', 'Remplissez le formulaire en bas de page : le secrétariat vous rappelle pour confirmer le jour et l\'heure. Vous pouvez aussi appeler le cabinet.'],
  ['Mon rendez-vous est-il confirmé après le formulaire ?', 'Non. Le rendez-vous est confirmé uniquement après l\'appel du secrétariat.'],
  ['Que faire en cas d\'urgence ?', 'Appelez directement le cabinet. En dehors des heures d\'ouverture, contactez le 190 (SAMU).'],
  ['Comment l\'intelligence artificielle est-elle utilisée ?', 'Elle aide à repérer des zones à examiner sur les radiographies. Le diagnostic et le traitement sont toujours décidés par le dentiste.'],
]

const isoLocal = (offsetDays = 0) => {
  const d = new Date(Date.now() + offsetDays * 86400000)
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}

const EMPTY = {
  first_name: '', last_name: '', phone: '', email: '',
  preferred_date: '', preferred_slot: 'any', note: '', consent: false, website: '',
}

const SLOT = { any: 'à un moment qui vous convient', morning: 'le matin', afternoon: "l'après-midi" }
const initials = (name) =>
  (name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((s) => s[0].toUpperCase()).join('')
const longDate = (iso) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })

export default function PublicBooking({ slug: slugProp }) {
  const params = useParams()
  const slug = slugProp ?? params.slug
  const [doctor, setDoctor] = useState(undefined)   // undefined = loading, null = invalid link
  const [form, setForm] = useState(EMPTY)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  useEffect(() => {
    fetch(`${API}/public/doctors/${encodeURIComponent(slug)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then(setDoctor)
      .catch(() => setDoctor(null))
  }, [slug])

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })

  async function submit(e) {
    e.preventDefault()
    setBusy(true); setError('')
    try {
      const res = await fetch(`${API}/public/bookings`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, slug, email: form.email || null }),
      })
      if (res.ok) { setDone(true); return }
      const body = await res.json().catch(() => ({}))
      setError(typeof body.detail === 'string' ? body.detail : 'Vérifiez les champs du formulaire.')
    } catch {
      setError('Connexion impossible. Réessayez ou appelez le cabinet.')
    } finally {
      setBusy(false)
    }
  }


  if (doctor === undefined) return <div className="clinic-loading">Chargement…</div>
  if (doctor === null) {
    return <div className="site"><div className="clinic-empty">Ce lien de réservation n'est pas valide.</div></div>
  }

  const city = doctor.practice_city || ''
  const clinic = doctor.practice_name || `Cabinet du Dr ${doctor.full_name}`
  const where = [doctor.practice_name, doctor.practice_address, city].filter(Boolean).join(', ')
  const mapsQuery = encodeURIComponent(where || clinic)
    // Map pins the street address only (no business name), so Google shows one marker and not a list of nearby dentists.
  const pinQuery = encodeURIComponent([doctor.practice_address, city].filter(Boolean).join(', '))
  // Address only: a name search makes Google list other dentists nearby.
  const reviewsUrl = `https://www.google.com/maps/search/?api=1&query=${pinQuery || mapsQuery}`

  return (
    <div className="site">
      <PublicNav doctor={doctor} />

      {/* ---------- Hero ---------- */}
      <section className="site-hero" id="accueil">
        <div className="site-wrap site-hero-grid">
          <div className="site-hero-text">
            <span className="site-kicker">{clinic}{city ? ` · ${city}` : ''}</span>
            <h1>Votre sourire, <em>notre priorité.</em></h1>
            <p>Des soins dentaires modernes et attentifs, pour toute la famille. Imagerie numérique et aide au diagnostic par intelligence artificielle, sous la responsabilité du Dr {doctor.full_name}.</p>
            <div className="site-actions">
              <a href="#rdv" className="clinic-btn clinic-btn-primary site-btn-lg">Prendre rendez-vous <ArrowRight size={17} /></a>
              {doctor.practice_phone && <a href={`tel:${doctor.practice_phone}`} className="clinic-btn clinic-btn-ghost site-btn-lg"><Phone size={17} /> Appeler le cabinet</a>}
            </div>
            <div className="site-hero-proof">
              <span><CheckCircle2 size={16} /> Sans créer de compte</span>
              <span><CheckCircle2 size={16} /> Réponse du secrétariat par téléphone</span>
            </div>
          </div>
          <div className="site-hero-media">
            <img src={PH.hero} alt="Patiente souriante" className="site-hero-photo" />
            <div className="site-hero-thumbs">
              <img src={PH.thumb1} alt="" />
              <img src={PH.thumb2} alt="" />
              <img src={PH.thumb3} alt="" />
            </div>
            <div className="site-hero-card">
              <span className="site-hero-card-icon"><ScanLine size={20} /></span>
              <div><strong>Radiographie numérique</strong><span>Analyse assistée par IA</span></div>
            </div>
          </div>
        </div>
      </section>

      {/* ---------- Features strip ---------- */}
      <section className="site-strip">
        <div className="site-wrap site-strip-grid">
          <div><Cpu size={22} /><strong>Technologie moderne</strong><span>Imagerie et aide au diagnostic</span></div>
          <div><Smile size={22} /><strong>Soins sans stress</strong><span>Explications à chaque étape</span></div>
          <div><HeartHandshake size={22} /><strong>Suivi personnalisé</strong><span>Un plan adapté à chacun</span></div>
          <div><CalendarDays size={22} /><strong>Rendez-vous flexibles</strong><span>Demande en ligne 7 j/7</span></div>
        </div>
      </section>

      {/* ---------- About ---------- */}
      <section className="site-section" id="cabinet">
        <div className="site-wrap site-about">
          <div className="site-about-media">
            <img src={PH.clinic} alt="Salle de soins du cabinet" />
            <img src={PH.waiting} alt="Salle d'attente" className="site-about-small" />
          </div>
          <div className="site-about-text">
            <span className="site-kicker">Le cabinet</span>
            <h2>Plus qu'un cabinet, <em>un lieu de confiance.</em></h2>
            <p>
              Le Dr {doctor.full_name}{doctor.title_fr ? `, ${doctor.title_fr.toLowerCase()},` : ''} vous accueille dans un cabinet
              moderne pour des soins de prévention, de conservation et d'esthétique. Chaque radiographie peut être relue avec l'aide
              d'une intelligence artificielle, et chaque décision reste celle du praticien.
            </p>
            {doctor.name_ar && <p className="site-ar" dir="rtl" lang="ar">{doctor.name_ar}{doctor.title_ar ? ` · ${doctor.title_ar}` : ''}</p>}
            <ul className="site-checks">
              <li><CheckCircle2 size={18} /> Radiographie numérique panoramique</li>
              <li><CheckCircle2 size={18} /> Comptes rendus et ordonnances remis au patient</li>
              <li><CheckCircle2 size={18} /> Secrétariat joignable par téléphone</li>
            </ul>
            <a href="#rdv" className="clinic-btn clinic-btn-primary">Prendre rendez-vous <ArrowRight size={16} /></a>
          </div>
        </div>
      </section>

      {/* ---------- Services ---------- */}
      <section className="site-section site-alt" id="soins">
        <div className="site-wrap">
          <div className="site-head">
            <div>
              <span className="site-kicker">Nos soins</span>
              <h2>Des soins complets <em>pour toute la famille.</em></h2>
            </div>
            <a href="#rdv" className="site-link">Demander un rendez-vous <ArrowRight size={16} /></a>
          </div>
          <div className="site-services">
            {SERVICES.map((s) => (
              <article key={s.title} className="site-service">
                <img src={s.photo} alt="" />
                <div>
                  <strong>{s.title}</strong>
                  <span>{s.text}</span>
                </div>
                <a href="#rdv" aria-label={`Rendez-vous : ${s.title}`}><ArrowRight size={16} /></a>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Banner ---------- */}
      <section className="site-banner" style={{ backgroundImage: `linear-gradient(90deg, rgba(11,30,70,0.95) 0%, rgba(11,30,70,0.75) 45%, rgba(11,30,70,0.2) 100%), url(${PH.xray})` }}>
        <div className="site-wrap">
          <h2>Un diagnostic plus précis,<br /><em>un sourire plus serein.</em></h2>
          <p>Nos radiographies sont analysées avec l'aide de l'IA pour ne rien laisser passer. Le dentiste vérifie et décide toujours.</p>
          <div className="site-banner-row">
            <a href="#rdv" className="clinic-btn site-btn-light">Prendre rendez-vous <ArrowRight size={16} /></a>
            <span><ScanLine size={18} /> Imagerie numérique</span>
            <span><Sparkles size={18} /> Aide au diagnostic</span>
            <span><ShieldCheck size={18} /> Validation par le praticien</span>
          </div>
        </div>
      </section>

      {/* ---------- Why us ---------- */}
      <section className="site-section">
        <div className="site-wrap">
          <div className="site-head">
            <div>
              <span className="site-kicker">Pourquoi nous choisir</span>
              <h2>L'expertise, la technologie <em>et l'écoute.</em></h2>
            </div>
          </div>
          <div className="site-why">
            {WHY.map(({ icon: Icon, title, text }) => (
              <div key={title}><span><Icon size={22} /></span><strong>{title}</strong><p>{text}</p></div>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Reviews + FAQ ---------- */}
      <section className="site-section site-alt" id="avis">
        <div className="site-wrap site-two">
          <div className="site-reviews">
            <span className="site-kicker light">Avis patients</span>
            <div className="site-stars" aria-hidden="true">{[0, 1, 2, 3, 4].map((i) => <Star key={i} size={20} />)}</div>
            <h3>Ce que nos patients disent de nous</h3>
            <p>Les avis sont publiés par les patients eux-mêmes sur la fiche Google du cabinet.</p>
            <div className="site-actions">
              <a className="clinic-btn site-btn-light" href={reviewsUrl} target="_blank" rel="noopener noreferrer">Lire les avis Google <ExternalLink size={15} /></a>
              <a className="clinic-btn site-btn-outline" href={reviewsUrl} target="_blank" rel="noopener noreferrer">Laisser un avis</a>
            </div>
          </div>
          <div className="site-faq" id="faq">
            <span className="site-kicker">Questions fréquentes</span>
            <h3>Vous avez une question ?</h3>
            {FAQ.map(([q, a]) => (
              <details key={q}>
                <summary>{q}<Plus size={18} /></summary>
                <p>{a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* ---------- Booking ---------- */}
      <section className="site-section" id="rdv">
        <div className="site-wrap site-booking">
          <div className="site-booking-media" style={{ backgroundImage: `url(${PH.booking})` }}>
            <div className="site-booking-badge">
              <strong>Demande en 2 minutes</strong>
              <span>Le secrétariat vous rappelle pour confirmer.</span>
            </div>
          </div>
          <div className="site-booking-form">
            <span className="site-kicker">Rendez-vous</span>
            <h2>Demandez <em>votre rendez-vous.</em></h2>
      {done ? (
        <section className="clinic-card bk-done">
          <div className="clinic-card-body">
            <CheckCircle2 size={56} className="bk-done-icon" aria-hidden="true" />
            <h2>Merci {form.first_name}, votre demande est envoyée</h2>
            <p>
              Vous avez demandé un rendez-vous <strong>{longDate(form.preferred_date)}</strong>, {SLOT[form.preferred_slot]}.
            </p>
            <div className="clinic-notice">
              <strong>Ce n'est pas encore un rendez-vous confirmé.</strong>
              <span>Le cabinet vous appellera au {form.phone} pour fixer l'heure.</span>
            </div>
            <a href="#accueil" className="clinic-btn clinic-btn-ghost">Retour au site du cabinet</a>
          </div>
        </section>
      ) : (
        <section className="clinic-card">
          <div className="clinic-card-header"><h2 className="clinic-card-title">Demander un rendez-vous</h2></div>
          <div className="clinic-card-body">
            <p className="bk-intro">Cela prend moins de 2 minutes. Aucun compte n'est nécessaire.</p>
            <form onSubmit={submit} className="clinic-form-grid">
              <div className="bk-step clinic-col-12"><User size={18} aria-hidden="true" /> Vos coordonnées</div>
              <div className="clinic-field clinic-col-6">
                <label htmlFor="b_first">Prénom</label>
                <input id="b_first" className="clinic-input" value={form.first_name} onChange={set('first_name')} maxLength={80} required />
              </div>
              <div className="clinic-field clinic-col-6">
                <label htmlFor="b_last">Nom</label>
                <input id="b_last" className="clinic-input" value={form.last_name} onChange={set('last_name')} maxLength={80} required />
              </div>
              <div className="clinic-field clinic-col-6">
                <label htmlFor="b_phone">Téléphone</label>
                <input id="b_phone" className="clinic-input" type="tel" value={form.phone} onChange={set('phone')} maxLength={30} required />
                <small style={{ color: 'var(--clinic-muted)' }}>Le cabinet vous rappellera sur ce numéro.</small>
              </div>
              <div className="clinic-field clinic-col-6">
                <label htmlFor="b_email">E-mail (facultatif)</label>
                <input id="b_email" className="clinic-input" type="email" value={form.email} onChange={set('email')} maxLength={120} />
              </div>

              <div className="bk-step clinic-col-12"><CalendarDays size={18} aria-hidden="true" /> Quand souhaitez-vous venir ?</div>
              <div className="clinic-field clinic-col-6">
                <label htmlFor="b_date">Jour souhaité</label>
                <input id="b_date" className="clinic-input" type="date" min={isoLocal(0)} max={isoLocal(60)}
                  value={form.preferred_date} onChange={set('preferred_date')} required />
              </div>
              <div className="clinic-field clinic-col-6">
                <label htmlFor="b_slot">Moment de la journée</label>
                <select id="b_slot" className="clinic-input" value={form.preferred_slot} onChange={set('preferred_slot')}>
                  <option value="any">Peu importe</option>
                  <option value="morning">Matin</option>
                  <option value="afternoon">Après-midi</option>
                </select>
              </div>

              <div className="bk-step clinic-col-12"><PhoneCall size={18} aria-hidden="true" /> Motif de la visite</div>
              <div className="clinic-field clinic-col-12">
                <label htmlFor="b_note">Motif (facultatif)</label>
                <textarea id="b_note" className="clinic-input" value={form.note} onChange={set('note')} maxLength={300}
                  placeholder="Ex : contrôle, détartrage…" />
                <small style={{ color: 'var(--clinic-muted)' }}>
                  N'indiquez aucune information médicale. Pour une urgence, appelez directement le cabinet.
                </small>
              </div>

              {/* honeypot: invisible to people, tempting to bots */}
              <div className="hp" aria-hidden="true">
                <label htmlFor="b_site">Site web</label>
                <input id="b_site" tabIndex={-1} autoComplete="off" value={form.website} onChange={set('website')} />
              </div>

              <div className="clinic-col-12">
                <label style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                  <input type="checkbox" checked={form.consent} onChange={set('consent')} required style={{ marginTop: 4 }} />
                  J'accepte que le cabinet utilise ces informations pour me contacter au sujet de ma demande.
                </label>
              </div>
              {error && <p className="clinic-error clinic-col-12">{error}</p>}
              <div className="clinic-col-12">
                <button className="clinic-btn clinic-btn-primary clinic-btn-block" disabled={busy}>
                  {busy ? 'Envoi…' : 'Envoyer la demande'}
                </button>
              </div>
            </form>
          </div>
        </section>
      )}

          </div>
        </div>
      </section>

      {/* ---------- Contact ---------- */}
      <section className="site-section site-alt" id="contact">
        <div className="site-wrap site-contact">
          <div>
            <span className="site-kicker">Contact</span>
            <h2>Nous <em>trouver.</em></h2>
            {(doctor.practice_address || city) && <p className="site-line"><MapPin size={18} /> {[doctor.practice_address, city].filter(Boolean).join(', ')}</p>}
            {doctor.practice_phone && <p className="site-line"><Phone size={18} /> <a href={`tel:${doctor.practice_phone}`}>{doctor.practice_phone}</a></p>}
            {doctor.practice_email && <p className="site-line"><Mail size={18} /> <a href={`mailto:${doctor.practice_email}`}>{doctor.practice_email}</a></p>}
            <p className="site-line"><Clock size={18} /> Consultations sur rendez-vous</p>
            <p className="site-line"><ShieldCheck size={18} /> Vos coordonnées sont transmises uniquement au cabinet.</p>
          </div>
          {pinQuery && <iframe
            className="site-map"
            title={`Plan d'accès : ${clinic}`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            src={`https://maps.google.com/maps?q=${pinQuery}&t=m&z=16&iwloc=near&output=embed`}
          />}
        </div>
      </section>

      <PublicFooter doctor={doctor} />
    </div>
  )
}
