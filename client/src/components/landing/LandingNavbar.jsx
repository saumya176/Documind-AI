import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import DocuMindLogo from '../DocuMindLogo';

const LandingNavbar = ({ user }) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const navigate = useNavigate();

  const handleScrollTo = (id) => {
    setMobileMenuOpen(false);
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <header className="sticky top-0 z-50 w-full bg-slate-950/85 backdrop-blur-md border-b border-slate-800 transition-colors">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
        {/* Logo */}
        <DocuMindLogo size="md" to="/" />

        {/* Desktop Navigation Links */}
        <nav className="hidden md:flex items-center gap-8">
          <button
            onClick={() => handleScrollTo('features')}
            className="text-sm font-medium text-slate-400 hover:text-cyan-400 transition-colors cursor-pointer"
          >
            Features
          </button>
          <button
            onClick={() => handleScrollTo('how-it-works')}
            className="text-sm font-medium text-slate-400 hover:text-cyan-400 transition-colors cursor-pointer"
          >
            How It Works
          </button>
          <button
            onClick={() => handleScrollTo('preview')}
            className="text-sm font-medium text-slate-400 hover:text-cyan-400 transition-colors cursor-pointer"
          >
            Preview
          </button>
          <button
            onClick={() => handleScrollTo('benefits')}
            className="text-sm font-medium text-slate-400 hover:text-cyan-400 transition-colors cursor-pointer"
          >
            Benefits
          </button>
        </nav>

        {/* Action Buttons */}
        <div className="hidden md:flex items-center gap-3">
          {user ? (
            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-400 hidden lg:inline">
                Signed in as <strong className="text-slate-100">{user.name || user.email}</strong>
              </span>
              <Link
                to="/chat"
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-sm font-semibold shadow-md shadow-cyan-950/50 transition-all"
              >
                Go to Workspace
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14 5l7 7m0 0l-7 7m7-7H3" />
                </svg>
              </Link>
            </div>
          ) : (
            <>
              <Link
                to="/login"
                className="px-4 py-2 rounded-xl text-sm font-semibold text-slate-300 hover:text-white hover:bg-slate-800/60 transition-all"
              >
                Sign In
              </Link>
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white text-sm font-semibold shadow-md shadow-cyan-950/50 transition-all"
              >
                Get Started
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                </svg>
              </Link>
            </>
          )}
        </div>

        {/* Mobile menu button */}
        <div className="flex md:hidden items-center gap-2">
          {user && (
            <Link
              to="/chat"
              className="px-3 py-1.5 rounded-lg bg-cyan-600 text-white text-xs font-semibold"
            >
              Workspace
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-100 hover:bg-slate-800 focus:outline-none"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? (
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            ) : (
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {/* Mobile dropdown */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-slate-800 bg-slate-900 px-4 pt-3 pb-6 space-y-3 shadow-xl">
          <button
            onClick={() => handleScrollTo('features')}
            className="block w-full text-left py-2 text-sm font-medium text-slate-300 hover:text-cyan-400"
          >
            Features
          </button>
          <button
            onClick={() => handleScrollTo('how-it-works')}
            className="block w-full text-left py-2 text-sm font-medium text-slate-300 hover:text-cyan-400"
          >
            How It Works
          </button>
          <button
            onClick={() => handleScrollTo('preview')}
            className="block w-full text-left py-2 text-sm font-medium text-slate-300 hover:text-cyan-400"
          >
            Preview
          </button>
          <button
            onClick={() => handleScrollTo('benefits')}
            className="block w-full text-left py-2 text-sm font-medium text-slate-300 hover:text-cyan-400"
          >
            Benefits
          </button>
          <div className="pt-3 border-t border-slate-800 flex flex-col gap-2">
            {user ? (
              <Link
                to="/chat"
                className="w-full text-center py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-sm font-semibold"
              >
                Go to Workspace
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="w-full text-center py-2.5 rounded-xl border border-slate-700 bg-slate-800 text-slate-100 text-sm font-semibold hover:bg-slate-700"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="w-full text-center py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 text-white text-sm font-semibold hover:from-cyan-400 hover:to-blue-500"
                >
                  Get Started Free
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
};

export default LandingNavbar;
