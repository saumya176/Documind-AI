import { Link } from 'react-router-dom';

const HeroSection = ({ user }) => {
  const scrollToFeatures = () => {
    const el = document.getElementById('features');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <section className="relative overflow-hidden pt-12 pb-24 lg:pt-20 lg:pb-32 bg-slate-950 text-slate-100">
      {/* Decorative ambient background lights */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[380px] bg-gradient-to-tr from-cyan-600/15 via-blue-600/10 to-teal-500/10 rounded-full blur-3xl pointer-events-none -z-10" />
      
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Main Headline & Copy */}
        <div className="text-center max-w-4xl mx-auto">
          {/* Subtle announcement badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-cyan-950/60 border border-cyan-800/60 text-cyan-300 text-xs font-semibold mb-6 shadow-xs animate-fade-in">
            <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
            Next-Gen AI Document Intelligence Platform
          </div>

          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-white tracking-tight leading-[1.12]">
            Turn Your Documents <br className="hidden sm:inline" />
            <span className="bg-gradient-to-r from-cyan-400 via-sky-300 to-blue-400 bg-clip-text text-transparent">
              Into Knowledge.
            </span>
          </h1>

          <p className="mt-6 text-lg sm:text-xl text-slate-400 max-w-2xl mx-auto leading-relaxed font-normal">
            Chat with your documents, compare research, uncover insights, and transform complex content into presentations and narrated video lessons — all in one unified workspace.
          </p>

          {/* CTA Buttons */}
          <div className="mt-9 flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link
              to={user ? "/chat" : "/register"}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-base font-semibold shadow-lg shadow-cyan-950/50 transition-all active:scale-[0.99]"
            >
              {user ? "Open Your Workspace" : "Get Started Free"}
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
              </svg>
            </Link>

            <button
              onClick={scrollToFeatures}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-slate-900 border border-slate-700 hover:border-slate-600 text-slate-200 hover:text-white text-base font-semibold transition-all shadow-xs"
            >
              Explore Features
              <svg className="w-5 h-5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
          </div>

          <div className="mt-5 flex items-center justify-center gap-6 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <svg className="w-4 h-4 text-cyan-400" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
              PDF, DOCX & PPTX Support
            </span>
            <span className="flex items-center gap-1.5">
              <svg className="w-4 h-4 text-cyan-400" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
              Evidence-Grounded RAG
            </span>
            <span className="flex items-center gap-1.5 hidden sm:flex">
              <svg className="w-4 h-4 text-cyan-400" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
              </svg>
              Narrated Video Lessons
            </span>
          </div>
        </div>

        {/* Product Preview Composition */}
        <div className="mt-14 lg:mt-20 relative max-w-5xl mx-auto">
          {/* Main Workspace Frame */}
          <div className="relative rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl overflow-hidden p-2 sm:p-4">
            
            {/* Top Mock Window Bar */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800 bg-slate-950 rounded-t-xl mb-4">
              <div className="flex items-center gap-2">
                <span className="w-3 h-3 rounded-full bg-rose-500/80 inline-block" />
                <span className="w-3 h-3 rounded-full bg-amber-500/80 inline-block" />
                <span className="w-3 h-3 rounded-full bg-emerald-500/80 inline-block" />
                <span className="ml-3 text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                  <svg className="w-3.5 h-3.5 text-cyan-400" fill="currentColor" viewBox="0 0 20 20">
                    <path d="M4 4a2 2 0 012-2h4.586A2 2 0 0112 2.586L15.414 6A2 2 0 0116 7.414V16a2 2 0 01-2 2H6a2 2 0 01-2-2V4z" />
                  </svg>
                  DocuMind Workspace — Financial_Strategy_2026.pdf
                </span>
              </div>
              <div className="flex items-center gap-2 text-[11px] text-cyan-300 bg-cyan-950/70 border border-cyan-800/60 px-2.5 py-0.5 rounded-full font-medium">
                Active Retrieval Engine
              </div>
            </div>

            {/* Grid Composition: Documents + AI Chat + Research + Slides */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
              
              {/* Col 1: Uploaded Document Files (3 cols) */}
              <div className="md:col-span-3 space-y-2.5 bg-slate-950/70 p-3 rounded-xl border border-slate-800">
                <div className="flex items-center justify-between text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">
                  <span>Knowledge Base</span>
                  <span className="px-1.5 py-0.2 bg-cyan-950/80 text-cyan-300 rounded text-[10px]">3 files</span>
                </div>

                {/* Doc Item 1 */}
                <div className="p-2.5 rounded-lg bg-slate-900 border border-cyan-500/40 shadow-xs flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-rose-950/60 border border-rose-800/60 flex items-center justify-center text-rose-400 shrink-0 font-bold text-xs">
                    PDF
                  </div>
                  <div className="overflow-hidden flex-1">
                    <p className="text-xs font-semibold text-slate-100 truncate">Q3_Growth_Report.pdf</p>
                    <p className="text-[10px] text-slate-400">38 pages · Indexed</p>
                  </div>
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                </div>

                {/* Doc Item 2 */}
                <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 hover:border-slate-700 transition-colors flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-blue-950/60 border border-blue-800/60 flex items-center justify-center text-blue-400 shrink-0 font-bold text-xs">
                    DOC
                  </div>
                  <div className="overflow-hidden flex-1">
                    <p className="text-xs font-medium text-slate-200 truncate">Market_Competitors.docx</p>
                    <p className="text-[10px] text-slate-400">14 pages · Indexed</p>
                  </div>
                </div>

                {/* Doc Item 3 */}
                <div className="p-2.5 rounded-lg bg-slate-900/60 border border-slate-800 hover:border-slate-700 transition-colors flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-amber-950/60 border border-amber-800/60 flex items-center justify-center text-amber-400 shrink-0 font-bold text-xs">
                    PPT
                  </div>
                  <div className="overflow-hidden flex-1">
                    <p className="text-xs font-medium text-slate-200 truncate">Board_Presentation.pptx</p>
                    <p className="text-[10px] text-slate-400">22 slides · Ready</p>
                  </div>
                </div>

                {/* Research Mode Quick Trigger */}
                <div className="mt-3 pt-3 border-t border-slate-800">
                  <div className="text-[11px] font-semibold text-cyan-300 flex items-center gap-1.5 mb-1">
                    <svg className="w-3.5 h-3.5 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                    </svg>
                    Multi-Doc Synthesis
                  </div>
                  <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                    <div className="h-full bg-gradient-to-r from-cyan-500 to-blue-500 w-4/5 rounded-full" />
                  </div>
                </div>
              </div>

              {/* Col 2: Interactive AI Chat Preview (5 cols) */}
              <div className="md:col-span-5 flex flex-col justify-between bg-slate-950/80 p-3.5 rounded-xl border border-slate-800">
                <div className="space-y-3">
                  <div className="flex items-center justify-between pb-2 border-b border-slate-800">
                    <div className="flex items-center gap-2">
                      <div className="w-2 h-2 rounded-full bg-cyan-400" />
                      <span className="text-xs font-bold text-slate-100">Grounded Q&A Dialogue</span>
                    </div>
                    <span className="text-[10px] bg-cyan-950/80 border border-cyan-800/60 text-cyan-300 font-semibold px-2 py-0.5 rounded-md">
                      Semantic Search (k=8)
                    </span>
                  </div>

                  {/* User message */}
                  <div className="flex justify-end">
                    <div className="max-w-[85%] bg-cyan-600 text-white rounded-2xl rounded-tr-xs px-3.5 py-2 text-xs font-medium shadow-sm">
                      What are the projected revenue margins for Q4 across the two market segments?
                    </div>
                  </div>

                  {/* AI Assistant grounded response */}
                  <div className="flex justify-start">
                    <div className="max-w-[95%] bg-slate-900 border border-slate-750 rounded-2xl rounded-tl-xs p-3 text-xs text-slate-200 space-y-2 shadow-sm">
                      <div className="flex items-center gap-1.5 text-[11px] font-bold text-cyan-400">
                        <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
                        </svg>
                        DocuMind AI Synthesis:
                      </div>
                      <p className="leading-relaxed">
                        According to Section 4.2 of the report, enterprise tier margins are projected at <strong className="text-cyan-300">34.8%</strong>, while direct retail margins stand at <strong className="text-cyan-300">21.2%</strong>.
                      </p>
                      {/* Citation chips */}
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-cyan-950/70 border border-cyan-800/60 text-cyan-300 px-2 py-0.5 rounded-md">
                          📄 Q3_Growth_Report · Page 14
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] font-semibold bg-slate-800 border border-slate-700 text-slate-300 px-2 py-0.5 rounded-md">
                          📊 Market_Competitors · Page 8
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Mock input bar */}
                <div className="mt-3 pt-2 border-t border-slate-800 flex items-center gap-2">
                  <div className="flex-1 bg-slate-900 border border-slate-800 rounded-xl px-3 py-2 text-xs text-slate-400">
                    Ask any question about your documents...
                  </div>
                  <button className="w-8 h-8 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white flex items-center justify-center shadow-xs">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 12h14M12 5l7 7-7 7" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Col 3: Research Insights & Presentation Preview (4 cols) */}
              <div className="md:col-span-4 space-y-3 flex flex-col">
                
                {/* Compact Research Analytics Card */}
                <div className="bg-slate-950/80 p-3.5 rounded-xl border border-slate-800 shadow-xs flex-1">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-slate-100 flex items-center gap-1.5">
                      <svg className="w-3.5 h-3.5 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                      </svg>
                      Cross-Document Research
                    </span>
                    <span className="text-[10px] font-bold text-emerald-400 bg-emerald-950/70 px-2 py-0.5 rounded-full border border-emerald-800/60">
                      98% Alignment
                    </span>
                  </div>

                  {/* Metrics preview */}
                  <div className="grid grid-cols-2 gap-2 mt-2">
                    <div className="bg-slate-900 p-2 rounded-lg border border-slate-800">
                      <p className="text-[10px] text-slate-400">Common Themes</p>
                      <p className="text-sm font-bold text-cyan-400">5 Found</p>
                    </div>
                    <div className="bg-slate-900 p-2 rounded-lg border border-slate-800">
                      <p className="text-[10px] text-slate-400">Discrepancies</p>
                      <p className="text-sm font-bold text-emerald-400">0 Flagged</p>
                    </div>
                  </div>

                  <p className="text-[11px] text-slate-400 mt-2 leading-relaxed">
                    Synthesized findings validated across 3 source files with zero contradictory statements.
                  </p>
                </div>

                {/* Presentation & Narrated Lesson Preview Card */}
                <div className="bg-slate-950/80 p-3.5 rounded-xl border border-cyan-800/40 shadow-xs">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs font-bold text-cyan-300 flex items-center gap-1.5">
                      <svg className="w-3.5 h-3.5 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.723v6.554a1 1 0 01-1.447.894L15 14M3 8a2 2 0 012-2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V8z" />
                      </svg>
                      AI Lesson &amp; Video Export
                    </span>
                    <span className="text-[10px] font-semibold text-cyan-300 bg-cyan-950/80 px-2 py-0.5 rounded border border-cyan-800/60 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 animate-ping" />
                      MP4 Ready
                    </span>
                  </div>

                  {/* Slide thumbnail preview */}
                  <div className="bg-slate-900 rounded-lg p-2.5 border border-slate-800">
                    <div className="flex items-center justify-between text-[10px] text-slate-400 mb-1">
                      <span className="font-semibold text-slate-200">Slide 1 of 5: Core Growth Factors</span>
                      <span className="text-cyan-400">Interactive</span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden my-1.5">
                      <div className="h-full bg-cyan-500 w-2/5 rounded-full" />
                    </div>
                    <p className="text-[10px] text-slate-400 italic truncate">
                      "In this section, we analyze the shifting market demand..."
                    </p>
                  </div>
                </div>

              </div>

            </div>

          </div>

          {/* Floating Accents */}
          <div className="hidden lg:block absolute -bottom-5 -left-6 bg-slate-900 p-3 rounded-xl border border-slate-800 shadow-xl max-w-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-emerald-950/70 border border-emerald-800/60 text-emerald-400 flex items-center justify-center font-bold text-xs">
                ✓
              </div>
              <div>
                <p className="text-xs font-bold text-slate-100">Factual Grounding</p>
                <p className="text-[10px] text-slate-400">Answers tied strictly to file context</p>
              </div>
            </div>
          </div>

          <div className="hidden lg:block absolute -top-4 -right-6 bg-slate-900 p-3 rounded-xl border border-slate-800 shadow-xl max-w-xs">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-lg bg-cyan-950/70 border border-cyan-800/60 text-cyan-400 flex items-center justify-center font-bold text-xs">
                ⚡
              </div>
              <div>
                <p className="text-xs font-bold text-slate-100">Video Lesson Export</p>
                <p className="text-[10px] text-slate-400">Turn documents into MP4 video lessons</p>
              </div>
            </div>
          </div>

        </div>

      </div>
    </section>
  );
};

export default HeroSection;
