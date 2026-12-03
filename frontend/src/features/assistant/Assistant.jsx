import { useEffect, useState } from 'react'
import { Send, History, ShieldCheck, Sparkles, BookOpen, Quote, Lock } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { api } from '../../lib/api'
import { fmtDate } from '../../lib/format'
import { useTopK } from '../../lib/topk'
import TopKSelect from '../analysis/TopKSelect'
import AssistantPanel from '../analysis/AssistantPanel'

const SUGGESTIONS = [
  'Faut-il une antibioprophylaxie avant l\'extraction d\'une dent de sagesse ?',
  'Comment tester la vitalité pulpaire d\'une dent ?',
  'Quelle prise en charge pour une hypersensibilité dentinaire ?',
  'Fluor vernis : efficacité chez l\'enfant ?',
]

export default function Assistant() {
  const [question, setQuestion] = useState('')
  const [topK, setTopK] = useTopK()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [current, setCurrent] = useState(null)
  const [history, setHistory] = useState([])
  const [showOptions, setShowOptions] = useState(false)

  async function loadHistory() {
    const { data, error } = await supabase
      .from('assistant_queries')
      .select('id, question, answer, citations, insufficient_evidence, llm_model, created_at')
      .is('patient_id', null)
      .order('created_at', { ascending: false })
      .limit(15)
    if (!error) setHistory(data)
  }
  useEffect(() => { loadHistory() }, [])

  async function send(q) {
    if (q.length < 3 || busy) return
    setBusy(true)
    setError('')
    try {
      const saved = await api('/assistant', {
        method: 'POST',
        body: JSON.stringify({ question: q, top_k: topK }),
      })
      setCurrent(saved)
      setQuestion('')
      loadHistory()
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  const ask = (e) => { e.preventDefault(); send(question.trim()) }

  return (
    <div className="assist-layout">
      <div className="assist-main">
        {!current && !busy && (
          <section className="assist-welcome">
            <span className="ai-orb xl"><Sparkles size={34} /></span>
            <h1 className="clinic-page-title">Assistant <em>clinique</em></h1>
            <p className="clinic-page-sub">
              Posez une question de pratique clinique. Les réponses s'appuient uniquement sur la littérature
              scientifique indexée, avec chaque source citée.
            </p>
            <div className="assist-facts">
              <span><BookOpen size={15} /> 13 600 passages indexés</span>
              <span><Quote size={15} /> Sources citées et vérifiables</span>
              <span><Lock size={15} /> Aucune donnée patient envoyée</span>
            </div>
            <div className="assist-chips">
              {SUGGESTIONS.map((s) => (
                <button type="button" key={s} className="assist-chip" onClick={() => setQuestion(s)}>{s}</button>
              ))}
            </div>
          </section>
        )}

        {busy && (
          <section className="clinic-card chat-thread">
            <div className="chat-q"><div className="chat-bubble me">{question}</div></div>
            <div className="chat-a">
              <div className="chat-avatar"><span className="ai-orb"><Sparkles size={20} /></span></div>
              <div className="chat-a-body">
                <div className="chat-a-name">Assistant DentIA <span>· recherche en cours</span></div>
                <div className="chat-bubble bot typing"><i /><i /><i /> Je parcours la littérature…</div>
              </div>
            </div>
          </section>
        )}

        {!busy && current && <AssistantPanel queries={[current]} />}

        <form onSubmit={ask} className="assist-composer">
          <textarea
            id="q" className="clinic-input" rows={2} maxLength={2000}
            placeholder="Écrivez votre question clinique…"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(question.trim()) } }}
            aria-label="Votre question"
          />
          <div className="assist-composer-bar">
            <span className="assist-privacy"><ShieldCheck size={14} /> N'écrivez aucune donnée permettant d'identifier un patient.</span>
            <button type="button" className="clinic-btn clinic-btn-ghost" onClick={() => setShowOptions((v) => !v)}>
              Sources : {topK}
            </button>
            <button className="clinic-btn clinic-btn-primary" disabled={busy || question.trim().length < 3}>
              <Send size={16} /> {busy ? 'Recherche…' : 'Envoyer'}
            </button>
          </div>
          {showOptions && <div className="assist-options"><TopKSelect value={topK} onChange={setTopK} /></div>}
          {error && <p className="clinic-error">{error}</p>}
        </form>
      </div>

      <aside className="clinic-card assist-history">
        <div className="clinic-card-header">
          <h2 className="clinic-card-title"><History size={18} /> Historique</h2>
          {current && <button type="button" className="clinic-btn clinic-btn-ghost" onClick={() => setCurrent(null)}>Nouvelle question</button>}
        </div>
        {history.length === 0 ? (
          <div className="clinic-empty"><p>Vos questions apparaîtront ici.</p></div>
        ) : (
          <ul className="clinic-finding-list" style={{ maxHeight: 'none' }}>
            {history.map((h) => (
              <li key={h.id}
                className={'clinic-finding' + (current?.id === h.id ? ' selected' : '')}
                onClick={() => setCurrent(h)}>
                <strong>{h.question}</strong>
                <span style={{ color: 'var(--clinic-muted)', fontSize: 13 }}>
                  {fmtDate(h.created_at)} ·{' '}
                  {h.insufficient_evidence ? 'pas assez de preuves' : `${h.citations?.length ?? 0} source(s)`}
                </span>
              </li>
            ))}
          </ul>
        )}
      </aside>
    </div>
  )
}
