import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, getErrorMessage } from '../services/api';

const STATUS_COLORS = {
  SUPPORTED: 'bg-green-900/40 text-green-300 border-green-700',
  CONTRADICTED: 'bg-red-900/40 text-red-300 border-red-700',
  INSUFFICIENT_EVIDENCE: 'bg-yellow-900/40 text-yellow-200 border-yellow-700',
  UNVERIFIED: 'bg-slate-700/60 text-slate-300 border-slate-600',
};

const ReportSection = ({ title, items = [], evidenceMap, onCitationClick }) => {
  if (!items?.length) return null;
  return (
    <section className="rounded-xl border border-slate-700 bg-slate-900/50 p-4">
      <h3 className="text-sm font-semibold uppercase tracking-wide text-cyan-400 mb-3">{title}</h3>
      <ul className="space-y-3">
        {items.map((item, idx) => (
          <li key={idx} className="text-sm text-slate-200 leading-relaxed">
            <p>{item.text}</p>
            {item.citationIds?.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {item.citationIds.map((cid) => (
                  <button
                    key={cid}
                    type="button"
                    onClick={() => onCitationClick(cid)}
                    className="text-xs px-2 py-1 rounded border border-cyan-700/60 text-cyan-300 hover:bg-cyan-950/40"
                  >
                    {cid}
                  </button>
                ))}
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
};

const ResearchPage = ({ user, setUser }) => {
  const [pdfs, setPdfs] = useState([]);
  const [selectedPdfIds, setSelectedPdfIds] = useState([]);
  const [question, setQuestion] = useState('');
  const [session, setSession] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(false);
  const [loadingInit, setLoadingInit] = useState(true);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [expandedCitation, setExpandedCitation] = useState(null);

  const token = localStorage.getItem('token');

  const evidenceMap = useMemo(() => {
    const map = new Map();
    for (const item of session?.evidence || []) {
      map.set(item.chunkId, item);
    }
    return map;
  }, [session]);

  const loadPdfs = async () => {
    const res = await api.get('/api/pdf');
    setPdfs(res.data.pdfs || []);
  };

  const loadSessions = async () => {
    const res = await api.get('/api/research');
    setSessions(res.data.sessions || []);
  };

  useEffect(() => {
    if (!token) {
      setLoadingInit(false);
      return;
    }
    setLoadingInit(true);
    Promise.all([loadPdfs(), loadSessions()])
      .catch((err) => {
        console.error(err);
        setError(getErrorMessage(err, 'Failed to load documents or research history.'));
      })
      .finally(() => setLoadingInit(false));
  }, [token]);

  useEffect(() => {
    if (!session?._id) return undefined;
    if (['completed', 'failed', 'verified'].includes(session.status)) return undefined;

    const interval = setInterval(async () => {
      try {
        const res = await api.get(`/api/research/${session._id}`);
        setSession(res.data.session);
        if (['completed', 'failed', 'verified'].includes(res.data.session.status)) {
          clearInterval(interval);
          setLoading(false);
          setVerifying(false);
          loadSessions().catch(console.error);
        }
      } catch (pollError) {
        console.error(pollError);
      }
    }, 2000);

    return () => clearInterval(interval);
  }, [session?._id, session?.status, token]);

  const togglePdf = (pdfId) => {
    setSelectedPdfIds((prev) =>
      prev.includes(pdfId) ? prev.filter((id) => id !== pdfId) : [...prev, pdfId]
    );
  };

  const startResearch = async (e) => {
    e.preventDefault();
    setError('');
    if (selectedPdfIds.length < 2 || selectedPdfIds.length > 20) {
      setError('Select between 2 and 20 PDFs.');
      return;
    }
    if (!question.trim()) {
      setError('Enter a research question.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.post('/api/research', {
        question: question.trim(),
        pdfIds: selectedPdfIds,
      });
      setSession(res.data.session);
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to start research.'));
      setLoading(false);
    }
  };

  const startVerification = async () => {
    if (!session?._id) return;
    setVerifying(true);
    setError('');
    try {
      await api.post(`/api/research/${session._id}/verify`, {});
      const res = await api.get(`/api/research/${session._id}`);
      setSession(res.data.session);
    } catch (err) {
      setError(getErrorMessage(err, 'Verification failed to start.'));
      setVerifying(false);
    }
  };

  const logout = () => {
    localStorage.removeItem('token');
    setUser(null);
  };

  const activeStep = session?.progressSteps?.find((s) => s.status === 'active');

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="border-b border-slate-800 px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">AI Research Mode</h1>
          <p className="text-sm text-slate-400">Compare insights across 2–20 uploaded documents</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <Link to="/chat" className="text-sm px-3 py-2 rounded-lg border border-slate-700 hover:bg-slate-900">
            Standard Chat
          </Link>
          <Link to="/lesson" className="text-sm px-3 py-2 rounded-lg border border-slate-700 hover:bg-slate-900">
            Lesson Studio
          </Link>
          <button onClick={logout} className="text-sm px-3 py-2 rounded-lg border border-slate-700 hover:bg-slate-900">
            Logout ({user?.name})
          </button>
        </div>
      </header>

      <div className="max-w-7xl mx-auto p-4 grid lg:grid-cols-[320px_1fr] gap-4">
        <aside className="space-y-4">
          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <h2 className="font-semibold mb-2">Select Documents ({selectedPdfIds.length}/20)</h2>
            <p className="text-xs text-slate-400 mb-3">Choose at least 2 documents for cross-document research.</p>
            {loadingInit ? (
              <p className="text-xs text-slate-400 py-4">Loading documents...</p>
            ) : pdfs.length === 0 ? (
              <div className="text-xs text-slate-400 py-4">
                No documents uploaded yet.{' '}
                <Link to="/chat" className="text-cyan-400 hover:underline">Upload documents in Chat</Link>.
              </div>
            ) : (
            <div className="space-y-2 max-h-[420px] overflow-y-auto custom-scrollbar">
              {pdfs.map((pdf) => {
                const selected = selectedPdfIds.includes(pdf._id);
                const infoParts = [`${pdf.chunkCount || 0} chunks`];
                if (pdf.pageCount > 0) infoParts.push(`${pdf.pageCount} pgs`);
                if (pdf.slideCount > 0) infoParts.push(`${pdf.slideCount} slides`);
                if (pdf.sheetCount > 0) infoParts.push(`${pdf.sheetCount} sheets`);
                return (
                  <label
                    key={pdf._id}
                    className={`flex items-start gap-2 p-2 rounded-lg border cursor-pointer ${
                      selected ? 'border-cyan-600 bg-cyan-950/30' : 'border-slate-800 hover:border-slate-600'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={selected}
                      onChange={() => togglePdf(pdf._id)}
                      className="mt-1"
                    />
                    <div className="overflow-hidden">
                      <p className="text-sm font-medium truncate" title={pdf.originalName}>{pdf.originalName}</p>
                      <p className="text-xs text-slate-400">{infoParts.join(' · ')}</p>
                    </div>
                  </label>
                );
              })}
            </div>
            )}
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4">
            <h2 className="font-semibold mb-2">Recent Research</h2>
            {sessions.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">No research sessions yet.</p>
            ) : (
            <div className="space-y-2 max-h-56 overflow-y-auto custom-scrollbar">
              {sessions.map((s) => (
                <button
                  key={s._id}
                  type="button"
                  onClick={async () => {
                    try {
                      setError('');
                      const res = await api.get(`/api/research/${s._id}`);
                      setSession(res.data.session);
                    } catch (err) {
                      setError(getErrorMessage(err, 'Failed to load research session.'));
                    }
                  }}
                  className="w-full text-left p-2 rounded-lg border border-slate-800 hover:border-slate-600"
                >
                  <p className="text-sm truncate">{s.question}</p>
                  <p className="text-xs text-slate-400">{s.status}</p>
                </button>
              ))}
            </div>
            )}
          </div>
        </aside>

        <main className="space-y-4">
          <form onSubmit={startResearch} className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-3">
            <label className="block text-sm font-medium">Research question</label>
            <textarea
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              rows={4}
              placeholder="Compare methodologies, findings, and limitations across the selected documents..."
              className="w-full rounded-lg bg-slate-950 border border-slate-700 px-3 py-2 focus:outline-none focus:ring-2 focus:ring-cyan-600/40"
            />
            {error && <p className="text-sm text-red-400">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:opacity-50"
            >
              {loading ? 'Research in progress...' : 'Run AI Research'}
            </button>
          </form>

          {session && (
            <div className="rounded-xl border border-slate-800 bg-slate-900/70 p-4 space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-400">Session status</p>
                  <p className="font-semibold capitalize">{session.status}</p>
                  {activeStep && <p className="text-sm text-cyan-300 mt-1">{activeStep.label}</p>}
                </div>
                {session.status === 'completed' && (
                  <button
                    type="button"
                    onClick={startVerification}
                    disabled={verifying}
                    className="px-3 py-2 rounded-lg border border-cyan-700 text-cyan-300 hover:bg-cyan-950/40 disabled:opacity-50"
                  >
                    {verifying ? 'Verifying claims...' : 'Run Evidence Verification'}
                  </button>
                )}
              </div>

              <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-2">
                {(session.progressSteps || []).map((step) => (
                  <div key={step.key} className="rounded-lg border border-slate-800 p-2 text-xs">
                    <p className="font-medium">{step.label}</p>
                    <p className="text-slate-400 capitalize">{step.status}</p>
                  </div>
                ))}
              </div>

              {session.status === 'failed' && (
                <p className="text-sm text-red-400">{session.error || 'Research failed.'}</p>
              )}

              {session.report && (
                <div className="space-y-4">
                  <section className="rounded-xl border border-slate-700 bg-slate-900/50 p-4">
                    <h3 className="text-sm font-semibold uppercase tracking-wide text-cyan-400 mb-2">Executive Summary</h3>
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{session.report.executiveSummary}</p>
                  </section>

                  <ReportSection title="Key Findings" items={session.report.keyFindings} onCitationClick={setExpandedCitation} />
                  <ReportSection title="Similarities" items={session.report.similarities} onCitationClick={setExpandedCitation} />
                  <ReportSection title="Differences" items={session.report.differences} onCitationClick={setExpandedCitation} />
                  <ReportSection title="Methodologies" items={session.report.methodologies} onCitationClick={setExpandedCitation} />
                  <ReportSection title="Limitations" items={session.report.limitations} onCitationClick={setExpandedCitation} />
                  <ReportSection title="Conclusions" items={session.report.conclusions} onCitationClick={setExpandedCitation} />
                  <ReportSection title="Disagreements" items={session.report.disagreements} onCitationClick={setExpandedCitation} />

                  {session.report.missingInformation?.length > 0 && (
                    <section className="rounded-xl border border-yellow-800/50 bg-yellow-950/20 p-4">
                      <h3 className="text-sm font-semibold uppercase tracking-wide text-yellow-300 mb-2">Missing Information</h3>
                      <ul className="list-disc pl-5 text-sm space-y-1">
                        {session.report.missingInformation.map((item, idx) => (
                          <li key={idx}>{item}</li>
                        ))}
                      </ul>
                    </section>
                  )}
                </div>
              )}

              {expandedCitation && evidenceMap.get(expandedCitation) && (
                <section className="rounded-xl border border-cyan-700/50 bg-cyan-950/20 p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h3 className="font-semibold text-cyan-300">Source excerpt: {expandedCitation}</h3>
                    <button type="button" onClick={() => setExpandedCitation(null)} className="text-xs text-slate-400 hover:text-white">
                      Close
                    </button>
                  </div>
                  {(() => {
                    const ev = evidenceMap.get(expandedCitation);
                    return (
                      <>
                        <p className="text-xs text-slate-400 mb-2">
                          {ev.pdfName} · Page {ev.pageNumber} · Chunk {ev.chunkNumber}
                        </p>
                        <pre className="text-sm whitespace-pre-wrap text-slate-200">{ev.text}</pre>
                      </>
                    );
                  })()}
                </section>
              )}

              {session.verification?.status === 'completed' && (
                <section className="rounded-xl border border-slate-700 bg-slate-900/50 p-4 space-y-3">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-cyan-400">Evidence Verification</h3>
                  <p className="text-xs text-slate-400">{session.verification.disclaimer}</p>
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-2 text-center text-xs">
                    <div className="rounded border border-slate-700 p-2">Checked: {session.verification.summary?.totalClaimsChecked ?? 0}</div>
                    <div className="rounded border border-green-800 p-2 text-green-300">Supported: {session.verification.summary?.supported ?? 0}</div>
                    <div className="rounded border border-red-800 p-2 text-red-300">Contradicted: {session.verification.summary?.contradicted ?? 0}</div>
                    <div className="rounded border border-yellow-800 p-2 text-yellow-200">Insufficient: {session.verification.summary?.insufficientEvidence ?? 0}</div>
                    <div className="rounded border border-slate-700 p-2">Unverified: {session.verification.summary?.unverified ?? 0}</div>
                  </div>

                  <div className="space-y-3">
                    {(session.verification.claims || []).map((claim) => (
                      <details key={claim.id} className="rounded-lg border border-slate-800 p-3">
                        <summary className="cursor-pointer flex items-center gap-2">
                          <span className={`text-[10px] uppercase px-2 py-0.5 rounded border ${STATUS_COLORS[claim.status] || STATUS_COLORS.UNVERIFIED}`}>
                            {claim.status}
                          </span>
                          <span className="text-sm">{claim.text}</span>
                        </summary>
                        <div className="mt-3 text-xs text-slate-400 space-y-2">
                          <p>{claim.reasoning}</p>
                          {claim.flags?.invalidCitations?.length > 0 && (
                            <p className="text-yellow-300">Invalid citations: {claim.flags.invalidCitations.map((c) => c.citationId).join(', ')}</p>
                          )}
                          {claim.supportingExcerpts?.length > 0 && (
                            <div>
                              <p className="font-semibold text-slate-300">Supporting excerpts</p>
                              {claim.supportingExcerpts.map((ex, idx) => (
                                <div key={idx} className="mt-1 p-2 rounded bg-slate-950/60 border border-slate-800">
                                  <p>{ex.pdfName} · p.{ex.pageNumber} · {ex.chunkId} {ex.valid ? '' : '(unvalidated excerpt)'}</p>
                                  <p className="mt-1 text-slate-300">{ex.excerpt}</p>
                                </div>
                              ))}
                            </div>
                          )}
                          {claim.conflictingExcerpts?.length > 0 && (
                            <div>
                              <p className="font-semibold text-slate-300">Conflicting excerpts</p>
                              {claim.conflictingExcerpts.map((ex, idx) => (
                                <div key={idx} className="mt-1 p-2 rounded bg-red-950/20 border border-red-900/40">
                                  <p>{ex.pdfName} · p.{ex.pageNumber} · {ex.chunkId} {ex.valid ? '' : '(unvalidated excerpt)'}</p>
                                  <p className="mt-1 text-slate-300">{ex.excerpt}</p>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </details>
                    ))}
                  </div>
                </section>
              )}

              {session.verification?.status === 'failed' && (
                <p className="text-sm text-red-400">{session.verification.error || 'Verification unavailable.'}</p>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};

export default ResearchPage;
