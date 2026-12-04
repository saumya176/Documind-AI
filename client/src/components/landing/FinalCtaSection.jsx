import { Link } from 'react-router-dom';

const FinalCtaSection = ({ user }) => {
  return (
    <section className="py-20 lg:py-24 bg-slate-900 border-t border-slate-800 relative overflow-hidden">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Glow backdrop */}
        <div className="relative rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-slate-950 p-8 sm:p-14 text-center text-white border border-cyan-850/60 shadow-2xl shadow-cyan-950/40 overflow-hidden">
          
          {/* Subtle decorative circles */}
          <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/3 w-96 h-96 bg-cyan-500/10 rounded-full blur-2xl pointer-events-none" />
          <div className="absolute bottom-0 left-0 translate-y-1/2 -translate-x-1/3 w-96 h-96 bg-blue-600/10 rounded-full blur-2xl pointer-events-none" />

          <div className="relative z-10 max-w-2xl mx-auto space-y-6">
            <span className="inline-block text-xs font-bold uppercase tracking-wider bg-cyan-950/80 border border-cyan-800/60 px-3 py-1 rounded-full text-cyan-300 backdrop-blur-xs">
              Instant Setup · No Credit Card Required
            </span>

            <h2 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight leading-tight text-white">
              Ready to understand your documents better?
            </h2>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
              Upload your first document today and experience grounded AI chat, multi-file research comparisons, and narrated presentation lessons with video exports in seconds.
            </p>

            <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link
                to={user ? "/chat" : "/register"}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-8 py-4 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-bold text-base shadow-lg shadow-cyan-950/60 transition-all active:scale-[0.99]"
              >
                Start Exploring
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </Link>
              {!user && (
                <Link
                  to="/login"
                  className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 font-semibold text-base transition-colors border border-slate-700"
                >
                  Sign In to Workspace
                </Link>
              )}
            </div>

            <div className="pt-4 flex items-center justify-center gap-6 text-xs text-slate-400">
              <span>✓ Free to get started</span>
              <span>✓ Supports PDF, DOCX &amp; PPTX</span>
              <span>✓ Private &amp; isolated data</span>
            </div>
          </div>

        </div>

      </div>
    </section>
  );
};

export default FinalCtaSection;
