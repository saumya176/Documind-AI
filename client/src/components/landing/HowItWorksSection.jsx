const steps = [
  {
    step: '01',
    title: 'Upload Your Documents',
    description: 'Drag and drop your PDFs, Word documents (.docx), or slide decks (.pptx). DocuMind securely chunks, embeds, and indexes your files in seconds.',
    icon: (
      <svg className="w-6 h-6 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
      </svg>
    ),
    badge: 'Secure Multi-Doc Ingestion',
  },
  {
    step: '02',
    title: 'Ask, Compare, or Generate',
    description: 'Ask deep questions in natural language, initiate cross-document comparison research, or trigger an automated presentation lesson with a single click.',
    icon: (
      <svg className="w-6 h-6 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19.428 15.428a2 2 0 00-1.022-.547l-2.387-.477a6 6 0 00-3.86.517l-.318.158a6 6 0 01-3.86.517L6.05 15.21a2 2 0 00-1.806.547M8 4h8l-1 1v5.172a2 2 0 00.586 1.414l5 5c1.26 1.26.367 3.414-1.415 3.414H4.828c-1.782 0-2.674-2.154-1.414-3.414l5-5A2 2 0 009 10.172V5L8 4z" />
      </svg>
    ),
    badge: 'AI Retrieval & Synthesis',
  },
  {
    step: '03',
    title: 'Discover Insights & Export Video',
    description: 'Review factual answers with verified page citations, analyze comparative contradiction matrices, and listen to or export voice-narrated MP4 lessons.',
    icon: (
      <svg className="w-6 h-6 text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
      </svg>
    ),
    badge: 'Actionable Knowledge & Video',
  },
];

const HowItWorksSection = () => {
  return (
    <section id="how-it-works" className="py-20 lg:py-28 bg-slate-950 text-slate-100 relative overflow-hidden">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="text-xs font-bold tracking-wider uppercase text-cyan-300 bg-cyan-950/70 border border-cyan-800/60 px-3 py-1 rounded-full">
            Simple 3-Step Process
          </span>
          <h2 className="mt-4 text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            How DocuMind AI Works
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-400 leading-relaxed">
            From raw files to deep comprehension and exportable lessons in three frictionless steps.
          </p>
        </div>

        {/* Timeline: Desktop Horizontal / Mobile Vertical */}
        <div className="relative">
          {/* Desktop Connecting Line */}
          <div className="hidden lg:block absolute top-1/2 left-16 right-16 h-0.5 bg-gradient-to-r from-cyan-500/30 via-blue-500/30 to-teal-500/30 -translate-y-8 z-0" />

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8 relative z-10">
            {steps.map((st, idx) => (
              <div
                key={st.step}
                className="bg-slate-900/80 rounded-2xl p-7 border border-slate-800 shadow-xl hover:border-slate-700 transition-all duration-300 flex flex-col justify-between relative group"
              >
                {/* Step indicator circle */}
                <div className="flex items-center justify-between mb-6">
                  <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-cyan-500 to-blue-600 text-white flex items-center justify-center font-extrabold text-sm shadow-lg shadow-cyan-950/50 group-hover:scale-105 transition-transform">
                    {st.step}
                  </div>
                  <span className="text-[11px] font-semibold text-cyan-300 bg-cyan-950/70 border border-cyan-800/60 px-2.5 py-1 rounded-full">
                    {st.badge}
                  </span>
                </div>

                <div className="space-y-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-lg bg-slate-950 border border-slate-800">
                      {st.icon}
                    </div>
                    <h3 className="text-lg font-bold text-slate-100">
                      {st.title}
                    </h3>
                  </div>
                  <p className="text-sm text-slate-400 leading-relaxed">
                    {st.description}
                  </p>
                </div>

                {/* Subtle bottom indicator */}
                <div className="mt-6 pt-4 border-t border-slate-800 text-xs font-medium text-slate-400 flex items-center justify-between">
                  <span>Phase {idx + 1} of 3</span>
                  <span className="text-cyan-400 group-hover:translate-x-1 transition-transform">✓ Ready</span>
                </div>
              </div>
            ))}
          </div>
        </div>

      </div>
    </section>
  );
};

export default HowItWorksSection;
