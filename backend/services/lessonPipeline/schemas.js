/**
 * lessonPipeline/schemas.js
 *
 * Schema validation, sanitization, layout diversity enforcement, and
 * deterministic visualSpec fallbacks across all 8 pipeline stages.
 */

import {
  ACCENT_THEMES,
  ILLUSTRATION_MOTIFS,
  LAYOUT_TYPES,
  LEGACY_LAYOUT_ALIASES,
  VALID_VISUAL_TYPES,
} from './config.js';

export const countWords = (str) =>
  String(str || '').trim().split(/\s+/).filter(Boolean).length;

export const clampText = (str, maxChars = 220) => {
  const s = String(str || '').trim().replace(/\s+/g, ' ');
  if (s.length <= maxChars) return s;
  return `${s.slice(0, maxChars - 1).trim()}…`;
};

export const sanitizeSourcePages = (pages, availablePages = [1]) => {
  const validSet = new Set(availablePages.map(Number).filter(Number.isFinite));
  if (validSet.size === 0) validSet.add(1);

  const raw = Array.isArray(pages) ? pages.map(Number).filter(Number.isFinite) : [];
  const valid = raw.filter((p) => validSet.has(p));
  if (valid.length > 0) return [...new Set(valid)].sort((a, b) => a - b);

  // Snap to nearest valid page if model cited an out-of-range page
  if (raw.length > 0) {
    const availArr = Array.from(validSet);
    const snapped = raw.map((p) =>
      availArr.reduce((best, curr) => (Math.abs(curr - p) < Math.abs(best - p) ? curr : best), availArr[0])
    );
    return [...new Set(snapped)].sort((a, b) => a - b);
  }

  return [availablePages[0] || 1];
};

/**
 * Normalize layout name (supporting legacy aliases and unknown fallbacks).
 */
export const normalizeLayoutType = (rawType) => {
  const clean = String(rawType || '').trim().toLowerCase().replace(/[\s-]+/g, '_');
  if (LEGACY_LAYOUT_ALIASES[clean]) return LEGACY_LAYOUT_ALIASES[clean];
  if (VALID_VISUAL_TYPES.has(clean)) return clean;
  return 'split_visual';
};

/**
 * Stage 1 validation: Deep Document Analysis.
 */
export const validateAnalysis = (raw, pdfName, availablePages = [1]) => {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Stage 1 (Document Analysis) returned non-object JSON.');
  }

  const coreTopics = Array.isArray(raw.coreTopics)
    ? raw.coreTopics
        .filter((t) => t && (t.name || t.title))
        .map((t, idx) => ({
          id: String(t.id || `topic_${idx + 1}`),
          name: clampText(t.name || t.title, 100),
          summary: clampText(t.summary || '', 300),
          difficulty: ['foundational', 'intermediate', 'advanced'].includes(t.difficulty)
            ? t.difficulty
            : 'intermediate',
          subtopics: Array.isArray(t.subtopics) ? t.subtopics.map((s) => clampText(s, 100)).slice(0, 6) : [],
          prerequisites: Array.isArray(t.prerequisites) ? t.prerequisites.map(String).slice(0, 5) : [],
          sourcePages: sanitizeSourcePages(t.sourcePages, availablePages),
        }))
    : [];

  if (coreTopics.length === 0) {
    throw new Error('Stage 1 (Document Analysis) did not extract any coreTopics.');
  }

  const terminology = Array.isArray(raw.terminology)
    ? raw.terminology
        .filter((item) => item?.term)
        .map((item) => ({
          term: clampText(item.term, 60),
          simpleDefinition: clampText(item.simpleDefinition || item.definition || '', 200),
          technicalContext: clampText(item.technicalContext || '', 220),
          sourcePages: sanitizeSourcePages(item.sourcePages, availablePages),
        }))
        .slice(0, 20)
    : [];

  const conceptRelationships = Array.isArray(raw.conceptRelationships)
    ? raw.conceptRelationships
        .filter((r) => r?.from && r?.to)
        .map((r) => ({
          from: clampText(r.from, 60),
          to: clampText(r.to, 60),
          relation: clampText(r.relation || r.relationType || 'connects to', 40),
        }))
        .slice(0, 20)
    : [];

  const formulasAndData = Array.isArray(raw.formulasAndData)
    ? raw.formulasAndData
        .filter((f) => f && (f.name || f.expression || f.metric))
        .map((f) => ({
          kind: ['formula', 'statistic', 'table', 'metric'].includes(f.kind) ? f.kind : 'metric',
          name: clampText(f.name || f.metric || 'Data Point', 80),
          valueOrExpression: clampText(f.valueOrExpression || f.expression || f.value || '', 180),
          significance: clampText(f.significance || '', 180),
          sourcePages: sanitizeSourcePages(f.sourcePages, availablePages),
        }))
        .slice(0, 15)
    : [];

  const methodologiesAndProcesses = Array.isArray(raw.methodologiesAndProcesses)
    ? raw.methodologiesAndProcesses
        .filter((m) => m?.name)
        .map((m) => ({
          name: clampText(m.name, 90),
          steps: Array.isArray(m.steps) ? m.steps.map((s) => clampText(s, 140)).slice(0, 8) : [],
          sourcePages: sanitizeSourcePages(m.sourcePages, availablePages),
        }))
        .slice(0, 10)
    : [];

  const examplesAndCaseStudies = Array.isArray(raw.examplesAndCaseStudies)
    ? raw.examplesAndCaseStudies
        .filter((e) => e?.title || e?.description)
        .map((e) => ({
          title: clampText(e.title || 'Example', 80),
          description: clampText(e.description || '', 240),
          sourcePages: sanitizeSourcePages(e.sourcePages, availablePages),
        }))
        .slice(0, 10)
    : [];

  return {
    documentTitle: clampText(raw.documentTitle || pdfName.replace(/\.[^/.]+$/, ''), 120),
    subjectDomain: clampText(raw.subjectDomain || 'General Knowledge', 60),
    difficultyLevel: clampText(raw.difficultyLevel || 'Intermediate', 40),
    targetAudience: clampText(raw.targetAudience || 'Beginners & curious learners', 100),
    bigPictureSummary: clampText(raw.bigPictureSummary || '', 400),
    coreTopics,
    conceptRelationships,
    terminology,
    formulasAndData,
    methodologiesAndProcesses,
    examplesAndCaseStudies,
    logicalFlow: Array.isArray(raw.logicalFlow)
      ? raw.logicalFlow.map((s) => clampText(s, 140)).slice(0, 15)
      : coreTopics.map((t) => t.name),
  };
};

/**
 * Stage 2 validation: Learning Path / Slide Blueprint.
 */
export const validateLearningPath = (raw, durationCfg, availablePages = [1]) => {
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.plan) || raw.plan.length === 0) {
    throw new Error('Stage 2 (Learning Path) returned missing or empty "plan" array.');
  }

  let plan = raw.plan
    .filter((item) => item && (item.title || item.topic))
    .map((item, idx) => ({
      slideNumber: idx + 1,
      title: clampText(item.title || item.topic, 95),
      pedagogicalRole: [
        'hook',
        'prerequisite',
        'intuition',
        'deep_dive',
        'process',
        'comparison',
        'data',
        'example',
        'summary',
        'concept_map',
        'quiz',
      ].includes(item.pedagogicalRole)
        ? item.pedagogicalRole
        : 'deep_dive',
      topicRef: clampText(item.topicRef || item.topic || '', 80),
      learningObjective: clampText(item.learningObjective || '', 180),
      teachingFocus: Array.isArray(item.teachingFocus)
        ? item.teachingFocus.map(String).slice(0, 5)
        : ['simple_definition', 'why_needed', 'example'],
      recommendedLayout: normalizeLayoutType(item.recommendedLayout || item.visualType),
      slideTheme: item.slideTheme === 'dark' ? 'dark' : 'light',
      targetWords: Math.max(45, Math.min(220, Number(item.targetWords) || Math.round(durationCfg.targetWords / raw.plan.length))),
      sourcePages: sanitizeSourcePages(item.sourcePages, availablePages),
    }));

  // Enforce slide count within bounds (trim middle least-critical if over maxSlides)
  if (plan.length > durationCfg.maxSlides) {
    const first = plan[0];
    const tail = plan.slice(-3); // keep summary, concept_map, quiz
    const middleBudget = Math.max(1, durationCfg.maxSlides - 4);
    const middle = plan.slice(1, plan.length - 3).slice(0, middleBudget);
    plan = [first, ...middle, ...tail].map((p, i) => ({ ...p, slideNumber: i + 1 }));
  }

  // Ensure ending includes summary_revision, concept_map, and quiz when appropriate
  const hasQuiz = plan.some((p) => p.recommendedLayout === 'quiz' || p.pedagogicalRole === 'quiz');
  if (!hasQuiz && plan.length >= 4) {
    plan.push({
      slideNumber: plan.length + 1,
      title: 'Knowledge Check: Test Your Understanding',
      pedagogicalRole: 'quiz',
      topicRef: 'All Key Concepts',
      learningObjective: 'Verify conceptual mastery through applied questions and explanations.',
      teachingFocus: ['recall', 'application'],
      recommendedLayout: 'quiz',
      slideTheme: 'light',
      targetWords: 65,
      sourcePages: availablePages.slice(0, 3),
    });
  }

  // Keep selective dark slides to at most 2 per deck (never make the entire deck dark!)
  let darkCount = 0;
  plan = plan.map((p, idx) => {
    if (p.slideTheme === 'dark') {
      if (idx === 0 || (p.recommendedLayout === 'big_statement' && darkCount < 2)) {
        darkCount += 1;
        return p;
      }
      return { ...p, slideTheme: 'light' };
    }
    return p;
  });

  // Rebalance targetWords proportionally so sum(targetWords) matches durationCfg.targetWords
  const avgWords = Math.max(45, Math.round(durationCfg.targetWords / Math.max(1, plan.length)));
  const rawTotalWords = plan.reduce((s, p) => s + (p.targetWords || avgWords), 0) || 1;
  const scale = durationCfg.targetWords / rawTotalWords;
  plan = plan.map((p) => ({
    ...p,
    targetWords: Math.max(40, Math.min(180, Math.round((p.targetWords || avgWords) * scale))),
  }));

  return {
    presentationTitle: clampText(raw.presentationTitle || raw.title || 'Interactive Learning Presentation', 110),
    subtitle: clampText(raw.subtitle || '', 140),
    learningOutcomes: Array.isArray(raw.learningOutcomes)
      ? raw.learningOutcomes.map((o) => clampText(o, 140)).slice(0, 5)
      : [],
    plan,
  };
};

/**
 * Deterministic fallback visualSpec builder so every layout ALWAYS has valid
 * structured diagram/chart/visual data even if the visual LLM pass omits fields.
 */
export const buildFallbackVisualSpec = (slide) => {
  const type = normalizeLayoutType(slide.visualType);
  const bullets = Array.isArray(slide.bullets) && slide.bullets.length > 0
    ? slide.bullets
    : [slide.caption || slide.title || 'Core concept'];

  switch (type) {
    case 'hero_title':
      return {
        illustrationMotif: 'knowledge_layers',
        highlights: bullets.slice(0, 3),
        estimatedReadTime: slide.sectionTag || 'Guided Lesson',
      };

    case 'split_visual':
      return {
        illustrationMotif: slide.visualSpec?.illustrationMotif || 'neural_bridge',
        calloutTitle: slide.analogy ? 'Everyday Analogy' : 'Core Insight',
        calloutText: clampText(slide.analogy || slide.takeaway || slide.caption || bullets[0], 170),
        visualPoints: bullets.slice(0, 3),
      };

    case 'big_statement':
      return {
        statement: clampText(slide.takeaway || slide.caption || bullets[0], 140),
        supportingContext: clampText(bullets.slice(0, 2).join(' — '), 200),
      };

    case 'step_process':
      return {
        steps: bullets.slice(0, 5).map((b, i) => ({
          stepNumber: i + 1,
          label: clampText(b.split(/[:—–-]/)[0], 45),
          detail: clampText(b, 130),
          stateTag: i === 0 ? 'Input' : i === bullets.length - 1 ? 'Output' : `Step ${i + 1}`,
        })),
      };

    case 'timeline':
      return {
        orientation: bullets.length <= 4 ? 'horizontal' : 'vertical',
        events: bullets.slice(0, 5).map((b, i) => ({
          marker: `Stage ${i + 1}`,
          title: clampText(b.split(/[:—–-]/)[0], 45),
          description: clampText(b, 130),
        })),
      };

    case 'comparison': {
      const mid = Math.ceil(bullets.length / 2);
      const vsMatch = String(slide.title || '').match(/(.+?)\s+vs\.?\s+(.+)/i);
      return {
        leftTitle: vsMatch ? clampText(vsMatch[1], 36) : 'Approach A',
        rightTitle: vsMatch ? clampText(vsMatch[2], 36) : 'Approach B',
        rows: Array.from({ length: Math.max(mid, bullets.length - mid, 2) }).map((_, i) => ({
          criterion: `Dimension ${i + 1}`,
          leftValue: clampText(bullets[i] || 'Baseline behavior', 100),
          rightValue: clampText(bullets[mid + i] || bullets[i] || 'Alternative behavior', 100),
        })),
      };
    }

    case 'before_after': {
      const half = Math.ceil(bullets.length / 2);
      return {
        beforeTitle: 'Before / Limitation',
        afterTitle: 'After / Solution',
        beforePoints: bullets.slice(0, half).map((b) => clampText(b, 110)),
        afterPoints: (bullets.slice(half).length ? bullets.slice(half) : bullets.slice(0, 2)).map((b) => clampText(b, 110)),
        transformationLabel: 'Key Shift',
      };
    }

    case 'problem_solution': {
      const half = Math.ceil(bullets.length / 2);
      return {
        problemTitle: 'The Core Problem',
        problemPoints: bullets.slice(0, half).map((b) => clampText(b, 115)),
        solutionTitle: 'How It Solves It',
        solutionPoints: (bullets.slice(half).length ? bullets.slice(half) : bullets.slice(0, 2)).map((b) => clampText(b, 115)),
        impactNote: clampText(slide.takeaway || slide.caption || '', 120),
      };
    }

    case 'architecture': {
      const nodes = bullets.slice(0, 5).map((b, i) => ({
        id: `n${i + 1}`,
        label: clampText(b.split(/[:—–-]/)[0], 34),
        role: clampText(b, 65),
        layer: i === 0 ? 'input' : i === bullets.length - 1 ? 'output' : 'core',
      }));
      const edges = nodes.slice(0, -1).map((n, i) => ({
        from: n.id,
        to: nodes[i + 1].id,
        label: 'flows to',
      }));
      return { nodes, edges };
    }

    case 'flowchart': {
      const nodes = bullets.slice(0, 5).map((b, i) => ({
        id: `f${i + 1}`,
        label: clampText(b, 65),
        kind: i === 0 ? 'start' : i === bullets.length - 1 ? 'end' : i === 1 ? 'decision' : 'process',
      }));
      const edges = nodes.slice(0, -1).map((n, i) => ({
        from: n.id,
        to: nodes[i + 1].id,
        label: n.kind === 'decision' ? 'Yes' : '',
      }));
      return { nodes, edges };
    }

    case 'infographic':
      return {
        metrics: bullets.slice(0, 4).map((b, i) => ({
          value: `0${i + 1}`,
          label: clampText(b.split(/[:—–-]/)[0], 36),
          detail: clampText(b, 95),
        })),
      };

    case 'data_chart':
      return {
        chartType: 'bar',
        unit: '',
        dataPoints: bullets.slice(0, 5).map((b, i) => {
          const numMatch = b.match(/(\d+(?:\.\d+)?)\s*%?/);
          return {
            label: clampText(b.split(/[:—–-]/)[0], 26),
            value: numMatch ? Number(numMatch[1]) : (i + 1) * 20,
            note: clampText(b, 70),
          };
        }),
      };

    case 'concept_map': {
      const center = clampText(slide.title, 36);
      const nodes = [
        { id: 'center', label: center, isCenter: true },
        ...bullets.slice(0, 5).map((b, i) => ({
          id: `c${i + 1}`,
          label: clampText(b.split(/[:—–-]/)[0], 34),
          isCenter: false,
        })),
      ];
      const edges = nodes.slice(1).map((n) => ({
        from: 'center',
        to: n.id,
        label: 'relates to',
      }));
      return { nodes, edges };
    }

    case 'real_world_example':
      return {
        illustrationMotif: 'balance_scale',
        analogyTitle: 'Everyday Analogy',
        analogyBody: clampText(slide.analogy || bullets[0], 170),
        technicalTitle: 'In This Document',
        technicalBody: clampText(slide.example || bullets[1] || bullets[0], 170),
      };

    case 'summary_revision':
      return {
        rememberPoints: bullets.slice(0, 5).map((b) => clampText(b, 120)),
        nextStepNote: clampText(slide.takeaway || 'Ready to test your understanding in the Knowledge Check.', 140),
      };

    case 'quiz':
      return {
        previewQuestions: bullets.slice(0, 3).map((b) => clampText(b, 110)),
      };

    default:
      return {
        illustrationMotif: 'knowledge_layers',
        calloutTitle: 'Key Insight',
        calloutText: clampText(slide.takeaway || slide.caption || bullets[0], 160),
      };
  }
};

/**
 * Validate and normalize a slide's visualSpec according to its visualType.
 */
export const validateVisualSpec = (slide) => {
  const type = normalizeLayoutType(slide.visualType);
  const spec = slide.visualSpec && typeof slide.visualSpec === 'object' ? slide.visualSpec : null;
  const fallback = buildFallbackVisualSpec({ ...slide, visualType: type });

  if (!spec) return fallback;

  switch (type) {
    case 'architecture': {
      const nodes = Array.isArray(spec.nodes) && spec.nodes.length >= 2
        ? spec.nodes.slice(0, 6).map((n, i) => ({
            id: String(n.id || `n${i + 1}`),
            label: clampText(n.label || `Component ${i + 1}`, 34),
            role: clampText(n.role || n.description || '', 70),
            layer: ['input', 'core', 'storage', 'output'].includes(n.layer) ? n.layer : 'core',
          }))
        : fallback.nodes;
      const nodeIds = new Set(nodes.map((n) => n.id));
      const edges = Array.isArray(spec.edges) && spec.edges.length >= 1
        ? spec.edges
            .filter((e) => nodeIds.has(String(e.from)) && nodeIds.has(String(e.to)))
            .slice(0, 8)
            .map((e) => ({
              from: String(e.from),
              to: String(e.to),
              label: clampText(e.label || '', 24),
            }))
        : fallback.edges;
      return { nodes, edges: edges.length ? edges : nodes.slice(0, -1).map((n, i) => ({ from: n.id, to: nodes[i + 1].id, label: '' })) };
    }

    case 'flowchart': {
      const nodes = Array.isArray(spec.nodes) && spec.nodes.length >= 2
        ? spec.nodes.slice(0, 6).map((n, i) => ({
            id: String(n.id || `f${i + 1}`),
            label: clampText(n.label || `Step ${i + 1}`, 65),
            kind: ['start', 'process', 'decision', 'end'].includes(n.kind) ? n.kind : 'process',
          }))
        : fallback.nodes;
      const nodeIds = new Set(nodes.map((n) => n.id));
      const edges = Array.isArray(spec.edges) && spec.edges.length >= 1
        ? spec.edges
            .filter((e) => nodeIds.has(String(e.from)) && nodeIds.has(String(e.to)))
            .slice(0, 8)
            .map((e) => ({
              from: String(e.from),
              to: String(e.to),
              label: clampText(e.label || '', 20),
            }))
        : fallback.edges;
      return { nodes, edges: edges.length ? edges : nodes.slice(0, -1).map((n, i) => ({ from: n.id, to: nodes[i + 1].id, label: '' })) };
    }

    case 'concept_map': {
      const nodes = Array.isArray(spec.nodes) && spec.nodes.length >= 3
        ? spec.nodes.slice(0, 7).map((n, i) => ({
            id: String(n.id || `c${i}`),
            label: clampText(n.label || `Concept ${i + 1}`, 34),
            isCenter: Boolean(n.isCenter || i === 0),
          }))
        : fallback.nodes;
      if (!nodes.some((n) => n.isCenter)) nodes[0].isCenter = true;
      const nodeIds = new Set(nodes.map((n) => n.id));
      const edges = Array.isArray(spec.edges) && spec.edges.length >= 2
        ? spec.edges
            .filter((e) => nodeIds.has(String(e.from)) && nodeIds.has(String(e.to)))
            .slice(0, 10)
            .map((e) => ({
              from: String(e.from),
              to: String(e.to),
              label: clampText(e.label || 'relates to', 24),
            }))
        : fallback.edges;
      return { nodes, edges };
    }

    case 'data_chart': {
      const dataPoints = Array.isArray(spec.dataPoints) && spec.dataPoints.length >= 2
        ? spec.dataPoints.slice(0, 6).map((d, i) => ({
            label: clampText(d.label || `Item ${i + 1}`, 26),
            value: Number.isFinite(Number(d.value)) ? Number(d.value) : 0,
            displayValue: d.displayValue ? clampText(d.displayValue, 20) : undefined,
            note: clampText(d.note || '', 70),
          }))
        : fallback.dataPoints;
      return {
        chartType: ['bar', 'horizontal_bar', 'line', 'donut'].includes(spec.chartType) ? spec.chartType : 'bar',
        unit: clampText(spec.unit || '', 16),
        chartTitle: clampText(spec.chartTitle || slide.title, 70),
        dataPoints,
      };
    }

    case 'comparison': {
      const rows = Array.isArray(spec.rows) && spec.rows.length >= 2
        ? spec.rows.slice(0, 5).map((r, i) => ({
            criterion: clampText(r.criterion || `Aspect ${i + 1}`, 32),
            leftValue: clampText(r.leftValue || '', 95),
            rightValue: clampText(r.rightValue || '', 95),
          }))
        : fallback.rows;
      return {
        leftTitle: clampText(spec.leftTitle || fallback.leftTitle, 36),
        rightTitle: clampText(spec.rightTitle || fallback.rightTitle, 36),
        rows,
      };
    }

    case 'step_process': {
      const steps = Array.isArray(spec.steps) && spec.steps.length >= 2
        ? spec.steps.slice(0, 5).map((s, i) => ({
            stepNumber: i + 1,
            label: clampText(s.label || `Step ${i + 1}`, 42),
            detail: clampText(s.detail || '', 130),
            stateTag: clampText(s.stateTag || `Step ${i + 1}`, 22),
          }))
        : fallback.steps;
      return { steps };
    }

    case 'timeline': {
      const events = Array.isArray(spec.events) && spec.events.length >= 2
        ? spec.events.slice(0, 5).map((ev, i) => ({
            marker: clampText(ev.marker || `Phase ${i + 1}`, 22),
            title: clampText(ev.title || `Milestone ${i + 1}`, 45),
            description: clampText(ev.description || '', 120),
          }))
        : fallback.events;
      return {
        orientation: spec.orientation === 'vertical' || events.length > 4 ? 'vertical' : 'horizontal',
        events,
      };
    }

    case 'before_after':
      return {
        beforeTitle: clampText(spec.beforeTitle || fallback.beforeTitle, 38),
        afterTitle: clampText(spec.afterTitle || fallback.afterTitle, 38),
        beforePoints: Array.isArray(spec.beforePoints) && spec.beforePoints.length
          ? spec.beforePoints.slice(0, 4).map((p) => clampText(p, 110))
          : fallback.beforePoints,
        afterPoints: Array.isArray(spec.afterPoints) && spec.afterPoints.length
          ? spec.afterPoints.slice(0, 4).map((p) => clampText(p, 110))
          : fallback.afterPoints,
        transformationLabel: clampText(spec.transformationLabel || 'Shift', 24),
      };

    case 'problem_solution':
      return {
        problemTitle: clampText(spec.problemTitle || fallback.problemTitle, 40),
        problemPoints: Array.isArray(spec.problemPoints) && spec.problemPoints.length
          ? spec.problemPoints.slice(0, 4).map((p) => clampText(p, 115))
          : fallback.problemPoints,
        solutionTitle: clampText(spec.solutionTitle || fallback.solutionTitle, 40),
        solutionPoints: Array.isArray(spec.solutionPoints) && spec.solutionPoints.length
          ? spec.solutionPoints.slice(0, 4).map((p) => clampText(p, 115))
          : fallback.solutionPoints,
        impactNote: clampText(spec.impactNote || fallback.impactNote, 120),
      };

    case 'infographic': {
      const metrics = Array.isArray(spec.metrics) && spec.metrics.length >= 2
        ? spec.metrics.slice(0, 4).map((m, i) => ({
            value: clampText(m.value || `0${i + 1}`, 18),
            label: clampText(m.label || `Highlight ${i + 1}`, 36),
            detail: clampText(m.detail || '', 95),
          }))
        : fallback.metrics;
      return { metrics };
    }

    case 'real_world_example':
      return {
        illustrationMotif: ILLUSTRATION_MOTIFS.has(spec.illustrationMotif) ? spec.illustrationMotif : 'balance_scale',
        analogyTitle: clampText(spec.analogyTitle || 'Everyday Analogy', 40),
        analogyBody: clampText(spec.analogyBody || fallback.analogyBody, 180),
        technicalTitle: clampText(spec.technicalTitle || 'Document Concept', 40),
        technicalBody: clampText(spec.technicalBody || fallback.technicalBody, 180),
      };

    case 'split_visual':
      return {
        illustrationMotif: ILLUSTRATION_MOTIFS.has(spec.illustrationMotif) ? spec.illustrationMotif : 'neural_bridge',
        calloutTitle: clampText(spec.calloutTitle || fallback.calloutTitle, 40),
        calloutText: clampText(spec.calloutText || fallback.calloutText, 175),
        visualPoints: Array.isArray(spec.visualPoints) && spec.visualPoints.length
          ? spec.visualPoints.slice(0, 3).map((p) => clampText(p, 80))
          : fallback.visualPoints,
      };

    case 'big_statement':
      return {
        statement: clampText(spec.statement || fallback.statement, 145),
        supportingContext: clampText(spec.supportingContext || fallback.supportingContext, 200),
      };

    case 'summary_revision':
      return {
        rememberPoints: Array.isArray(spec.rememberPoints) && spec.rememberPoints.length
          ? spec.rememberPoints.slice(0, 6).map((p) => clampText(p, 120))
          : fallback.rememberPoints,
        nextStepNote: clampText(spec.nextStepNote || fallback.nextStepNote, 150),
      };

    case 'hero_title':
      return {
        illustrationMotif: ILLUSTRATION_MOTIFS.has(spec.illustrationMotif) ? spec.illustrationMotif : 'knowledge_layers',
        highlights: Array.isArray(spec.highlights) && spec.highlights.length
          ? spec.highlights.slice(0, 4).map((h) => clampText(h, 60))
          : fallback.highlights,
        estimatedReadTime: clampText(spec.estimatedReadTime || fallback.estimatedReadTime, 40),
      };

    default:
      return { ...fallback, ...spec };
  }
};

/**
 * Enforce layout diversity across the presentation (Stage 4 / Stage 7 guard):
 * - Never repeat the exact same visualType on consecutive slides (except if unavoidable).
 * - Assigns harmonious accent themes per slide.
 */
export const enforceLayoutDiversity = (slides) => {
  const rotation = [
    'split_visual',
    'step_process',
    'comparison',
    'infographic',
    'flowchart',
    'real_world_example',
    'problem_solution',
    'timeline',
  ];

  return slides.map((slide, idx) => {
    let visualType = normalizeLayoutType(slide.visualType);

    if (idx === 0 && visualType !== 'hero_title') {
      visualType = 'hero_title';
    } else if (idx > 0 && idx < slides.length - 1) {
      const prevType = normalizeLayoutType(slides[idx - 1].visualType);
      if (visualType === prevType && !['quiz', 'summary_revision', 'concept_map'].includes(visualType)) {
        const candidate = rotation.find((t) => t !== prevType && t !== slides[idx + 1]?.visualType) || 'split_visual';
        visualType = candidate;
      }
    }

    const accentTheme = ACCENT_THEMES.includes(slide.accentTheme)
      ? slide.accentTheme
      : ACCENT_THEMES[idx % ACCENT_THEMES.length];

    const updated = {
      ...slide,
      slideNumber: idx + 1,
      visualType,
      accentTheme,
      slideTheme: slide.slideTheme === 'dark' && (idx === 0 || visualType === 'big_statement') ? 'dark' : 'light',
    };
    updated.visualSpec = validateVisualSpec(updated);
    return updated;
  });
};

/**
 * Normalize & validate quiz questions (5–10 questions with answers & explanations).
 */
export const validateQuiz = (rawQuiz, targetCount = 6, availablePages = [1]) => {
  const list = Array.isArray(rawQuiz?.questions) ? rawQuiz.questions : Array.isArray(rawQuiz) ? rawQuiz : [];
  const cleaned = list
    .filter((q) => q?.question && Array.isArray(q.options) && q.options.length >= 2)
    .slice(0, 10)
    .map((q, idx) => {
      const options = q.options.slice(0, 4).map((o) => clampText(o, 120));
      while (options.length < 4) {
        options.push(`Option ${options.length + 1}`);
      }
      const ci = Number(q.correctIndex);
      const correctIndex = Number.isInteger(ci) && ci >= 0 && ci < options.length ? ci : 0;
      return {
        id: String(q.id || `q_${idx + 1}`),
        question: clampText(q.question, 220),
        options,
        correctIndex,
        explanation: clampText(q.explanation || 'Review the corresponding slide for details.', 260),
        difficulty: ['easy', 'medium', 'challenge'].includes(q.difficulty) ? q.difficulty : 'medium',
        sourcePages: sanitizeSourcePages(q.sourcePages, availablePages),
      };
    });

  if (cleaned.length < Math.min(5, targetCount)) {
    throw new Error(`Expected at least ${Math.min(5, targetCount)} valid quiz questions, got ${cleaned.length}.`);
  }

  return cleaned;
};

/**
 * Normalize a slide object produced by Stage 3/5/6.
 */
export const normalizeSlide = (rawSlide, planItem, availablePages = [1]) => {
  const bullets = Array.isArray(rawSlide?.bullets)
    ? rawSlide.bullets.map((b) => clampText(b, 140)).filter(Boolean).slice(0, 5)
    : [];
  const safeBullets = bullets.length >= 2
    ? bullets
    : [
        clampText(planItem?.learningObjective || planItem?.title || 'Key concept overview', 140),
        clampText(rawSlide?.takeaway || 'Built directly from source document concepts.', 140),
      ];

  const keyTerms = Array.isArray(rawSlide?.keyTerms)
    ? rawSlide.keyTerms
        .filter((k) => k?.term)
        .slice(0, 4)
        .map((k) => ({
          term: clampText(k.term, 48),
          simpleDefinition: clampText(k.simpleDefinition || k.definition || '', 150),
        }))
    : [];

  const visualType = normalizeLayoutType(rawSlide?.visualType || planItem?.recommendedLayout);
  const slideTheme = (rawSlide?.slideTheme || planItem?.slideTheme) === 'dark' ? 'dark' : 'light';

  const normalized = {
    slideNumber: Number(rawSlide?.slideNumber || planItem?.slideNumber || 1),
    title: clampText(rawSlide?.title || planItem?.title || 'Concept Overview', 95),
    subtitle: clampText(rawSlide?.subtitle || '', 130),
    sectionTag: clampText(rawSlide?.sectionTag || planItem?.pedagogicalRole?.replace('_', ' ') || 'Lesson', 32),
    pedagogicalRole: planItem?.pedagogicalRole || rawSlide?.pedagogicalRole || 'deep_dive',
    bullets: safeBullets,
    keyTerms,
    analogy: clampText(rawSlide?.analogy || '', 220),
    example: clampText(rawSlide?.example || '', 220),
    formulaOrMetric: clampText(rawSlide?.formulaOrMetric || '', 160),
    takeaway: clampText(rawSlide?.takeaway || safeBullets[0], 170),
    caption: clampText(rawSlide?.caption || rawSlide?.takeaway || safeBullets[0], 95),
    narration: String(rawSlide?.narration || '').trim(),
    visualType,
    slideTheme,
    accentTheme: rawSlide?.accentTheme || 'indigo',
    groundingType: rawSlide?.analogy ? 'document_with_analogy' : 'document_grounded',
    supplementaryNote: rawSlide?.analogy
      ? 'Analogy is a supplementary teaching aid; core facts are grounded in the source document.'
      : '',
    sourcePages: sanitizeSourcePages(rawSlide?.sourcePages || planItem?.sourcePages, availablePages),
    visualSpec: rawSlide?.visualSpec || null,
  };

  normalized.visualSpec = validateVisualSpec(normalized);
  return normalized;
};

export { LAYOUT_TYPES };
