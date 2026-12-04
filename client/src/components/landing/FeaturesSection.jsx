import { Link } from 'react-router-dom';

const features = [
  {
    id: 'chat',
    title: 'Chat With Documents',
    subtitle: 'Natural language conversations with instant factual answers',
    badge: 'Core Intelligence',
    icon: (
      <svg className="w-6 h-6 text-cyan-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 10h.01M12 10h.01M16 10h.01M9 16H5a2 2 0 01-2-2V6a2 2 0 012-2h14a2 2 0 012 2v8a2 2 0 01-2 2h-5l-5 5v-5z" />
      </svg>
    ),
    points: [
      'Upload supported documents (PDF, DOCX, PPTX) and query them in natural language.',
      'Generate contextual answers strictly grounded in document embeddings.',
      'Pinpoint verifiable page citations and exact text excerpts with one click.',
    ],
    highlight: 'Contextual RAG Retrieval',
    accentColor: 'border-l-4 border-l-cyan-500',
  },
  {
    id: 'research',
    title: 'AI Research & Comparison',
    subtitle: 'Cross-document intelligence and automated synthesis',
    badge: 'Multi-Doc Analysis',
    icon: (
      <svg className="w-6 h-6 text-blue-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
      </svg>
    ),
    points: [
      'Compare multiple documents simultaneously to identify common themes.',
      'Surface contradictions, discrepancies, and critical missing information across files.',
      'Present synthesized research findings with clear evidence labels and verified sources.',
    ],
    highlight: 'Thematic Discrepancy Matrix',
    accentColor: 'border-l-4 border-l-blue-500',
  },
  {
    id: 'presentation',
    title: 'AI Presentation Generator',
    subtitle: 'From dense paragraphs to structured, executive slide decks',
    badge: 'Visual Learning',
    icon: (
      <svg className="w-6 h-6 text-teal-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 12l3-3 3 3 4-4M8 21l4-4 4 4M3 4h18M4 4h16v12a1 1 0 01-1 1H5a1 1 0 01-1-1V4z" />
      </svg>
    ),
    points: [
      'Transform dense research papers and reports into organized, bite-sized slide decks.',
      'Extract key concepts, actionable summaries, real-world examples, and visual aids.',
      'Export complete lesson presentations directly as downloadable MP4 video files.',
    ],
    highlight: 'Automated Slide Architect',
    accentColor: 'border-l-4 border-l-teal-500',
  },
  {
    id: 'narration',
    title: 'Narrated Learning & Video Export',
    subtitle: 'Audio-guided lessons with synchronized real-time text highlight',
    badge: 'Audio & Video AI',
    icon: (
      <svg className="w-6 h-6 text-sky-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 12.728M5.586 15H4a1 1 0 01-1-1v-4a1 1 0 011-1h1.586l4.707-4.707C10.923 3.663 12 4.109 12 5v14c0 .891-1.077 1.337-1.707.707L5.586 15z" />
      </svg>
    ),
    points: [
      'Understand complex material faster through voice-narrated educational walkthroughs.',
      'Real-time text highlighting follows along naturally as the audio lesson plays.',
      'Render slides and voiceover into high-definition MP4 videos with a single click.',
    ],
    highlight: 'MP4 Video Lesson Export',
    accentColor: 'border-l-4 border-l-sky-500',
  },
];

const FeaturesSection = ({ user }) => {
  return (
    <section id="features" className="py-20 lg:py-28 bg-slate-900 border-t border-b border-slate-800 relative">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Section Header */}
        <div className="text-center max-w-3xl mx-auto mb-16">
          <span className="text-xs font-bold tracking-wider uppercase text-cyan-300 bg-cyan-950/70 border border-cyan-800/60 px-3 py-1 rounded-full">
            Powerful Platform Capabilities
          </span>
          <h2 className="mt-4 text-3xl sm:text-4xl font-extrabold text-white tracking-tight">
            Everything You Need to Master Your Documents
          </h2>
          <p className="mt-4 text-base sm:text-lg text-slate-400 leading-relaxed">
            From single-file interrogations to multi-document synthesis, narrated audio decks, and MP4 video generation, DocuMind AI delivers depth without the manual grind.
          </p>
        </div>

        {/* Feature Cards Grid (2x2) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
          {features.map((feat) => (
            <div
              key={feat.id}
              className={`bg-slate-950/70 rounded-2xl p-7 border border-slate-800 shadow-xl hover:border-slate-700 transition-all duration-300 hover:-translate-y-1 ${feat.accentColor} flex flex-col justify-between`}
            >
              <div>
                {/* Card Top: Icon & Badge */}
                <div className="flex items-center justify-between mb-5">
                  <div className="w-12 h-12 rounded-xl bg-slate-900 flex items-center justify-center border border-slate-800 shadow-xs">
                    {feat.icon}
                  </div>
                  <span className="text-xs font-semibold text-cyan-300 bg-cyan-950/70 border border-cyan-800/60 px-3 py-1 rounded-full">
                    {feat.badge}
                  </span>
                </div>

                {/* Title & Subtitle */}
                <h3 className="text-xl font-bold text-slate-100">
                  {feat.title}
                </h3>
                <p className="text-xs sm:text-sm font-medium text-cyan-400 mt-1 mb-4">
                  {feat.subtitle}
                </p>

                {/* Feature Bullet Points */}
                <ul className="space-y-3 mt-4 text-sm text-slate-300">
                  {feat.points.map((pt, idx) => (
                    <li key={idx} className="flex items-start gap-2.5">
                      <span className="w-5 h-5 rounded-full bg-cyan-950/80 text-cyan-400 flex items-center justify-center shrink-0 mt-0.5 text-xs font-bold border border-cyan-800/60">
                        ✓
                      </span>
                      <span className="leading-relaxed">{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Bottom Feature Pill & Link */}
              <div className="mt-7 pt-4 border-t border-slate-800 flex items-center justify-between">
                <span className="text-xs font-medium text-slate-400">
                  Feature: <strong className="text-slate-200">{feat.highlight}</strong>
                </span>
                <Link
                  to={user ? "/chat" : "/register"}
                  className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 inline-flex items-center gap-1 group"
                >
                  Try Now
                  <span className="transition-transform group-hover:translate-x-0.5">→</span>
                </Link>
              </div>
            </div>
          ))}
        </div>

      </div>
    </section>
  );
};

export default FeaturesSection;
