import { BookOpen, ExternalLink, Sparkles } from 'lucide-react'

export default function AssistantPanel({ queries }) {
  if (!queries?.length) return null

  return queries.map((q) => {
    const citations = q.citations ?? []
    const isMock = citations.some((c) => c.title?.startsWith('[MOCK]'))
    const generated = !!q.llm_model && !!q.answer
    const none = q.insufficient_evidence || citations.length === 0

    return (
      <section className="clinic-card chat-thread" key={q.id} style={{ marginTop: 24 }}>
        <div className="chat-q">
          <div className="chat-bubble me">{q.question}</div>
        </div>

        <div className="chat-a">
          <div className="chat-avatar"><span className="ai-orb"><Sparkles size={20} /></span></div>
          <div className="chat-a-body">
            <div className="chat-a-name">Assistant DentIA <span>· littérature scientifique</span></div>

            {isMock && (
              <div className="clinic-notice">
                <strong>Données fictives.</strong>
                <span>La base de connaissances est un simulateur : ces extraits ne sont pas de vraies publications.</span>
              </div>
            )}

            {none ? (
              <div className="chat-bubble bot">
                Je n'ai pas trouvé assez de preuves dans la base de connaissances pour répondre à cette question.
                Essayez de reformuler, ou d'être plus précis.
              </div>
            ) : (
              <>
                {generated ? (
                  <div className="chat-bubble bot">
                    <span className="clinic-pill info"><Sparkles size={13} /> Résumé généré par IA</span>
                    <p className="report-text">{q.answer}</p>
                    <small>
                      Résumé automatique des sources ci-dessous ({q.llm_model}). Il peut contenir des erreurs :
                      vérifiez chaque affirmation dans la source.
                    </small>
                  </div>
                ) : (
                  <div className="chat-bubble bot">Voici les passages les plus pertinents de la base. Aucune réponse n'a été générée.</div>
                )}

                <div className="chat-sources-title"><BookOpen size={16} /> Sources ({citations.length})</div>
                <ol className="clinic-sources chat-sources">
                  {citations.map((c) => (
                    <li key={c.n} className="src-card">
                      <span className="src-n">{c.n}</span>
                      <div>
                        <strong>{c.title}</strong>
                        <div className="src-meta">
                          {[c.journal, c.year].filter(Boolean).join(' · ')}
                          {c.url && (
                            <a href={c.url} target="_blank" rel="noopener noreferrer"> Ouvrir <ExternalLink size={12} /></a>
                          )}
                        </div>
                        <details>
                          <summary>Voir l'extrait</summary>
                          <blockquote>{c.passage}</blockquote>
                        </details>
                      </div>
                    </li>
                  ))}
                </ol>

                <p className="chat-foot">
                  {generated
                    ? "Extraits en anglais, langue des publications. L'aide à la décision ne remplace pas le jugement du praticien."
                    : 'Extraits bruts des sources (en anglais, langue des publications).'}
                </p>
              </>
            )}
          </div>
        </div>
      </section>
    )
  })
}
