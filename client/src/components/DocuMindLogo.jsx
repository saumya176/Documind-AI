import { Link } from 'react-router-dom';

const DocuMindLogo = ({ 
  size = 'md', 
  to = '/', 
  variant = 'dark', // default to dark
  showTagline = false,
  className = ''
}) => {
  const iconSizes = {
    sm: 'w-7 h-7',
    md: 'w-9 h-9',
    lg: 'w-11 h-11',
  };

  const textSizes = {
    sm: 'text-lg',
    md: 'text-xl',
    lg: 'text-2xl',
  };

  const content = (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      {/* Document + Brain / Neural node emblem */}
      <div className={`relative ${iconSizes[size] || iconSizes.md} rounded-xl bg-gradient-to-br from-cyan-400 via-cyan-500 to-blue-600 p-0.5 shadow-md shadow-cyan-900/40 flex items-center justify-center shrink-0`}>
        <div className="w-full h-full bg-slate-950 rounded-[10px] flex items-center justify-center relative overflow-hidden">
          {/* Subtle neural glow */}
          <div className="absolute -top-1 -right-1 w-4 h-4 bg-cyan-400/30 rounded-full blur-xs" />
          
          <svg className="w-5/6 h-5/6 text-white" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
            {/* Document sheet contour */}
            <path 
              d="M6 3.5C4.89543 3.5 4 4.39543 4 5.5V18.5C4 19.6046 4.89543 20.5 6 20.5H16C17.1046 20.5 18 19.6046 18 18.5V9L12.5 3.5H6Z" 
              stroke="currentColor" 
              strokeWidth="1.7" 
              strokeLinecap="round" 
              strokeLinejoin="round" 
              className="opacity-75"
            />
            {/* Folded corner */}
            <path 
              d="M12.5 3.5V8C12.5 8.55228 12.9477 9 13.5 9H18" 
              stroke="currentColor" 
              strokeWidth="1.7" 
              strokeLinecap="round" 
              strokeLinejoin="round" 
              className="opacity-75"
            />
            {/* Brain synapse / Spark nodes inside document */}
            <circle cx="9" cy="14" r="1.5" fill="#22d3ee" />
            <circle cx="13" cy="15" r="1.3" fill="#38bdf8" />
            <circle cx="9.5" cy="10" r="1.2" fill="#60a5fa" />
            <path 
              d="M9 14L13 15M9 14L9.5 10" 
              stroke="#67e8f9" 
              strokeWidth="1.3" 
              strokeLinecap="round" 
            />
          </svg>
        </div>
      </div>

      {/* Wordmark */}
      <div className="flex flex-col">
        <span className={`font-bold tracking-tight ${textSizes[size] || textSizes.md} font-sans leading-none text-white`}>
          Docu<span className="text-cyan-400">Mind</span>
          <span className="ml-1.5 text-xs font-semibold px-1.5 py-0.5 rounded-md bg-cyan-950/80 text-cyan-300 border border-cyan-800/60 align-middle">
            AI
          </span>
        </span>
        {showTagline && (
          <span className="text-[10px] tracking-wide font-medium mt-1 text-slate-400">
            Your Documents. Deeper Understanding.
          </span>
        )}
      </div>
    </div>
  );

  if (to) {
    return (
      <Link to={to} className="inline-block transition-transform hover:opacity-95 active:scale-[0.99]">
        {content}
      </Link>
    );
  }

  return content;
};

export default DocuMindLogo;
