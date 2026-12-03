import { useEffect, useState } from 'react'
import PublicBooking from './PublicBooking'

const API = import.meta.env.VITE_API_URL ?? 'http://localhost:8000'

// The public website of the practice: DentIA serves ONE doctor's clinic, so this page simply
// shows that clinic (the listed doctor) instead of a directory.
export default function Cabinets() {
  const [slug, setSlug] = useState(undefined)
  useEffect(() => {
    fetch(`${API}/public/doctors?q=&page=0`)
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((d) => setSlug(d.items?.[0]?.booking_slug ?? null))
      .catch(() => setSlug(null))
  }, [])
  if (slug === undefined) return <div className="clinic-loading">Chargement…</div>
  if (slug === null) return <div className="clinic-empty">Le site du cabinet n'est pas encore publié.</div>
  return <PublicBooking slug={slug} />
}
