import { useState } from 'react';

const ProductPreviewSection = () => {
  const [activeTab, setActiveTab] = useState('chat'); // 'chat' | 'research' | 'lesson'

  return (
    <section id="preview" className="py-20 lg:py-28 bg-slate-900 border-t border-b border-slate-800 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-14">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-950/70 border border-cyan-800/60 text-cyan-300 text-xs font-semibold mb-3">
            <span className="w-1.5 h-1.5 rounded-full bg-cyan-400" />
            Interactive Experience
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Explore the DocuMind AI Dashboard
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-400">
            See how the unified interface seamlessly combines Q&A search, deep research synthesis, and MP4 lesson generation.
          </p>

          {/* Interactive Mode Switcher Tabs */}
          <div className="mt-8 inline-flex p-1 rounded-2xl bg-slate-950 border border-slate-800 shadow-xl">
            <button
              onClick={() => setActiveTab('chat')}
              className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'chat'
                  ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-950/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              💬 Document Chat & Citations
            </button>
            <button
              onClick={() => setActiveTab('research')}
              className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'research'
                  ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-950/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              🔬 Research Comparison Matrix
            </button>
            <button
              onClick={() => setActiveTab('lesson')}
              className={`px-5 py-2.5 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                activeTab === 'lesson'
                  ? 'bg-gradient-to-r from-cyan-500 to-blue-600 text-white shadow-md shadow-cyan-950/40'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              🎙️ Narrated Slides & Video Export
            </button>
          </div>
        </div>

        {/* Dashboard Shell Frame */}
        <div className="bg-slate-950 rounded-3xl border border-slate-800 shadow-2xl overflow-hidden">
          
          {/* Top Bar of the Mock Dashboard */}
          <div className="bg-slate-900 border-b border-slate-800 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="w-3 h-3 rounded-full bg-rose-500/80" />
              <span className="w-3 h-3 rounded-full bg-amber-500/80" />
              <span className="w-3 h-3 rounded-full bg-emerald-500/80" />
              <div className="h-4 w-px bg-slate-800 mx-1" />
              <span className="text-xs font-bold text-slate-200">
                DocuMind AI Workspace
              </span>
              <span className="text-[10px] font-medium bg-cyan-950/80 text-cyan-300 px-2 py-0.5 rounded-md border border-cyan-800/60">
                Sample Demo Dataset · Interactive Preview
              </span>
            </div>

            <div className="flex items-center gap-3 text-xs text-slate-400">
              <span className="flex items-center gap-1.5 font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                Gemini RAG Engine Online
              </span>
            </div>
          </div>

          {/* Main Dashboard Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[500px]">
            
            {/* Left Column: Document List (3 cols) */}
            <div className="lg:col-span-3 border-r border-slate-800 bg-slate-950/90 p-4 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                  Indexed Files
                </h4>
                <span className="text-[10px] font-bold text-cyan-300 bg-cyan-950/80 border border-cyan-800/60 px-2 py-0.5 rounded-md">
                  3 Documents
                </span>
              </div>

              {/* Sample Document List */}
              <div className="space-y-2">
                <div className="p-3 rounded-xl bg-slate-900 border border-cyan-500/40 shadow-xs">
                  <div className="flex items-start gap-2.5">
                    <span className="p-1.5 rounded-md bg-rose-950/60 text-rose-400 text-xs font-bold shrink-0 border border-rose-850">
                      PDF
                    </span>
                    <div className="overflow-hidden flex-1">
                      <p className="text-xs font-bold text-slate-100 truncate">Clinical_Trial_Phase3.pdf</p>
                      <p className="text-[10px] text-slate-400">54 pages · 142 chunks</p>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[10px]">
                    <span className="text-emerald-400 font-semibold">100% Embedded</span>
                    <span className="text-slate-400">Ready for Q&A</span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 hover:border-slate-700 transition-colors">
                  <div className="flex items-start gap-2.5">
                    <span className="p-1.5 rounded-md bg-blue-950/60 text-blue-400 text-xs font-bold shrink-0 border border-blue-850">
                      DOC
                    </span>
                    <div className="overflow-hidden flex-1">
                      <p className="text-xs font-medium text-slate-200 truncate">Competitor_Efficacy_Study.docx</p>
                      <p className="text-[10px] text-slate-400">28 pages · 86 chunks</p>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[10px]">
                    <span className="text-emerald-400 font-semibold">100% Embedded</span>
                    <span className="text-slate-400">Ready</span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 hover:border-slate-700 transition-colors">
                  <div className="flex items-start gap-2.5">
                    <span className="p-1.5 rounded-md bg-amber-950/60 text-amber-400 text-xs font-bold shrink-0 border border-amber-850">
                      PPT
                    </span>
                    <div className="overflow-hidden flex-1">
                      <p className="text-xs font-medium text-slate-200 truncate">Scientific_Advisory_Deck.pptx</p>
                      <p className="text-[10px] text-slate-400">36 slides · 95 chunks</p>
                    </div>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[10px]">
                    <span className="text-emerald-400 font-semibold">100% Embedded</span>
                    <span className="text-slate-400">Ready</span>
                  </div>
                </div>
              </div>

              {/* Small Analytics Widget */}
              <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-slate-200">Analytics &amp; Coverage</span>
                  <span className="text-[10px] font-bold text-cyan-400">99.2%</span>
                </div>
                {/* Visual bar chart */}
                <div className="space-y-1.5 mt-2">
                  <div>
                    <div className="flex justify-between text-[9px] text-slate-400">
                      <span>Retrieval Relevance</span>
                      <span>96%</span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-cyan-500 w-[96%]" />
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[9px] text-slate-400">
                      <span>Citation Accuracy</span>
                      <span>99%</span>
                    </div>
                    <div className="h-1.5 w-full bg-slate-800 rounded-full overflow-hidden">
                      <div className="h-full bg-blue-500 w-[99%]" />
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Center/Right Dynamic Tab Content (9 cols) */}
            <div className="lg:col-span-9 p-6 flex flex-col justify-between bg-slate-900/60">
              
              {/* TAB 1: Chat Mode View */}
              {activeTab === 'chat' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                    <div>
                      <h3 className="text-sm font-bold text-slate-100">
                        Q&amp;A Thread: Efficacy &amp; Secondary Endpoints
                      </h3>
                      <p className="text-xs text-slate-400">
                        Grounded in 3 documents · Query top-k: 8 vectors
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-cyan-300 bg-cyan-950/70 border border-cyan-800/60 px-2.5 py-1 rounded-lg">
                      Grounded Answer Mode
                    </span>
                  </div>

                  {/* Chat messages */}
                  <div className="space-y-3 pt-2">
                    {/* User message */}
                    <div className="flex justify-end">
                      <div className="max-w-xl bg-cyan-600 text-white rounded-2xl rounded-tr-xs px-4 py-3 text-sm shadow-xs">
                        How do the adverse event rates in the Phase 3 trial compare to the competitor's published study?
                      </div>
                    </div>

                    {/* Assistant answer */}
                    <div className="flex justify-start">
                      <div className="max-w-2xl bg-slate-950 border border-slate-800 rounded-2xl rounded-tl-xs p-4 text-sm text-slate-200 space-y-3 shadow-xs">
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-bold text-cyan-400 flex items-center gap-1.5">
                            <span className="w-2 h-2 rounded-full bg-cyan-400" />
                            DocuMind Grounded Intelligence
                          </span>
                          <span className="text-[10px] text-emerald-400 bg-emerald-950/70 px-2 py-0.5 rounded font-semibold border border-emerald-800/60">
                            Confidence: 97.4%
                          </span>
                        </div>

                        <p className="leading-relaxed text-xs sm:text-sm text-slate-300">
                          In the <strong>Phase 3 Clinical Trial</strong> (Page 31), the overall severe adverse event rate was recorded at <strong className="text-cyan-300">3.2%</strong> (14 out of 438 patients). In contrast, the <strong>Competitor Efficacy Study</strong> (Page 19) reported an adverse event incidence of <strong className="text-cyan-300">5.8%</strong> for their equivalent cohort.
                        </p>

                        {/* Citation Badges */}
                        <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-slate-400">Grounded Citations:</span>
                          <span className="inline-flex items-center gap-1 text-xs font-medium bg-cyan-950/70 border border-cyan-800/60 text-cyan-300 px-2.5 py-1 rounded-lg">
                            📄 Clinical_Trial_Phase3.pdf — <strong>Page 31, Table 4</strong>
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-medium bg-slate-900 border border-slate-700 text-slate-300 px-2.5 py-1 rounded-lg">
                            📄 Competitor_Efficacy_Study.docx — <strong>Page 19, Paragraph 2</strong>
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Input row preview */}
                  <div className="pt-6 border-t border-slate-800 flex items-center gap-3">
                    <input
                      type="text"
                      readOnly
                      value="Ask a question about your files, methodology, or numbers..."
                      className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-4 py-2.5 text-xs sm:text-sm text-slate-500 cursor-not-allowed"
                    />
                    <button className="px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-blue-600 text-white rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 shadow-xs">
                      <span>Send</span>
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                      </svg>
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 2: Research Mode View */}
              {activeTab === 'research' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                    <div>
                      <h3 className="text-sm font-bold text-slate-100">
                        Automated Cross-Document Synthesis
                      </h3>
                      <p className="text-xs text-slate-400">
                        Comparing: Clinical_Trial_Phase3.pdf vs Competitor_Efficacy_Study.docx
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-cyan-300 bg-cyan-950/70 border border-cyan-800/60 px-2.5 py-1 rounded-lg">
                      Research Engine Active
                    </span>
                  </div>

                  {/* Synthesis Cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                    {/* Common Themes */}
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="w-6 h-6 rounded-md bg-emerald-950/70 text-emerald-400 border border-emerald-800/60 flex items-center justify-center text-xs font-bold">
                          ✓
                        </span>
                        <h4 className="text-xs font-bold text-slate-100">Validated Agreements</h4>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Both studies agree that secondary biomarker suppression begins within 72 hours of initial administration with standard dosing schedules.
                      </p>
                    </div>

                    {/* Discrepancies */}
                    <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                      <div className="flex items-center gap-2 mb-2">
                        <span className="w-6 h-6 rounded-md bg-amber-950/70 text-amber-400 border border-amber-800/60 flex items-center justify-center text-xs font-bold">
                          ⚠
                        </span>
                        <h4 className="text-xs font-bold text-slate-100">Critical Discrepancies</h4>
                      </div>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Competitor study claims 12-month retention of 88%, whereas Phase 3 trial data observes a plateau at 76% under identical dietary conditions.
                      </p>
                    </div>
                  </div>

                  {/* Evidence Matrix */}
                  <div className="bg-slate-950 border border-slate-800 rounded-xl p-4">
                    <h4 className="text-xs font-bold text-slate-100 mb-2">Evidence Grounding Scores</h4>
                    <div className="grid grid-cols-3 gap-3 text-center">
                      <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                        <p className="text-[10px] text-slate-400">Methodology Match</p>
                        <p className="text-base font-extrabold text-cyan-400">92%</p>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                        <p className="text-[10px] text-slate-400">Statistical Significance</p>
                        <p className="text-base font-extrabold text-blue-400">p &lt; 0.001</p>
                      </div>
                      <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                        <p className="text-[10px] text-slate-400">Citation Support</p>
                        <p className="text-base font-extrabold text-teal-400">18 Sources</p>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* TAB 3: Lesson & Slide Presentation View */}
              {activeTab === 'lesson' && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between pb-3 border-b border-slate-800">
                    <div>
                      <h3 className="text-sm font-bold text-slate-100">
                        Generated Presentation: Key Clinical Takeaways
                      </h3>
                      <p className="text-xs text-slate-400">
                        5 Interactive Slides with Voice Narration &amp; MP4 Video Export
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-1.5 text-xs font-bold text-cyan-300 bg-cyan-950/70 px-3 py-1 rounded-full border border-cyan-800/60">
                        <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
                        Audio Narration &amp; Video Export Active
                      </span>
                    </div>
                  </div>

                  {/* Main Slide Canvas Preview */}
                  <div className="bg-slate-950 text-white rounded-2xl p-6 border border-slate-800 shadow-xl relative overflow-hidden">
                    <div className="flex justify-between items-center text-xs text-slate-400 mb-4">
                      <span>Slide 2 of 5 · Primary Findings</span>
                      <span className="px-2 py-0.5 rounded bg-slate-900 font-mono text-cyan-300 border border-slate-800">00:45 / 02:30</span>
                    </div>

                    <h4 className="text-xl font-extrabold tracking-tight mb-2 text-white">
                      Patient Response Rate Exceeds Benchmark by 18%
                    </h4>
                    
                    {/* Synchronized speech highlighting simulation */}
                    <p className="text-sm leading-relaxed text-slate-300 mt-3">
                      <span className="bg-cyan-950/80 text-cyan-300 px-1.5 py-0.5 rounded font-medium border border-cyan-800/60">
                        The primary cohort demonstrated sustained efficacy over a 24-week observation window,
                      </span>{' '}
                      outperforming both previous historical controls and competitive treatment regimens.
                    </p>

                    {/* Visual diagram representation */}
                    <div className="mt-5 grid grid-cols-2 gap-3 pt-3 border-t border-slate-800">
                      <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                        <span className="text-[10px] text-slate-400">Observed Response</span>
                        <p className="text-lg font-bold text-cyan-400">84.2%</p>
                      </div>
                      <div className="bg-slate-900 p-2.5 rounded-lg border border-slate-800">
                        <span className="text-[10px] text-slate-400">Control Baseline</span>
                        <p className="text-lg font-bold text-slate-400">66.1%</p>
                      </div>
                    </div>
                  </div>

                  {/* Slide Thumbnails strip */}
                  <div className="grid grid-cols-5 gap-2 pt-2">
                    {['Overview', 'Primary Findings', 'Dosage Curve', 'Safety Profile', 'Summary'].map((title, i) => (
                      <div
                        key={i}
                        className={`p-2 rounded-lg border text-center transition-all cursor-pointer ${
                          i === 1
                            ? 'border-cyan-500 bg-cyan-950/40 text-cyan-300 font-bold'
                            : 'border-slate-800 bg-slate-950 text-slate-400 hover:border-slate-700'
                        }`}
                      >
                        <p className="text-[9px] uppercase tracking-wider">Slide {i + 1}</p>
                        <p className="text-[10px] truncate mt-0.5">{title}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>

          </div>

        </div>

      </div>
    </section>
  );
};

export default ProductPreviewSection;
