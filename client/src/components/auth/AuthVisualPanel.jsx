const AuthVisualPanel = () => {
  return (
    <div className="hidden lg:flex lg:w-1/2 relative bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 border-l border-slate-800 p-12 flex-col justify-between overflow-hidden text-slate-100 select-none">
      
      {/* Decorative ambient background glows */}
      <div className="absolute top-0 right-0 -translate-y-12 translate-x-12 w-96 h-96 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 translate-y-12 -translate-x-12 w-96 h-96 bg-blue-600/10 rounded-full blur-3xl pointer-events-none" />

      {/* Top subtle badge */}
      <div className="relative z-10 flex items-center justify-between">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-slate-900/80 backdrop-blur-md border border-cyan-800/50 text-xs font-semibold text-cyan-300">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          DocuMind AI Workspace
        </div>
        <span className="text-xs text-slate-400 font-medium">Enterprise Intelligence</span>
      </div>

      {/* Centerpiece: Floating Document & Synthesis Cards */}
      <div className="relative z-10 my-auto space-y-4 py-8">
        
        {/* Floating Mini Document Card 1 */}
        <div className="bg-slate-900/70 backdrop-blur-md rounded-2xl p-4 border border-slate-800 shadow-xl shadow-cyan-950/20 transform -rotate-1 hover:rotate-0 transition-transform duration-300">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-rose-950/60 text-rose-400 font-bold text-xs flex items-center justify-center border border-rose-800/50">
                PDF
              </span>
              <div>
                <p className="text-xs font-bold text-slate-100">Q3_Financial_Review.pdf</p>
                <p className="text-[10px] text-slate-400">34 pages · Verified Grounding</p>
              </div>
            </div>
            <span className="text-[10px] font-semibold text-emerald-300 bg-emerald-950/60 px-2 py-0.5 rounded-full border border-emerald-800/50">
              100% Indexed
            </span>
          </div>
        </div>

        {/* Floating AI Grounded Answer Card */}
        <div className="bg-slate-900/95 rounded-2xl p-5 text-slate-100 shadow-2xl border border-cyan-700/40 transform translate-x-3 hover:translate-x-2 transition-transform duration-300">
          <div className="flex items-center justify-between mb-2.5">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-cyan-400" />
              <span className="text-xs font-bold text-cyan-300">DocuMind Grounded Intelligence</span>
            </div>
            <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/70 px-2 py-0.5 rounded border border-emerald-800/60">
              98% Evidence Score
            </span>
          </div>
          <p className="text-xs text-slate-200 leading-relaxed">
            "Operating margins rose by <strong className="text-cyan-300">14.6%</strong> driven primarily by cloud infrastructure optimizations and enterprise subscription growth."
          </p>
          <div className="mt-3 pt-2.5 border-t border-slate-800 flex items-center justify-between text-[10px]">
            <span className="text-slate-400 font-medium">Grounded Source:</span>
            <span className="font-medium text-cyan-300 bg-cyan-950/70 px-2 py-0.5 rounded border border-cyan-800/60">
              Page 18, Section 3.1
            </span>
          </div>
        </div>

        {/* Compact Research Insights & Slide Deck Preview */}
        <div className="grid grid-cols-2 gap-3 pt-1">
          {/* Multi-Doc Research Card */}
          <div className="bg-slate-900/70 backdrop-blur-md rounded-2xl p-3.5 border border-slate-800 shadow-lg">
            <div className="flex items-center gap-1.5 mb-1.5 text-xs font-bold text-cyan-400">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
              </svg>
              Cross-File Research
            </div>
            <p className="text-[11px] text-slate-200 font-medium">3 Documents Compared</p>
            <p className="text-[10px] text-emerald-400 mt-0.5">0 Contradictions detected</p>
          </div>

          {/* Presentation Preview Card */}
          <div className="bg-slate-900/70 backdrop-blur-md rounded-2xl p-3.5 border border-slate-800 shadow-lg">
            <div className="flex items-center gap-1.5 mb-1.5 text-xs font-bold text-blue-400">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.723v6.554a1 1 0 01-1.447.894L15 14M3 8a2 2 0 012-2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8z" />
              </svg>
              Narrated Deck
            </div>
            <p className="text-[11px] text-slate-200 font-medium">6 Interactive Slides</p>
            <p className="text-[10px] text-cyan-300 mt-0.5">Video export &amp; audio speech</p>
          </div>
        </div>

      </div>

      {/* Bottom Brand Statement & Tagline */}
      <div className="relative z-10 pt-4 border-t border-slate-800">
        <p className="text-xl font-extrabold tracking-tight text-white">
          Your Documents. Deeper Understanding.
        </p>
        <p className="text-xs text-slate-400 mt-1">
          Grounded Q&amp;A · Cross-Document Comparison · AI Slide Decks · Video Export
        </p>
      </div>

    </div>
  );
};

export default AuthVisualPanel;
