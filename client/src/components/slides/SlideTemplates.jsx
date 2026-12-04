/**
 * SlideTemplates.jsx
 *
 * 16 art-directed, reusable editorial slide layout templates for DocuMind AI.
 * Light-first aesthetic (warm whites, soft off-whites, muted indigo/teal/lavender),
 * selective dark storytelling support, zero text overflow inside the 16:9 stage.
 */

import React from 'react';
import {
  ArchitectureDiagram,
  ConceptMapDiagram,
  DataChartVisual,
  EditorialIllustration,
  FlowchartDiagram,
} from './DiagramRenderer';
import { getSlidePalette, LAYOUT_LABELS } from './slideTheme';

// ─── Shared Slide Chrome ──────────────────────────────────────────────────────

const SlideHeader = ({ slide, palette }) => {
  const pillClass = palette.isDark ? palette.accent.pillDarkBg : palette.accent.pillBg;
  const label = slide.sectionTag || LAYOUT_LABELS[slide.visualType] || 'Lesson';

  return (
    <div className="shrink-0 mb-3">
      <div className="flex items-center justify-between gap-3 mb-1.5">
        <span className={`inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full border ${pillClass}`}>
          <span
            className="w-1.5 h-1.5 rounded-full"
            style={{ backgroundColor: palette.accent.primary }}
          />
          {label}
        </span>

        {slide.formulaOrMetric && (
          <span className={`text-[11px] font-mono px-2.5 py-0.5 rounded-md border truncate max-w-[260px] ${palette.subtleBg} ${palette.mutedText}`}>
            {slide.formulaOrMetric}
          </span>
        )}
      </div>

      <h2
        className="text-xl md:text-2xl font-extrabold leading-tight tracking-tight line-clamp-2"
        style={palette.headingFont}
      >
        {slide.title}
      </h2>

      {slide.subtitle && (
        <p className={`text-xs md:text-sm mt-1 leading-snug line-clamp-1 ${palette.mutedText}`}>
          {slide.subtitle}
        </p>
      )}
    </div>
  );
};

const SlideFooter = ({ slide, palette }) => {
  const terms = (slide.keyTerms || []).slice(0, 3);
  const pages = slide.sourcePages || [];

  return (
    <div className={`mt-auto pt-2.5 border-t flex items-center justify-between gap-3 shrink-0 ${palette.isDark ? 'border-white/10' : 'border-black/[0.06]'}`}>
      <div className="flex items-center gap-1.5 flex-wrap min-w-0">
        {terms.map((t, i) => (
          <span
            key={i}
            title={t.simpleDefinition}
            className={`text-[10px] px-2 py-0.5 rounded-md border font-semibold truncate max-w-[180px] ${palette.subtleBg} ${palette.mutedText}`}
          >
            {t.term}
          </span>
        ))}
        {slide.analogy && (
          <span className="text-[10px] px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-medium">
            Includes Analogy
          </span>
        )}
      </div>

      {pages.length > 0 && (
        <span className={`text-[10px] font-medium shrink-0 ${palette.dimText}`}>
          Source: p. {pages.join(', ')}
        </span>
      )}
    </div>
  );
};

// ─── 1. HERO TITLE ────────────────────────────────────────────────────────────
export const HeroTitleSlide = ({ slide }) => {
  const p = getSlidePalette(slide);
  const highlights = slide.visualSpec?.highlights || slide.bullets?.slice(0, 3) || [];

  return (
    <div className="flex h-full p-7 md:p-10 gap-6 items-center">
      <div className="flex-1 flex flex-col justify-center min-w-0">
        <div className="flex items-center gap-2 mb-3">
          <span className={`text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border ${p.isDark ? p.accent.pillDarkBg : p.accent.pillBg}`}>
            {slide.visualSpec?.estimatedReadTime || slide.sectionTag || 'Guided Presentation'}
          </span>
        </div>

        <h1
          className="text-2xl md:text-4xl font-extrabold leading-[1.12] tracking-tight mb-3 line-clamp-3"
          style={p.headingFont}
        >
          {slide.title}
        </h1>

        {slide.subtitle && (
          <p className={`text-sm md:text-base leading-relaxed mb-5 line-clamp-2 ${p.mutedText}`}>
            {slide.subtitle}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {highlights.slice(0, 3).map((item, i) => (
            <span
              key={i}
              className={`text-xs font-medium px-3 py-1.5 rounded-xl border ${p.cardBg}`}
            >
              {item}
            </span>
          ))}
        </div>
      </div>

      <div className={`hidden sm:flex w-56 md:w-64 h-56 md:h-64 rounded-3xl border p-5 flex-col items-center justify-center shrink-0 ${p.cardBg}`}>
        <EditorialIllustration
          motif={slide.visualSpec?.illustrationMotif || 'knowledge_layers'}
          accent={p.accent}
          isDark={p.isDark}
        />
        <p className={`text-[11px] text-center mt-3 font-medium line-clamp-2 ${p.mutedText}`}>
          {slide.caption || 'From foundational intuition to mastery'}
        </p>
      </div>
    </div>
  );
};

// ─── 2. SPLIT VISUAL ──────────────────────────────────────────────────────────
export const SplitVisualSlide = ({ slide }) => {
  const p = getSlidePalette(slide);
  const spec = slide.visualSpec || {};

  return (
    <div className="flex flex-col h-full p-6 md:p-8">
      <SlideHeader slide={slide} palette={p} />

      <div className="flex-1 grid grid-cols-12 gap-5 items-stretch min-h-0">
        {/* Left: Crisp explanation */}
        <div className="col-span-7 flex flex-col justify-center space-y-2.5 min-w-0">
          {(slide.bullets || []).slice(0, 4).map((b, i) => (
            <div key={i} className="flex items-start gap-2.5">
              <span
                className="w-5 h-5 rounded-full text-[10px] font-bold text-white flex items-center justify-center shrink-0 mt-0.5"
                style={{ backgroundColor: p.accent.primary }}
              >
                {i + 1}
              </span>
              <p className="text-xs md:text-sm leading-snug line-clamp-3">{b}</p>
            </div>
          ))}
        </div>

        {/* Right: Visual focal panel */}
        <div className={`col-span-5 rounded-2xl border p-4 flex flex-col justify-between min-h-0 ${p.cardBg}`}>
          <EditorialIllustration
            motif={spec.illustrationMotif || 'neural_bridge'}
            accent={p.accent}
            isDark={p.isDark}
          />
          <div className={`rounded-xl p-3 border mt-2 ${p.subtleBg}`}>
            <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: p.accent.primary }}>
              {spec.calloutTitle || (slide.analogy ? 'Everyday Analogy' : 'Key Insight')}
            </p>
            <p className={`text-xs leading-snug line-clamp-3 ${p.mutedText}`}>
              {spec.calloutText || slide.analogy || slide.takeaway || slide.caption}
            </p>
          </div>
        </div>
      </div>

      <SlideFooter slide={slide} palette={p} />
    </div>
  );
};

// ─── 3. BIG STATEMENT ─────────────────────────────────────────────────────────
export const BigStatementSlide = ({ slide }) => {
  const p = getSlidePalette(slide);
  const statement = slide.visualSpec?.statement || slide.takeaway || slide.caption || slide.title;
  const supporting = slide.visualSpec?.supportingContext || slide.bullets?.slice(0, 2).join(' · ');

  return (
    <div className="flex flex-col h-full p-7 md:p-10 justify-between">
      <div className="flex items-center justify-between">
        <span className={`text-[10px] font-bold uppercase tracking-widest px-3 py-1 rounded-full border ${p.isDark ? p.accent.pillDarkBg : p.accent.pillBg}`}>
          {slide.sectionTag || 'Core Insight'}
        </span>
        {slide.sourcePages?.length > 0 && (
          <span className={`text-[10px] font-medium ${p.dimText}`}>
            Source: p. {slide.sourcePages.join(', ')}
          </span>
        )}
      </div>

      <div className="my-auto max-w-2xl">
        <div className="w-12 h-1 rounded-full mb-4" style={{ backgroundColor: p.accent.primary }} />
        <p
          className="text-xl md:text-3xl font-semibold leading-snug tracking-tight mb-4"
          style={p.editorialSerif}
        >
          “{statement}”
        </p>
        {supporting && (
          <p className={`text-xs md:text-sm leading-relaxed line-clamp-3 ${p.mutedText}`}>
            {supporting}
          </p>
        )}
      </div>

      <div className={`rounded-xl px-4 py-2.5 border flex items-center justify-between text-xs ${p.cardBg}`}>
        <span className="font-semibold" style={{ color: p.accent.primary }}>
          Why it matters:
        </span>
        <span className={`truncate ml-3 ${p.mutedText}`}>{slide.subtitle || slide.title}</span>
      </div>
    </div>
  );
};

// ─── 4. STEP-BY-STEP PROCESS ──────────────────────────────────────────────────
export const StepProcessSlide = ({ slide }) => {
  const p = getSlidePalette(slide);
  const steps = (slide.visualSpec?.steps || []).slice(0, 5);

  return (
    <div className="flex flex-col h-full p-6 md:p-8">
      <SlideHeader slide={slide} palette={p} />

      <div className="flex-1 flex items-center min-h-0">
        <div className="grid gap-3 w-full" style={{ gridTemplateColumns: `repeat(${Math.max(1, steps.length)}, minmax(0, 1fr))` }}>
          {steps.map((st, idx) => (
            <div key={idx} className={`rounded-2xl border p-3.5 flex flex-col justify-between relative ${p.cardBg}`}>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span
                    className="w-6 h-6 rounded-full text-xs font-extrabold text-white flex items-center justify-center"
                    style={{ backgroundColor: p.accent.primary }}
                  >
                    {st.stepNumber || idx + 1}
                  </span>
                  <span className={`text-[9px] font-bold uppercase px-1.5 py-0.5 rounded ${p.subtleBg} ${p.mutedText}`}>
                    {st.stateTag || `Step ${idx + 1}`}
                  </span>
                </div>
                <h3 className="text-xs md:text-sm font-bold leading-snug mb-1.5 line-clamp-2">
                  {st.label}
                </h3>
                <p className={`text-[11px] leading-snug line-clamp-4 ${p.mutedText}`}>
                  {st.detail}
                </p>
              </div>
              {idx < steps.length - 1 && (
                <div className="hidden md:block text-[10px] font-bold mt-2 text-right" style={{ color: p.accent.primary }}>
                  Next →
                </div>
              )}
            </div>
          ))}
        </div>
      </div>

      <SlideFooter slide={slide} palette={p} />
    </div>
  );
};

// ─── 5. TIMELINE ──────────────────────────────────────────────────────────────
export const TimelineSlide = ({ slide }) => {
  const p = getSlidePalette(slide);
  const events = (slide.visualSpec?.events || []).slice(0, 5);
  const isHorizontal = slide.visualSpec?.orientation !== 'vertical' && events.length <= 4;

  return (
    <div className="flex flex-col h-full p-6 md:p-8">
      <SlideHeader slide={slide} palette={p} />

      {isHorizontal ? (
        <div className="flex-1 flex flex-col justify-center min-h-0">
          <div className="relative">
            <div
              className="absolute top-4 left-6 right-6 h-0.5 opacity-30"
              style={{ backgroundColor: p.accent.primary }}
            />
            <div className="grid gap-3 relative" style={{ gridTemplateColumns: `repeat(${Math.max(1, events.length)}, minmax(0, 1fr))` }}>
              {events.map((ev, i) => (
                <div key={i} className="flex flex-col items-start">
                  <div
                    className="w-8 h-8 rounded-full text-white text-xs font-bold flex items-center justify-center mb-2.5 shadow-sm z-10"
                    style={{ backgroundColor: p.accent.primary }}
                  >
                    {i + 1}
                  </div>
                  <div className={`rounded-2xl border p-3 w-full ${p.cardBg}`}>
                    <span className="text-[10px] font-bold uppercase tracking-wide" style={{ color: p.accent.primary }}>
                      {ev.marker}
                    </span>
                    <h4 className="text-xs font-bold mt-0.5 mb-1 line-clamp-2">{ev.title}</h4>
                    <p className={`text-[11px] leading-snug line-clamp-3 ${p.mutedText}`}>
                      {ev.description}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="flex-1 flex flex-col justify-center space-y-2 pl-4 relative min-h-0">
          <div
            className="absolute left-[23px] top-3 bottom-3 w-0.5 opacity-30"
            style={{ backgroundColor: p.accent.primary }}
          />
          {events.map((ev, i) => (
            <div key={i} className="flex items-start gap-3 relative">
              <span
                className="w-4 h-4 rounded-full text-[9px] font-bold text-white flex items-center justify-center shrink-0 mt-1.5 z-10"
                style={{ backgroundColor: p.accent.primary }}
              >
                {i + 1}
              </span>
              <div className={`flex-1 rounded-xl border px-3.5 py-2 flex items-baseline gap-2 ${p.cardBg}`}>
                <span className="text-[10px] font-bold uppercase shrink-0" style={{ color: p.accent.primary }}>
                  {ev.marker}:
                </span>
                <span className="text-xs font-bold shrink-0">{ev.title}</span>
                <span className={`text-xs truncate ${p.mutedText}`}>— {ev.description}</span>
              </div>
            </div>
          ))}
        </div>
      )}

      <SlideFooter slide={slide} palette={p} />
    </div>
  );
};

// ─── 6. COMPARISON ────────────────────────────────────────────────────────────
export const ComparisonSlide = ({ slide }) => {
  const p = getSlidePalette(slide);
  const spec = slide.visualSpec || {};
  const rows = (spec.rows || []).slice(0, 4);

  return (
    <div className="flex flex-col h-full p-6 md:p-8">
      <SlideHeader slide={slide} palette={p} />

      <div className={`flex-1 rounded-2xl border overflow-hidden flex flex-col min-h-0 ${p.cardBg}`}>
        {/* Table header */}
        <div className={`grid grid-cols-12 text-xs font-bold uppercase tracking-wider px-4 py-2.5 border-b ${p.subtleBg}`}>
          <div className={`col-span-3 ${p.mutedText}`}>Dimension</div>
          <div className="col-span-4 text-indigo-700">{spec.leftTitle || 'Approach A'}</div>
          <div className="col-span-5 text-teal-700">{spec.rightTitle || 'Approach B'}</div>
        </div>

        {/* Rows */}
        <div className="flex-1 divide-y divide-black/[0.05] flex flex-col justify-evenly">
          {rows.map((row, idx) => (
            <div key={idx} className="grid grid-cols-12 gap-3 px-4 py-2 items-center text-xs">
              <div className="col-span-3 font-bold line-clamp-2">{row.criterion}</div>
              <div className={`col-span-4 leading-snug line-clamp-2 ${p.mutedText}`}>{row.leftValue}</div>
              <div className="col-span-5 leading-snug font-medium line-clamp-2">{row.rightValue}</div>
            </div>
          ))}
        </div>
      </div>

      <SlideFooter slide={slide} palette={p} />
    </div>
  );
};

// ─── 7. BEFORE & AFTER ────────────────────────────────────────────────────────
export const BeforeAfterSlide = ({ slide }) => {
  const p = getSlidePalette(slide);
  const spec = slide.visualSpec || {};

  return (
    <div className="flex flex-col h-full p-6 md:p-8">
      <SlideHeader slide={slide} palette={p} />

      <div className="flex-1 grid grid-cols-11 gap-3 items-stretch min-h-0">
        <div className={`col-span-5 rounded-2xl border p-4 flex flex-col justify-center ${p.subtleBg}`}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 mb-2">
            {spec.beforeTitle || 'Before'}
          </span>
          <ul className="space-y-2">
            {(spec.beforePoints || []).slice(0, 4).map((pt, i) => (
              <li key={i} className={`text-xs leading-snug flex gap-2 ${p.mutedText}`}>
                <span className="text-rose-500 font-bold shrink-0">✕</span>
                <span className="line-clamp-2">{pt}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="col-span-1 flex flex-col items-center justify-center">
          <div
            className="w-8 h-8 rounded-full text-white flex items-center justify-center font-bold text-sm shadow-sm"
            style={{ backgroundColor: p.accent.primary }}
          >
            →
          </div>
          <span className={`text-[9px] font-bold uppercase mt-1 text-center ${p.dimText}`}>
            {spec.transformationLabel || 'Shift'}
          </span>
        </div>

        <div className={`col-span-5 rounded-2xl border p-4 flex flex-col justify-center ${p.cardBg}`} style={{ borderColor: p.accent.primaryBorder }}>
          <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700 mb-2">
            {spec.afterTitle || 'After'}
          </span>
          <ul className="space-y-2">
            {(spec.afterPoints || []).slice(0, 4).map((pt, i) => (
              <li key={i} className="text-xs leading-snug flex gap-2 font-medium">
                <span className="text-teal-600 font-bold shrink-0">✓</span>
                <span className="line-clamp-2">{pt}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <SlideFooter slide={slide} palette={p} />
    </div>
  );
};

// ─── 8. PROBLEM & SOLUTION ────────────────────────────────────────────────────
export const ProblemSolutionSlide = ({ slide }) => {
  const p = getSlidePalette(slide);
  const spec = slide.visualSpec || {};

  return (
    <div className="flex flex-col h-full p-6 md:p-8">
      <SlideHeader slide={slide} palette={p} />

      <div className="flex-1 grid grid-cols-2 gap-4 min-h-0">
        <div className="rounded-2xl border border-rose-200 bg-rose-50/70 p-4 flex flex-col justify-center">
          <span className="text-[10px] font-bold uppercase tracking-wider text-rose-700 mb-2">
            The Problem — {spec.problemTitle || 'Challenge'}
          </span>
          <ul className="space-y-2">
            {(spec.problemPoints || []).slice(0, 4).map((pt, i) => (
              <li key={i} className="text-xs text-rose-950/85 leading-snug flex gap-2">
                <span className="font-bold text-rose-600 shrink-0">!</span>
                <span className="line-clamp-2">{pt}</span>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-4 flex flex-col justify-center">
          <span className="text-[10px] font-bold uppercase tracking-wider text-teal-700 mb-2">
            The Solution — {spec.solutionTitle || 'Mechanism'}
          </span>
          <ul className="space-y-2">
            {(spec.solutionPoints || []).slice(0, 4).map((pt, i) => (
              <li key={i} className="text-xs text-teal-950 leading-snug flex gap-2 font-medium">
                <span className="font-bold text-teal-600 shrink-0">✓</span>
                <span className="line-clamp-2">{pt}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      {spec.impactNote && (
        <div className={`mt-2.5 rounded-xl border px-3.5 py-1.5 text-xs flex items-center gap-2 ${p.cardBg}`}>
          <span className="font-bold text-[10px] uppercase" style={{ color: p.accent.primary }}>Outcome:</span>
          <span className={`truncate ${p.mutedText}`}>{spec.impactNote}</span>
        </div>
      )}

      <SlideFooter slide={slide} palette={p} />
    </div>
  );
};

// ─── 9. ARCHITECTURE DIAGRAM ──────────────────────────────────────────────────
export const ArchitectureSlide = ({ slide }) => {
  const p = getSlidePalette(slide);

  return (
    <div className="flex flex-col h-full p-6 md:p-8">
      <SlideHeader slide={slide} palette={p} />
      <div className={`flex-1 rounded-2xl border p-3 flex items-center justify-center min-h-0 ${p.cardBg}`}>
        <ArchitectureDiagram spec={slide.visualSpec} accent={p.accent} isDark={p.isDark} />
      </div>
      <SlideFooter slide={slide} palette={p} />
    </div>
  );
};

// ─── 10. FLOWCHART ────────────────────────────────────────────────────────────
export const FlowchartSlide = ({ slide }) => {
  const p = getSlidePalette(slide);

  return (
    <div className="flex flex-col h-full p-6 md:p-8">
      <SlideHeader slide={slide} palette={p} />
      <div className={`flex-1 rounded-2xl border p-3 flex items-center justify-center min-h-0 ${p.cardBg}`}>
        <FlowchartDiagram spec={slide.visualSpec} accent={p.accent} isDark={p.isDark} />
      </div>
      <SlideFooter slide={slide} palette={p} />
    </div>
  );
};

// ─── 11. INFOGRAPHIC ──────────────────────────────────────────────────────────
export const InfographicSlide = ({ slide }) => {
  const p = getSlidePalette(slide);
  const metrics = (slide.visualSpec?.metrics || []).slice(0, 4);
  const colors = ['#4F46E5', '#0D9488', '#7C3AED', '#D97706'];

  return (
    <div className="flex flex-col h-full p-6 md:p-8">
      <SlideHeader slide={slide} palette={p} />

      <div className="flex-1 grid grid-cols-2 gap-3.5 items-stretch min-h-0">
        {metrics.map((m, i) => (
          <div key={i} className={`rounded-2xl border p-4 flex items-center gap-3.5 ${p.cardBg}`}>
            <div
              className="w-14 h-14 rounded-2xl flex items-center justify-center text-white font-extrabold text-sm shrink-0 shadow-sm text-center px-1"
              style={{ backgroundColor: colors[i % colors.length] }}
            >
              {m.value}
            </div>
            <div className="min-w-0">
              <h4 className="text-xs md:text-sm font-bold leading-snug line-clamp-1">{m.label}</h4>
              <p className={`text-[11px] leading-snug mt-0.5 line-clamp-2 ${p.mutedText}`}>{m.detail}</p>
            </div>
          </div>
        ))}
      </div>

      <SlideFooter slide={slide} palette={p} />
    </div>
  );
};

// ─── 12. DATA CHART ───────────────────────────────────────────────────────────
export const DataChartSlide = ({ slide }) => {
  const p = getSlidePalette(slide);
  const points = (slide.visualSpec?.dataPoints || []).slice(0, 4);

  return (
    <div className="flex flex-col h-full p-6 md:p-8">
      <SlideHeader slide={slide} palette={p} />

      <div className="flex-1 grid grid-cols-12 gap-4 items-stretch min-h-0">
        <div className={`col-span-8 rounded-2xl border p-3 flex items-center justify-center min-h-0 ${p.cardBg}`}>
          <DataChartVisual spec={slide.visualSpec} accent={p.accent} isDark={p.isDark} />
        </div>
        <div className={`col-span-4 rounded-2xl border p-4 flex flex-col justify-center space-y-2.5 ${p.subtleBg}`}>
          <p className="text-[10px] font-bold uppercase tracking-wider" style={{ color: p.accent.primary }}>
            Data Takeaways
          </p>
          {(slide.bullets || points.map((pt) => `${pt.label}: ${pt.displayValue || pt.value}`)).slice(0, 3).map((b, i) => (
            <p key={i} className={`text-xs leading-snug line-clamp-3 ${p.mutedText}`}>
              • {b}
            </p>
          ))}
        </div>
      </div>

      <SlideFooter slide={slide} palette={p} />
    </div>
  );
};

// ─── 13. CONCEPT MAP ──────────────────────────────────────────────────────────
export const ConceptMapSlide = ({ slide }) => {
  const p = getSlidePalette(slide);

  return (
    <div className="flex flex-col h-full p-6 md:p-8">
      <SlideHeader slide={slide} palette={p} />
      <div className={`flex-1 rounded-2xl border p-2 flex items-center justify-center min-h-0 ${p.cardBg}`}>
        <ConceptMapDiagram spec={slide.visualSpec} accent={p.accent} isDark={p.isDark} />
      </div>
      <SlideFooter slide={slide} palette={p} />
    </div>
  );
};

// ─── 14. REAL WORLD EXAMPLE & ANALOGY ─────────────────────────────────────────
export const RealWorldExampleSlide = ({ slide }) => {
  const p = getSlidePalette(slide);
  const spec = slide.visualSpec || {};

  return (
    <div className="flex flex-col h-full p-6 md:p-8">
      <SlideHeader slide={slide} palette={p} />

      <div className="flex-1 grid grid-cols-12 gap-4 items-stretch min-h-0">
        <div className="col-span-5 rounded-2xl border border-amber-200 bg-amber-50/75 p-4 flex flex-col justify-between">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-800">
              {spec.analogyTitle || 'Everyday Analogy'}
            </span>
            <p className="text-xs md:text-sm text-amber-950 leading-relaxed mt-2 line-clamp-5">
              {spec.analogyBody || slide.analogy || slide.bullets?.[0]}
            </p>
          </div>
          <span className="text-[10px] text-amber-700 font-medium mt-2">
            Intuitive teaching bridge
          </span>
        </div>

        <div className="col-span-2 flex items-center justify-center">
          <EditorialIllustration
            motif={spec.illustrationMotif || 'balance_scale'}
            accent={p.accent}
            isDark={p.isDark}
          />
        </div>

        <div className={`col-span-5 rounded-2xl border p-4 flex flex-col justify-between ${p.cardBg}`}>
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: p.accent.primary }}>
              {spec.technicalTitle || 'In This Document'}
            </span>
            <p className="text-xs md:text-sm leading-relaxed mt-2 line-clamp-5">
              {spec.technicalBody || slide.example || slide.bullets?.[1] || slide.takeaway}
            </p>
          </div>
          <span className={`text-[10px] font-medium mt-2 ${p.dimText}`}>
            Grounded in source document
          </span>
        </div>
      </div>

      <SlideFooter slide={slide} palette={p} />
    </div>
  );
};

// ─── 15. SUMMARY & REVISION ───────────────────────────────────────────────────
export const SummaryRevisionSlide = ({ slide }) => {
  const p = getSlidePalette(slide);
  const points = (slide.visualSpec?.rememberPoints || slide.bullets || []).slice(0, 5);

  return (
    <div className="flex flex-col h-full p-6 md:p-8">
      <SlideHeader slide={slide} palette={p} />

      <div className="flex-1 flex flex-col justify-center space-y-2 min-h-0">
        {points.map((pt, i) => (
          <div key={i} className={`rounded-xl border px-4 py-2.5 flex items-center gap-3 ${p.cardBg}`}>
            <span
              className="w-6 h-6 rounded-lg text-white text-xs font-extrabold flex items-center justify-center shrink-0"
              style={{ backgroundColor: p.accent.primary }}
            >
              ✓
            </span>
            <p className="text-xs md:text-sm font-medium leading-snug line-clamp-2">{pt}</p>
          </div>
        ))}
      </div>

      <SlideFooter slide={slide} palette={p} />
    </div>
  );
};

// ─── 16. QUIZ SLIDE ───────────────────────────────────────────────────────────
export const QuizSlide = ({ slide, onOpenQuiz, quizCount }) => {
  const p = getSlidePalette(slide);
  const previews = slide.visualSpec?.previewQuestions || slide.bullets?.slice(0, 3) || [];

  return (
    <div className="flex flex-col h-full p-6 md:p-8 justify-between">
      <SlideHeader slide={slide} palette={p} />

      <div className="flex-1 grid grid-cols-12 gap-5 items-center min-h-0">
        <div className="col-span-7 space-y-2.5">
          <p className={`text-xs font-semibold uppercase tracking-wider ${p.mutedText}`}>
            Sample Questions ({quizCount || slide.visualSpec?.questionCount || 5}+ total)
          </p>
          {previews.slice(0, 3).map((q, i) => (
            <div key={i} className={`rounded-xl border px-3.5 py-2.5 text-xs leading-snug flex gap-2.5 ${p.cardBg}`}>
              <span className="font-bold shrink-0" style={{ color: p.accent.primary }}>Q{i + 1}.</span>
              <span className="line-clamp-2">{q}</span>
            </div>
          ))}
        </div>

        <div className={`col-span-5 rounded-2xl border p-5 flex flex-col items-center text-center justify-center ${p.subtleBg}`}>
          <div
            className="w-12 h-12 rounded-2xl text-white flex items-center justify-center font-extrabold text-lg mb-3 shadow-sm"
            style={{ backgroundColor: p.accent.primary }}
          >
            ?
          </div>
          <h3 className="text-sm font-bold mb-1">Interactive Knowledge Check</h3>
          <p className={`text-xs mb-4 ${p.mutedText}`}>
            Test your mastery with instant explanations and page citations.
          </p>
          {typeof onOpenQuiz === 'function' && (
            <button
              type="button"
              onClick={onOpenQuiz}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm transition hover:opacity-95 cursor-pointer"
              style={{ backgroundColor: p.accent.primary }}
            >
              Start Interactive Quiz →
            </button>
          )}
        </div>
      </div>

      <SlideFooter slide={slide} palette={p} />
    </div>
  );
};
