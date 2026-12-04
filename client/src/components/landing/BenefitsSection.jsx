const benefits = [
  {
    title: 'Less Time Spent Searching Long Documents',
    description: 'Stop manually paging through 100-page PDFs. Instantly locate specific facts, definitions, clauses, or figures across all your documents in milliseconds.',
    stat: '85%',
    statLabel: 'Search time reduction',
    icon: (
      <svg className="w-5 h-5 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
      </svg>
    ),
  },
  {
    title: 'Easier Understanding of Complex Material',
    description: 'Break down heavy academic papers, technical documentation, or financial reports into clear, conversational language without losing nuances.',
    stat: '3x',
    statLabel: 'Comprehension speed',
    icon: (
      <svg className="w-5 h-5 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
      </svg>
    ),
  },
  {
    title: 'Evidence-Grounded Answers',
    description: 'Say goodbye to hallucinations. Every answer is directly backed by precise citations, page numbers, and exact quotes from your uploaded files.',
    stat: '100%',
    statLabel: 'Verifiable citations',
    icon: (
      <svg className="w-5 h-5 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
      </svg>
    ),
  },
  {
    title: 'Faster Research & Document Comparison',
    description: 'Synthesize insights across multiple files at once. Instantly detect contradictions, common themes, and missing information across competing reports.',
    stat: '10x',
    statLabel: 'Cross-file synthesis',
    icon: (
      <svg className="w-5 h-5 text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
  },
  {
    title: 'More Engaging Learning with Presentations & Video Export',
    description: 'Convert flat text into dynamic slide decks with synchronized voice narration, sentence highlights, and one-click MP4 video downloads.',
    stat: '90%',
    statLabel: 'Higher retention',
    icon: (
      <svg className="w-5 h-5 text-sky-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.723v6.554a1 1 0 01-1.447.894L15 14M3 8a2 2 0 012-2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8z" />
      </svg>
    ),
  },
];

const BenefitsSection = () => {
  return (
    <section id="benefits" className="py-20 lg:py-28 bg-slate-950 text-slate-100 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="text-xs font-bold tracking-wider uppercase text-cyan-300 bg-cyan-950/70 border border-cyan-800/60 px-3 py-1 rounded-full">
            Proven Impact
          </span>
          <h2 className="mt-4 text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Why Professionals Choose DocuMind AI
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-400 leading-relaxed">
            Designed for researchers, analysts, students, and leaders who demand precision and speed from their document workflows.
          </p>
        </div>

        {/* Benefits Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {benefits.map((b, idx) => (
            <div
              key={idx}
              className={`bg-slate-900/80 rounded-2xl p-7 border border-slate-800 shadow-xl hover:border-slate-700 transition-all duration-300 flex flex-col justify-between ${
                idx === 4 ? 'md:col-span-2 lg:col-span-1' : ''
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-4">
                  <div className="w-10 h-10 rounded-xl bg-slate-950 flex items-center justify-center border border-slate-800">
                    {b.icon}
                  </div>
                  <div className="text-right">
                    <span className="text-xl font-extrabold text-cyan-400">{b.stat}</span>
                    <p className="text-[10px] text-slate-400 font-medium">{b.statLabel}</p>
                  </div>
                </div>

                <h3 className="text-base font-bold text-slate-100 mb-2 leading-snug">
                  {b.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  {b.description}
                </p>
              </div>

              <div className="mt-6 pt-3 border-t border-slate-800 flex items-center gap-1.5 text-xs text-cyan-400 font-semibold">
                <span>✓ Validated Outcome</span>
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};

export default BenefitsSection;
