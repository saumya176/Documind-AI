/**
 * slideTheme.js
 *
 * Light-first editorial colour tokens & typography helpers for DocuMind AI
 * presentations, plus selective dark storytelling mode.
 */

export const EDITORIAL_ACCENTS = {
  indigo: {
    name: 'indigo',
    primary: '#4F46E5',
    primarySoft: '#EEF2FF',
    primaryBorder: '#C7D2FE',
    primaryText: '#3730A3',
    secondary: '#0D9488',
    pillBg: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    pillDarkBg: 'bg-indigo-500/20 text-indigo-200 border-indigo-400/30',
    bar: 'bg-indigo-600',
    ring: 'ring-indigo-950/10',
  },
  teal: {
    name: 'teal',
    primary: '#0D9488',
    primarySoft: '#F0FDFA',
    primaryBorder: '#99F6E4',
    primaryText: '#115E59',
    secondary: '#4F46E5',
    pillBg: 'bg-teal-50 text-teal-800 border-teal-200',
    pillDarkBg: 'bg-teal-500/20 text-teal-200 border-teal-400/30',
    bar: 'bg-teal-600',
    ring: 'ring-teal-950/10',
  },
  lavender: {
    name: 'lavender',
    primary: '#7C3AED',
    primarySoft: '#F5F3FF',
    primaryBorder: '#DDD6FE',
    primaryText: '#5B21B6',
    secondary: '#2563EB',
    pillBg: 'bg-violet-50 text-violet-800 border-violet-200',
    pillDarkBg: 'bg-violet-500/20 text-violet-200 border-violet-400/30',
    bar: 'bg-violet-600',
    ring: 'ring-violet-950/10',
  },
  slateBlue: {
    name: 'slateBlue',
    primary: '#2563EB',
    primarySoft: '#EFF6FF',
    primaryBorder: '#BFDBFE',
    primaryText: '#1E40AF',
    secondary: '#0D9488',
    pillBg: 'bg-blue-50 text-blue-800 border-blue-200',
    pillDarkBg: 'bg-blue-500/20 text-blue-200 border-blue-400/30',
    bar: 'bg-blue-600',
    ring: 'ring-blue-950/10',
  },
  amber: {
    name: 'amber',
    primary: '#D97706',
    primarySoft: '#FFFBEB',
    primaryBorder: '#FDE68A',
    primaryText: '#92400E',
    secondary: '#0D9488',
    pillBg: 'bg-amber-50 text-amber-800 border-amber-200',
    pillDarkBg: 'bg-amber-500/20 text-amber-200 border-amber-400/30',
    bar: 'bg-amber-500',
    ring: 'ring-amber-950/10',
  },
  coral: {
    name: 'coral',
    primary: '#E11D48',
    primarySoft: '#FFF1F2',
    primaryBorder: '#FECDD3',
    primaryText: '#9F1239',
    secondary: '#4F46E5',
    pillBg: 'bg-rose-50 text-rose-800 border-rose-200',
    pillDarkBg: 'bg-rose-500/20 text-rose-200 border-rose-400/30',
    bar: 'bg-rose-500',
    ring: 'ring-rose-950/10',
  },
};

export const getSlidePalette = (slide = {}) => {
  const accent = EDITORIAL_ACCENTS[slide.accentTheme] || EDITORIAL_ACCENTS.indigo;
  const isDark = slide.slideTheme === 'dark';

  return {
    isDark,
    accent,
    canvasBg: isDark
      ? 'bg-gradient-to-br from-[#141B2D] via-[#192238] to-[#111827] text-slate-50'
      : 'bg-gradient-to-br from-[#FAF8F5] via-[#FFFFFF] to-[#F4F1EA] text-[#1E2433]',
    cardBg: isDark
      ? 'bg-white/[0.06] border-white/10 text-slate-100'
      : 'bg-white border-[#E5E0D5] text-[#1E2433]',
    subtleBg: isDark
      ? 'bg-white/[0.04] border-white/10'
      : 'bg-[#F6F3EC] border-[#E7E2D8]',
    mutedText: isDark ? 'text-slate-300' : 'text-[#5B6478]',
    dimText: isDark ? 'text-slate-400' : 'text-[#848D9F]',
    headingFont: { fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif" },
    editorialSerif: { fontFamily: "'Newsreader', Georgia, serif" },
  };
};

export const LAYOUT_LABELS = {
  hero_title: 'Cover & Big Picture',
  split_visual: 'Concept & Visual',
  big_statement: 'Key Insight',
  step_process: 'Step-by-Step',
  timeline: 'Timeline',
  comparison: 'Comparison',
  before_after: 'Before & After',
  problem_solution: 'Problem & Solution',
  architecture: 'Architecture',
  flowchart: 'Process Flow',
  infographic: 'Infographic',
  data_chart: 'Data & Metrics',
  concept_map: 'Concept Map',
  real_world_example: 'Analogy & Example',
  summary_revision: 'Summary & Revision',
  quiz: 'Knowledge Check',
  text: 'Concept & Visual',
  key_takeaway: 'Key Insight',
};
