/**
 * SlideVisual.jsx
 *
 * Renders the art-directed 16:9 presentation slide canvas by delegating to
 * specialized layout templates in ./slides/SlideTemplates.jsx.
 */

import { useEffect, useRef } from 'react';
import { getSlidePalette } from './slides/slideTheme';
import {
  ArchitectureSlide,
  BeforeAfterSlide,
  BigStatementSlide,
  ComparisonSlide,
  ConceptMapSlide,
  DataChartSlide,
  FlowchartSlide,
  HeroTitleSlide,
  InfographicSlide,
  ProblemSolutionSlide,
  QuizSlide,
  RealWorldExampleSlide,
  SplitVisualSlide,
  StepProcessSlide,
  SummaryRevisionSlide,
  TimelineSlide,
} from './slides/SlideTemplates';

const SLIDE_ANIM_CSS = `
@keyframes editorialSlideIn {
  from { opacity: 0; transform: translateY(12px) scale(0.992); }
  to   { opacity: 1; transform: translateY(0) scale(1); }
}
.slide-enter { animation: editorialSlideIn 0.36s cubic-bezier(.22,.68,0,1.15) both; }
`;

let cssInjected = false;
const injectAnim = () => {
  if (cssInjected || typeof document === 'undefined') return;
  const s = document.createElement('style');
  s.textContent = SLIDE_ANIM_CSS;
  document.head.appendChild(s);
  cssInjected = true;
};

const TEMPLATE_MAP = {
  hero_title: HeroTitleSlide,
  split_visual: SplitVisualSlide,
  big_statement: BigStatementSlide,
  step_process: StepProcessSlide,
  timeline: TimelineSlide,
  comparison: ComparisonSlide,
  before_after: BeforeAfterSlide,
  problem_solution: ProblemSolutionSlide,
  architecture: ArchitectureSlide,
  flowchart: FlowchartSlide,
  infographic: InfographicSlide,
  data_chart: DataChartSlide,
  concept_map: ConceptMapSlide,
  real_world_example: RealWorldExampleSlide,
  summary_revision: SummaryRevisionSlide,
  quiz: QuizSlide,
  // Legacy aliases
  text: SplitVisualSlide,
  key_takeaway: BigStatementSlide,
};

const SlideVisual = ({ slide, slideIndex, isActive, onOpenQuiz, quizCount }) => {
  injectAnim();

  const canvasRef = useRef(null);

  useEffect(() => {
    const el = canvasRef.current;
    if (!el || !isActive) return;
    el.classList.remove('slide-enter');
    void el.offsetWidth;
    el.classList.add('slide-enter');
  }, [slideIndex, isActive]);

  if (!slide) return null;

  const palette = getSlidePalette(slide);
  const Template = TEMPLATE_MAP[slide.visualType] || SplitVisualSlide;

  let content;
  try {
    content = (
      <Template
        slide={slide}
        onOpenQuiz={onOpenQuiz}
        quizCount={quizCount}
      />
    );
  } catch (err) {
    console.error('[SlideVisual] Template error, falling back to SplitVisualSlide:', err);
    content = <SplitVisualSlide slide={slide} />;
  }

  return (
    <div
      className={`relative w-full rounded-2xl overflow-hidden shadow-soft-xl ring-1 ${palette.accent.ring} ${palette.canvasBg} slide-enter`}
      style={{ aspectRatio: '16 / 9' }}
      ref={canvasRef}
      role="region"
      aria-label={`Slide ${slideIndex + 1}: ${slide.title}`}
    >
      {/* Subtle editorial top bar */}
      <div
        className="absolute top-0 left-0 right-0 h-1.5"
        style={{ backgroundColor: palette.accent.primary }}
      />

      {/* Slide number indicator */}
      <div className={`absolute top-3.5 right-5 text-[11px] font-semibold tabular-nums select-none ${palette.dimText}`}>
        {slideIndex + 1}
      </div>

      {/* Layout body */}
      <div className="absolute inset-0 overflow-hidden flex flex-col">
        {content}
      </div>
    </div>
  );
};

export default SlideVisual;
