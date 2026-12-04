import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { tmpdir } from 'os';

import {
  buildStructuredContext,
} from '../services/lessonPipeline/contextBuilder.js';
import {
  DURATION_CONFIG,
  LAYOUT_TYPES,
} from '../services/lessonPipeline/config.js';
import {
  buildFallbackVisualSpec,
  enforceLayoutDiversity,
  normalizeLayoutType,
  validateAnalysis,
  validateLearningPath,
  validateQuiz,
  validateVisualSpec,
} from '../services/lessonPipeline/schemas.js';
import { generateLesson } from '../services/lessonService.js';
import { renderSlideToPng } from '../services/exportService.js';
import { vectorStore } from '../utils/vectorStore.js';

// Helper to create realistic document fixtures across 6 document archetypes
const makeChunks = (pdfId, userId, pages) =>
  pages.map((p, i) => ({
    pdfId,
    userId,
    chunkId: `${pdfId}:${i + 1}`,
    pdfName: `${pdfId}.pdf`,
    chunkNumber: i + 1,
    sourceType: 'pdf',
    pageNumber: p.page,
    sectionHeading: p.heading,
    text: p.text,
  }));

// Mock multi-stage LLM client that responds accurately to each stage's prompt
const createMockLlm = (fixture) => async ({ prompt }) => {
  // Stage 1: Document Analysis
  if (prompt.includes('Deeply analyze the ENTIRE document')) {
    return fixture.analysis;
  }
  // Stage 2: Learning Path
  if (prompt.includes('Design a structured, progressive-disclosure learning path')) {
    return fixture.learningPath;
  }
  // Stage 3: Slide Content Batch
  if (prompt.includes('SLIDES TO GENERATE IN THIS BATCH')) {
    const match = prompt.match(/SLIDES TO GENERATE IN THIS BATCH:\s*(\[[\s\S]*?\])\s*GROUNDING DOCUMENT EXCERPTS:/);
    const batchPlan = match ? JSON.parse(match[1]) : fixture.learningPath.plan;
    return {
      slides: batchPlan.map((p, idx) => ({
        slideNumber: p.slideNumber,
        title: p.title,
        subtitle: `Clear beginner explanation of ${p.topicRef || p.title}`,
        sectionTag: p.pedagogicalRole.replace(/_/g, ' '),
        bullets: fixture.sampleBullets(p, idx),
        keyTerms: [{ term: fixture.termFor(p), simpleDefinition: `Plain-English meaning of ${fixture.termFor(p)}.` }],
        analogy: p.pedagogicalRole === 'example' || p.pedagogicalRole === 'intuition'
          ? 'Think of it like organizing library books with a color-coded index.'
          : '',
        example: `Practical case grounded in ${fixture.domain}: ${p.topicRef || p.title}.`,
        formulaOrMetric: fixture.metricFor(p),
        takeaway: `Core takeaway for ${p.title}.`,
        caption: `${p.title} explained simply.`,
        visualType: p.recommendedLayout,
        slideTheme: p.slideTheme,
        sourcePages: p.sourcePages,
      })),
    };
  }
  // Stage 5: Visual Spec Batch
  if (prompt.includes('SLIDES TO DESIGN VISUALS FOR')) {
    const match = prompt.match(/SLIDES TO DESIGN VISUALS FOR:\s*(\[[\s\S]*?\])\s*SCHEMAS BY visualType/);
    const batch = match ? JSON.parse(match[1]) : [];
    return {
      visuals: batch.map((s) => ({
        slideNumber: s.slideNumber,
        visualType: s.visualType,
        visualSpec: fixture.visualSpecFor(s),
      })),
    };
  }
  // Stage 6: Narration Batch
  if (prompt.includes('SLIDES IN THIS BATCH (write narration for each)')) {
    const match = prompt.match(/SLIDES IN THIS BATCH \(write narration for each\):\s*(\[[\s\S]*?\])\s*Return ONLY valid JSON:/);
    const batch = match ? JSON.parse(match[1]) : [];
    return {
      narrations: batch.map((s) => ({
        slideNumber: s.slideNumber,
        narration: `Let's look closely at ${s.title}. Imagine you are seeing this for the very first time. On page ${s.sourcePages?.[0] || 1}, the document introduces the core mechanism behind ${s.title}. Look at the visual on your screen to see how each part connects cleanly, and notice how this builds directly toward our next concept.`,
      })),
    };
  }
  // Stage 7A: Quiz
  if (prompt.includes('Knowledge-Check Quiz')) {
    return { questions: fixture.quiz };
  }
  // Stage 7B: Coverage Audit
  if (prompt.includes('academic quality auditor')) {
    return {
      coveredTopics: fixture.analysis.coreTopics.map((t) => t.name),
      missedTopics: [],
      accuracyScore: 96,
      groundingNotes: 'All key topics, formulas, and numerical claims are accurately grounded.',
      recommendedFix: null,
    };
  }

  throw new Error('Unexpected prompt in mock LLM');
};

const CS_FIXTURE = {
  domain: 'Computer Science (RAG Architecture)',
  analysis: {
    documentTitle: 'Retrieval-Augmented Generation Systems',
    subjectDomain: 'Computer Science',
    difficultyLevel: 'Intermediate',
    targetAudience: 'Beginners to AI systems',
    bigPictureSummary: 'Explains how vector embeddings and hybrid search ground LLM answers.',
    coreTopics: [
      { id: 't1', name: 'Document Chunking', summary: 'Splitting text into overlapping windows.', difficulty: 'foundational', subtopics: ['Chunk size', 'Overlap'], prerequisites: [], sourcePages: [1] },
      { id: 't2', name: 'Vector Embeddings', summary: 'Mapping meaning to 3072-d vectors.', difficulty: 'intermediate', subtopics: ['Cosine similarity'], prerequisites: ['Document Chunking'], sourcePages: [2] },
      { id: 't3', name: 'Hybrid Search & Reranking', summary: 'Combining dense vectors with BM25 keywords.', difficulty: 'advanced', subtopics: ['RRF fusion'], prerequisites: ['Vector Embeddings'], sourcePages: [3, 4] },
    ],
    conceptRelationships: [
      { from: 'Document Chunking', to: 'Vector Embeddings', relation: 'feeds_into' },
      { from: 'Vector Embeddings', to: 'Hybrid Search & Reranking', relation: 'enables' },
    ],
    terminology: [
      { term: 'Cosine Similarity', simpleDefinition: 'Measures how closely two ideas point in the same direction.', technicalContext: 'Dot product normalized by vector magnitudes.', sourcePages: [2] },
    ],
    formulasAndData: [
      { kind: 'metric', name: 'Recall@5 Improvement', valueOrExpression: '92% vs 68% baseline', significance: 'Hybrid search boosts retrieval accuracy.', sourcePages: [4] },
    ],
    methodologiesAndProcesses: [
      { name: 'RAG Pipeline', steps: ['Extract', 'Chunk', 'Embed', 'Retrieve', 'Generate'], sourcePages: [1, 2, 3] },
    ],
    examplesAndCaseStudies: [
      { title: 'Handbook Lookup', description: 'Finding exact policy clauses across 50 pages.', sourcePages: [4] },
    ],
    logicalFlow: ['Chunking', 'Embeddings', 'Hybrid Retrieval', 'Evaluation'],
  },
  learningPath: {
    presentationTitle: 'How Retrieval-Augmented Generation Works',
    subtitle: 'From raw PDFs to grounded, accurate AI answers',
    learningOutcomes: ['Understand chunking', 'See how embeddings measure meaning', 'Compare keyword vs hybrid search'],
    plan: [
      { slideNumber: 1, title: 'Why AI Needs Grounded Memory', pedagogicalRole: 'hook', topicRef: 'Overview', learningObjective: 'Grasp why LLMs hallucinate without retrieval', recommendedLayout: 'hero_title', slideTheme: 'dark', targetWords: 80, sourcePages: [1] },
      { slideNumber: 2, title: 'Breaking Documents Into Smart Chunks', pedagogicalRole: 'prerequisite', topicRef: 'Document Chunking', learningObjective: 'Learn chunk size and overlap', recommendedLayout: 'step_process', slideTheme: 'light', targetWords: 100, sourcePages: [1] },
      { slideNumber: 3, title: 'Mapping Meaning With Vector Embeddings', pedagogicalRole: 'intuition', topicRef: 'Vector Embeddings', learningObjective: 'Picture semantic vectors intuitively', recommendedLayout: 'real_world_example', slideTheme: 'light', targetWords: 110, sourcePages: [2] },
      { slideNumber: 4, title: 'End-to-End RAG Architecture', pedagogicalRole: 'deep_dive', topicRef: 'RAG Pipeline', learningObjective: 'Trace how ingestion meets query retrieval', recommendedLayout: 'architecture', slideTheme: 'light', targetWords: 120, sourcePages: [2, 3] },
      { slideNumber: 5, title: 'Query Routing & Hybrid Decision Flow', pedagogicalRole: 'process', topicRef: 'Hybrid Search', learningObjective: 'Follow vector + keyword fusion', recommendedLayout: 'flowchart', slideTheme: 'light', targetWords: 110, sourcePages: [3] },
      { slideNumber: 6, title: 'Keyword vs Hybrid Retrieval Benchmarks', pedagogicalRole: 'data', topicRef: 'Recall@5 Improvement', learningObjective: 'Read retrieval benchmark gains', recommendedLayout: 'data_chart', slideTheme: 'light', targetWords: 100, sourcePages: [4] },
      { slideNumber: 7, title: 'Standalone LLM vs RAG Comparison', pedagogicalRole: 'comparison', topicRef: 'Comparison', learningObjective: 'Contrast ungrounded vs grounded AI', recommendedLayout: 'comparison', slideTheme: 'light', targetWords: 100, sourcePages: [4] },
      { slideNumber: 8, title: 'Before & After Grounded Citations', pedagogicalRole: 'example', topicRef: 'Citations', learningObjective: 'See how citations prevent hallucinations', recommendedLayout: 'before_after', slideTheme: 'light', targetWords: 90, sourcePages: [4] },
      { slideNumber: 9, title: 'Solving Context Loss With Overlap', pedagogicalRole: 'deep_dive', topicRef: 'Problem Solution', learningObjective: 'Understand why boundary overlap matters', recommendedLayout: 'problem_solution', slideTheme: 'light', targetWords: 90, sourcePages: [1] },
      { slideNumber: 10, title: 'How All RAG Concepts Connect', pedagogicalRole: 'concept_map', topicRef: 'Concept Map', learningObjective: 'See the full system map', recommendedLayout: 'concept_map', slideTheme: 'light', targetWords: 90, sourcePages: [1, 2, 3, 4] },
      { slideNumber: 11, title: 'Key Principles to Remember', pedagogicalRole: 'summary', topicRef: 'Summary', learningObjective: 'Consolidate core concepts', recommendedLayout: 'summary_revision', slideTheme: 'light', targetWords: 80, sourcePages: [1, 4] },
      { slideNumber: 12, title: 'Knowledge Check: RAG Mastery', pedagogicalRole: 'quiz', topicRef: 'Quiz', learningObjective: 'Verify conceptual mastery', recommendedLayout: 'quiz', slideTheme: 'light', targetWords: 60, sourcePages: [1, 2, 3, 4] },
    ],
  },
  sampleBullets: (p) => [
    `${p.title} ensures accurate retrieval from source pages.`,
    `Measured across ${p.sourcePages?.join(', ') || 1} with clear structural boundaries.`,
    `Connects foundational intuition directly to production engineering.`,
  ],
  termFor: (p) => p.topicRef || 'Embedding',
  metricFor: (p) => (p.recommendedLayout === 'data_chart' ? 'Recall@5 = 92%' : ''),
  visualSpecFor: (s) => buildFallbackVisualSpec(s),
  quiz: [
    { id: 'q1', question: 'Why do we add overlap between consecutive chunks?', options: ['To prevent splitting sentences and losing context at boundaries', 'To double file storage', 'To remove page numbers', 'To skip embedding'], correctIndex: 0, explanation: 'Overlap preserves context across chunk boundaries.', difficulty: 'easy', sourcePages: [1] },
    { id: 'q2', question: 'What does cosine similarity measure?', options: ['Directional alignment of two embedding vectors', 'File size in bytes', 'CPU clock speed', 'HTML tags'], correctIndex: 0, explanation: 'Cosine similarity measures semantic closeness.', difficulty: 'medium', sourcePages: [2] },
    { id: 'q3', question: 'What did hybrid search achieve on Recall@5?', options: ['92%', '12%', '40%', '5%'], correctIndex: 0, explanation: 'Page 4 reports 92% Recall@5 vs 68% baseline.', difficulty: 'medium', sourcePages: [4] },
    { id: 'q4', question: 'Which stage combines dense vector and keyword rankings?', options: ['Reciprocal Rank Fusion (RRF)', 'PDF upload', 'CSS styling', 'JWT signing'], correctIndex: 0, explanation: 'RRF merges both ranked lists cleanly.', difficulty: 'challenge', sourcePages: [3] },
    { id: 'q5', question: 'Why include source page citations in answers?', options: ['So claims can be verified against the source document', 'To increase word count', 'To hide errors', 'To skip retrieval'], correctIndex: 0, explanation: 'Citations enable factual verification.', difficulty: 'easy', sourcePages: [4] },
  ],
};

test('1. contextBuilder preserves full-document ordering and samples uniformly across long documents', () => {
  const pages = Array.from({ length: 30 }).map((_, idx) => ({
    page: idx + 1,
    heading: `Section ${idx + 1}`,
    text: `Page ${idx + 1} explains concept ${idx + 1} with formula metric ${idx * 3}% and detailed methodology. `.repeat(8),
  }));
  const chunks = makeChunks('long_doc', 'u1', pages);
  const { context, availablePages, totalChunksUsed } = buildStructuredContext(chunks, 8000);

  assert.ok(context.includes('[Page 1'));
  assert.ok(context.includes('[Page 30'), 'Tail pages must be preserved on large documents');
  assert.ok(availablePages.includes(1));
  assert.ok(availablePages.includes(30));
  assert.ok(totalChunksUsed < chunks.length);
});

test('2. All 16 visual layout types normalize, validate visualSpec, and enforce diversity', () => {
  assert.equal(normalizeLayoutType('text'), 'split_visual');
  assert.equal(normalizeLayoutType('key_takeaway'), 'big_statement');

  const rawSlides = LAYOUT_TYPES.map((layout, idx) => ({
    slideNumber: idx + 1,
    title: `Slide ${idx + 1}: ${layout}`,
    bullets: ['Point A: 45% improvement', 'Point B: lowers latency', 'Point C: grounded insight'],
    visualType: layout,
    slideTheme: idx === 0 ? 'dark' : 'light',
    sourcePages: [1],
  }));

  const diverse = enforceLayoutDiversity(rawSlides);
  assert.equal(diverse.length, LAYOUT_TYPES.length);
  for (const s of diverse) {
    const spec = validateVisualSpec(s);
    assert.ok(spec && typeof spec === 'object');
  }
});

test('3. 8-stage generateLesson produces complete 10-minute presentation with quiz, diagrams, and coverage report', async () => {
  const prevEntries = vectorStore.entries;
  try {
    vectorStore.entries = makeChunks('cs_rag_pdf', 'user_1', [
      { page: 1, heading: 'Chunking', text: 'Documents are split into 900-char chunks with 180-char overlap.' },
      { page: 2, heading: 'Embeddings', text: 'Each chunk becomes a 3072-dimensional vector using cosine similarity.' },
      { page: 3, heading: 'Hybrid Search', text: 'Reciprocal Rank Fusion merges vector and keyword search.' },
      { page: 4, heading: 'Benchmarks', text: 'Hybrid retrieval reaches 92% Recall@5 compared to 68% baseline.' },
    ]);

    const stagesSeen = [];
    const lesson = await generateLesson('cs_rag_pdf', 'rag_handbook.pdf', 'user_1', 10, {
      llmClient: createMockLlm(CS_FIXTURE),
      onProgress: (ev) => stagesSeen.push(ev.stageNumber),
    });

    assert.equal(lesson.title, 'How Retrieval-Augmented Generation Works');
    assert.ok(lesson.slides.length >= DURATION_CONFIG[10].minSlides);
    assert.ok(lesson.slides.length <= DURATION_CONFIG[10].maxSlides);
    assert.equal(lesson.metadata.pipelineStagesCompleted, 8);
    assert.ok(stagesSeen.includes(1) && stagesSeen.includes(8));

    // Check ending structure & quiz
    const visualTypes = lesson.slides.map((s) => s.visualType);
    assert.equal(visualTypes[0], 'hero_title');
    assert.ok(visualTypes.includes('concept_map'));
    assert.ok(visualTypes.includes('summary_revision'));
    assert.ok(visualTypes.includes('quiz'));
    assert.ok(lesson.quiz.length >= 5 && lesson.quiz.length <= 10);

    // Check light-first rule (mostly light slides)
    const darkSlides = lesson.slides.filter((s) => s.slideTheme === 'dark');
    assert.ok(darkSlides.length <= 2, 'Entire presentation must not be dark');

    // Check coverage report
    assert.ok(lesson.coverageReport.accuracyScore >= 90);
    assert.ok(lesson.metadata.actualWordCount > 0);
  } finally {
    vectorStore.entries = prevEntries;
  }
});

test('4. Duration validation rejects unsupported durations and supports 2, 5, 10, 15, 20 minutes', async () => {
  await assert.rejects(
    () => generateLesson('x', 'x.pdf', 'u1', 7),
    /Duration must be/
  );
  for (const d of [2, 5, 10, 15, 20]) {
    assert.ok(DURATION_CONFIG[d], `Missing config for ${d} min`);
  }
});

test('5. Quiz validator enforces 4 options and valid correctIndex', () => {
  const valid = validateQuiz(
    {
      questions: [
        { question: 'Q1?', options: ['A', 'B', 'C', 'D'], correctIndex: 2, explanation: 'Because C.' },
        { question: 'Q2?', options: ['A', 'B'], correctIndex: 9, explanation: 'Clamped index.' },
        { question: 'Q3?', options: ['A', 'B', 'C', 'D'], correctIndex: 1, explanation: 'Exp 3.' },
        { question: 'Q4?', options: ['A', 'B', 'C', 'D'], correctIndex: 0, explanation: 'Exp 4.' },
        { question: 'Q5?', options: ['A', 'B', 'C', 'D'], correctIndex: 3, explanation: 'Exp 5.' },
      ],
    },
    5,
    [1, 2]
  );
  assert.equal(valid.length, 5);
  assert.equal(valid[1].options.length, 4);
  assert.equal(valid[1].correctIndex, 0);
});

test('6. exportService.renderSlideToPng renders all 16 visual layouts cleanly without errors', async () => {
  const outDir = path.join(tmpdir(), `documind_png_test_${Date.now()}`);
  fs.mkdirSync(outDir, { recursive: true });

  try {
    for (let i = 0; i < LAYOUT_TYPES.length; i++) {
      const vt = LAYOUT_TYPES[i];
      const slide = {
        slideNumber: i + 1,
        title: `Testing Layout: ${vt}`,
        subtitle: 'Editorial visual verification',
        sectionTag: vt.replace('_', ' '),
        bullets: ['First clear point: 88%', 'Second point: 64%', 'Third point: 95%'],
        caption: 'Concise caption text',
        analogy: 'Like a library card catalog.',
        visualType: vt,
        slideTheme: i === 0 ? 'dark' : 'light',
        accentTheme: 'indigo',
        sourcePages: [1, 2],
      };
      slide.visualSpec = buildFallbackVisualSpec(slide);

      const pngPath = path.join(outDir, `slide_${i}_${vt}.png`);
      await renderSlideToPng(slide, i, pngPath);
      const stat = fs.statSync(pngPath);
      assert.ok(stat.size > 5000, `PNG for ${vt} should be non-trivial (${stat.size} bytes)`);
    }
  } finally {
    fs.rmSync(outDir, { recursive: true, force: true });
  }
});

test('7. validateAnalysis & validateLearningPath guard malformed fields cleanly', () => {
  const analysis = validateAnalysis(
    {
      coreTopics: [{ name: 'Topic A', summary: 'Summary A', sourcePages: [99] }],
      terminology: [{ term: 'Vector', simpleDefinition: 'List of numbers' }],
    },
    'sample.pdf',
    [1, 2, 3]
  );
  // Out-of-range page 99 should snap to nearest available page (3)
  assert.deepEqual(analysis.coreTopics[0].sourcePages, [3]);

  const lp = validateLearningPath(
    {
      presentationTitle: 'Sample Deck',
      plan: [
        { title: 'Intro', recommendedLayout: 'hero_title', slideTheme: 'dark', sourcePages: [1] },
        { title: 'Body 1', recommendedLayout: 'split_visual', slideTheme: 'dark', sourcePages: [2] },
        { title: 'Body 2', recommendedLayout: 'flowchart', slideTheme: 'dark', sourcePages: [2] },
        { title: 'Body 3', recommendedLayout: 'big_statement', slideTheme: 'dark', sourcePages: [3] },
      ],
    },
    DURATION_CONFIG[2],
    [1, 2, 3]
  );
  // Ensure quiz slide is auto-appended and at most 2 dark slides exist
  assert.ok(lp.plan.some((p) => p.recommendedLayout === 'quiz'));
  assert.ok(lp.plan.filter((p) => p.slideTheme === 'dark').length <= 2);
});
