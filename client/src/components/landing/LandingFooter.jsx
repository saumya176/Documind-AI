import { Link } from 'react-router-dom';
import DocuMindLogo from '../DocuMindLogo';

const LandingFooter = () => {
  const currentYear = new Date().getFullYear();

  const handleScrollTo = (id) => {
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <footer className="bg-slate-950 border-t border-slate-800 pt-16 pb-12 text-slate-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        
        <div className="grid grid-cols-1 md:grid-cols-12 gap-8 lg:gap-12 pb-12 border-b border-slate-800">
          
          {/* Brand & Description (5 cols) */}
          <div className="md:col-span-5 space-y-4">
            <DocuMindLogo size="md" to="/" showTagline={true} />
            <p className="text-sm text-slate-400 leading-relaxed max-w-sm mt-3">
              Transform documents into knowledge. Ask questions about your files, compare multiple documents, generate research analytics, create presentations, and learn through narrated lessons with MP4 video export.
            </p>
            <div className="pt-2 text-xs text-slate-400">
              <span className="font-semibold text-slate-200">DocuMind AI</span> — Intelligent Document Comprehension Platform
            </div>
          </div>

          {/* Navigation Links: Platform (3 cols) */}
          <div className="md:col-span-3 space-y-3">
            <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
              Platform Features
            </h4>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <button
                  onClick={() => handleScrollTo('features')}
                  className="hover:text-cyan-400 transition-colors cursor-pointer text-left"
                >
                  Document Q&amp;A &amp; Citations
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleScrollTo('features')}
                  className="hover:text-cyan-400 transition-colors cursor-pointer text-left"
                >
                  Cross-Document Research
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleScrollTo('features')}
                  className="hover:text-cyan-400 transition-colors cursor-pointer text-left"
                >
                  Presentation Generator
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleScrollTo('features')}
                  className="hover:text-cyan-400 transition-colors cursor-pointer text-left"
                >
                  Video Lessons &amp; Export
                </button>
              </li>
            </ul>
          </div>

          {/* Navigation Links: Workflow & Account (4 cols) */}
          <div className="md:col-span-4 space-y-3">
            <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">
              Quick Links
            </h4>
            <ul className="space-y-2 text-sm text-slate-400">
              <li>
                <button
                  onClick={() => handleScrollTo('how-it-works')}
                  className="hover:text-cyan-400 transition-colors cursor-pointer text-left"
                >
                  How It Works
                </button>
              </li>
              <li>
                <button
                  onClick={() => handleScrollTo('benefits')}
                  className="hover:text-cyan-400 transition-colors cursor-pointer text-left"
                >
                  Benefits &amp; Capabilities
                </button>
              </li>
              <li>
                <Link to="/login" className="hover:text-cyan-400 transition-colors">
                  Sign In to Workspace
                </Link>
              </li>
              <li>
                <Link to="/register" className="hover:text-cyan-400 transition-colors">
                  Create Free Account
                </Link>
              </li>
            </ul>
          </div>

        </div>

        {/* Bottom copyright notice */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
          <p>© {currentYear} DocuMind AI. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <span>Your Documents. Deeper Understanding.</span>
          </div>
        </div>

      </div>
    </footer>
  );
};

export default LandingFooter;
