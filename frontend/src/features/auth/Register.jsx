import { useState } from 'react'
import { Navigate, Link } from 'react-router-dom'
import { useAuth } from './AuthProvider'
import '../../styles/clinic.css'
import Logo from '../../components/Logo'
import AuthAside from '../../components/AuthAside'

export default function Register() {
  const { session, signUp } = useAuth()
  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  if (session) return <Navigate to="/" replace />

  async function handleSubmit(e) {
    e.preventDefault()
    setError('')
    if (password.length < 8) return setError('Le mot de passe doit contenir au moins 8 caractères.')
    setBusy(true)
    const { data, error } = await signUp(email, password, fullName.trim())
    setBusy(false)
    if (error) return setError(error.message)
    // with e-mail confirmation on there is no session yet: tell the user to check the inbox
    if (!data.session) setDone(true)
  }

  return (
    <div className="clinic-auth-shell">
      <AuthAside />
      <form onSubmit={handleSubmit} className="clinic-auth-card">
        <div className="clinic-brand" style={{ marginBottom: 8 }}>
          <Logo height={46} className="clinic-brand-mark" />
        </div>
        <h1>Créer un compte</h1>
        <p className="clinic-subtitle">Espace réservé aux chirurgiens-dentistes.</p>

        {done ? (
          <p>Compte créé. Vérifiez votre boîte mail et cliquez sur le lien de confirmation, puis <Link to="/login">connectez-vous</Link>.</p>
        ) : (
          <>
            <div className="clinic-field">
              <label htmlFor="name">Nom complet</label>
              <input id="name" className="clinic-input" value={fullName}
                onChange={(e) => setFullName(e.target.value)} placeholder="Dr Prénom Nom" required />
            </div>
            <div className="clinic-field">
              <label htmlFor="email">Adresse e-mail</label>
              <input id="email" className="clinic-input" type="email" autoComplete="email"
                value={email} onChange={(e) => setEmail(e.target.value)} required />
            </div>
            <div className="clinic-field">
              <label htmlFor="password">Mot de passe (8 caractères minimum)</label>
              <input id="password" className="clinic-input" type="password" autoComplete="new-password"
                value={password} onChange={(e) => setPassword(e.target.value)} required />
            </div>
            <button type="submit" className="clinic-btn clinic-btn-primary clinic-btn-block"
              disabled={busy} style={{ marginTop: 8 }}>
              {busy ? 'Création…' : 'Créer mon compte'}
            </button>
            {error && <p className="clinic-error">{error}</p>}
          </>
        )}
        <p><Link to="/login">Déjà un compte ? Se connecter</Link></p>
      </form>
    </div>
  )
}