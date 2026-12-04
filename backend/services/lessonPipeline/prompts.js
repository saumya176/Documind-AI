/**
 * lessonPipeline/prompts.js
 *
 * Carefully engineered prompts for each stage of the 8-stage
 * DocuMind AI educational presentation pipeline.
 */

import { LAYOUT_TYPES, WPM } from './config.js';

export const buildAnalysisPrompt = (context, pdfName, availablePages) => `You are an expert academic researcher, curriculum architect, and master educator.
Deeply analyze the ENTIRE document provided below before any slides are written. Do NOT produce a superficial summary—extract the complete conceptual anatomy so a beginner can truly master the material.

DOCUMENT NAME: ${pdfName}
AVAILABLE SOURCE PAGES/SECTIONS: [${availablePages.join(', ')}]

━━━ DOCUMENT CONTENT ━━━
${context}
━━━━━━━━━━━━━━━━━━━━━━━

Return ONLY valid JSON matching this exact structure:
{
  "documentTitle": "Clear, engaging title for this subject",
  "subjectDomain": "e.g. Computer Science, Finance, Biology, Engineering",
  "difficultyLevel": "Introductory | Intermediate | Advanced",
  "targetAudience": "Who benefits most and what background is assumed (assume zero prior knowledge)",
  "bigPictureSummary": "2-3 sentence intuitive overview of what this document teaches and why it matters",
  "coreTopics": [
    {
      "id": "topic_1",
      "name": "Topic name",
      "summary": "Clear explanation of the core idea",
      "difficulty": "foundational | intermediate | advanced",
      "subtopics": ["subtopic 1", "subtopic 2"],
      "prerequisites": ["What must be understood first"],
      "sourcePages": [1, 2]
    }
  ],
  "conceptRelationships": [
    {
      "from": "Concept A",
      "to": "Concept B",
      "relation": "enables | requires | contrasts_with | feeds_into | solves"
    }
  ],
  "terminology": [
    {
      "term": "Technical term from document",
      "simpleDefinition": "Plain-English explanation for a complete beginner",
      "technicalContext": "How the document uses it precisely",
      "sourcePages": [1]
    }
  ],
  "formulasAndData": [
    {
      "kind": "formula | statistic | table | metric",
      "name": "Name of formula, table, or metric",
      "valueOrExpression": "Exact numbers, formula, or table values from document",
      "significance": "Why this number/formula matters",
      "sourcePages": [2]
    }
  ],
  "methodologiesAndProcesses": [
    {
      "name": "Algorithm, workflow, architecture, or methodology name",
      "steps": ["Step 1", "Step 2", "Step 3"],
      "sourcePages": [3]
    }
  ],
  "examplesAndCaseStudies": [
    {
      "title": "Example or case study title",
      "description": "Concrete details from the document",
      "sourcePages": [4]
    }
  ],
  "logicalFlow": [
    "1. First foundational idea...",
    "2. Next concept that builds on it..."
  ]
}

STRICT RULES:
- Ground every fact, formula, statistic, and page number in the document text above.
- Never invent numbers, percentages, or page numbers not present in [Page N] / [Slide N] markers.
- Extract ALL important topics across the beginning, middle, and end of the document.`;

export const buildLearningPathPrompt = (analysis, durationMinutes, durationCfg) => `You are an award-winning university professor and instructional designer.
Design a structured, progressive-disclosure learning path for a ${durationMinutes}-minute narrated educational presentation.

TARGET DURATION: ${durationMinutes} minute(s) (~${durationCfg.targetWords} spoken words total at ${WPM} WPM)
SLIDE COUNT RANGE: between ${durationCfg.minSlides} and ${durationCfg.maxSlides} slides

DOCUMENT ANALYSIS:
${JSON.stringify(analysis, null, 2)}

AVAILABLE LAYOUT TYPES:
${LAYOUT_TYPES.join(', ')}

PEDAGOGICAL RULES:
1. Slide 1 MUST be "hero_title" (hook + big picture + why this topic matters).
2. Next slides MUST teach prerequisites & foundational intuition BEFORE advanced mechanics. Never introduce jargon before defining it simply!
3. Break complex mechanisms, architectures, or algorithms across 2–3 slides (e.g., Intuition/Analogy → Architecture/Flow → Worked Example/Data).
4. Give difficult or dense topics more slides and higher targetWords.
5. Select DIVERSE layouts based on content — NEVER use the same layout twice in a row:
   - Technical system/components -> "architecture"
   - Algorithm/workflow/decision logic -> "flowchart" or "step_process"
   - Numbers/tables/metrics/benchmarks -> "data_chart" or "infographic"
   - Contrasting two approaches -> "comparison", "before_after", or "problem_solution"
   - Abstract concept -> "real_world_example" or "split_visual"
   - Historical or sequential progression -> "timeline"
   - Core breakthrough insight -> "big_statement"
6. The FINAL 3 slides MUST end the learning journey strongly:
   - Concept Map ("concept_map") showing how all major concepts connect
   - Visual Summary & Things to Remember ("summary_revision")
   - Knowledge-Check Quiz ("quiz")
7. Use a light-first aesthetic ("light" for almost all slides; "dark" selectively on at most 1–2 slides such as slide 1 "hero_title" or one dramatic "big_statement").

Return ONLY valid JSON:
{
  "presentationTitle": "Compelling educational title",
  "subtitle": "Clear 1-line subtitle describing what the learner will master",
  "learningOutcomes": ["By the end, you will understand...", "..."],
  "plan": [
    {
      "slideNumber": 1,
      "title": "Slide headline",
      "pedagogicalRole": "hook | prerequisite | intuition | deep_dive | process | comparison | data | example | concept_map | summary | quiz",
      "topicRef": "Which coreTopic this teaches",
      "learningObjective": "What the student grasps from this slide",
      "teachingFocus": ["simple_definition", "why_needed", "problem_solved", "analogy", "step_by_step", "example", "technical_detail", "takeaway"],
      "recommendedLayout": "one of the layout types above",
      "slideTheme": "light | dark",
      "targetWords": 90,
      "sourcePages": [1]
    }
  ]
}`;

export const buildSlideContentBatchPrompt = (batchPlan, analysis, contextExcerpt, pdfName) => `You are a master educator and editorial presentation writer for DocuMind AI.
Write clear, accurate, beginner-friendly slide content for this batch of slides from "${pdfName}".

FULL LEARNING OUTCOMES:
${JSON.stringify(analysis.learningOutcomes || [], null, 2)}

KEY TERMINOLOGY REFERENCE:
${JSON.stringify(analysis.terminology.slice(0, 14), null, 2)}

FORMULAS & DATA REFERENCE:
${JSON.stringify(analysis.formulasAndData.slice(0, 12), null, 2)}

SLIDES TO GENERATE IN THIS BATCH:
${JSON.stringify(batchPlan, null, 2)}

GROUNDING DOCUMENT EXCERPTS:
${contextExcerpt}

Return ONLY valid JSON:
{
  "slides": [
    {
      "slideNumber": 1,
      "title": "Meaningful, crisp slide title (max 10 words)",
      "subtitle": "1-line explanatory subtitle that frames the concept clearly",
      "sectionTag": "Short 1-3 word pill label e.g. Foundation, Architecture, Example",
      "bullets": [
        "Concise, high-clarity point (max 18 words, zero walls of text)",
        "Another clear point grounded in the document"
      ],
      "keyTerms": [
        {
          "term": "Term introduced on this slide",
          "simpleDefinition": "Beginner-friendly 1-sentence definition"
        }
      ],
      "analogy": "Optional relatable everyday analogy (clearly a teaching aid, e.g. 'Like a library index card...')",
      "example": "Concrete practical example grounded in or illustrating the document",
      "formulaOrMetric": "Exact formula or key quantitative figure from the document if relevant, else empty string",
      "takeaway": "Single memorable key takeaway sentence",
      "caption": "Short on-screen summary caption (max 12 words)",
      "visualType": "Keep or refine recommendedLayout from plan",
      "slideTheme": "light | dark",
      "sourcePages": [1]
    }
  ]
}

STRICT CONTENT QUALITY RULES:
- Never overcrowd a slide: 2 to 4 concise bullets (max 18 words each).
- Never sacrifice conceptual clarity: explain WHY the concept exists and HOW it works in simple English.
- Never introduce technical terms without putting them in keyTerms with a simpleDefinition.
- Never invent statistics, formulas, or facts not supported by the excerpts. Analogies go strictly in "analogy" so they are clearly separated from document facts!
- Cite ONLY real page/section numbers from the excerpts.`;

export const buildVisualSpecBatchPrompt = (batchSlides, analysis) => `You are a senior presentation art director and information designer.
Design a structured, readable "visualSpec" diagram/chart/visual payload for each slide below so the renderer creates bespoke diagrams, charts, concept maps, comparisons, and illustrations instead of plain text boxes.

CONCEPT RELATIONSHIPS FROM DOCUMENT:
${JSON.stringify(analysis.conceptRelationships.slice(0, 12), null, 2)}

FORMULAS & DATA FROM DOCUMENT:
${JSON.stringify(analysis.formulasAndData.slice(0, 10), null, 2)}

SLIDES TO DESIGN VISUALS FOR:
${JSON.stringify(
  batchSlides.map((s) => ({
    slideNumber: s.slideNumber,
    title: s.title,
    subtitle: s.subtitle,
    visualType: s.visualType,
    bullets: s.bullets,
    analogy: s.analogy,
    example: s.example,
    formulaOrMetric: s.formulaOrMetric,
    takeaway: s.takeaway,
  })),
  null,
  2
)}

SCHEMAS BY visualType (produce the matching visualSpec shape for each slide's visualType):
1. "hero_title": { "illustrationMotif": "knowledge_layers|neural_bridge|blueprint_schematic|compass_path", "highlights": ["3 short topic chips"], "estimatedReadTime": "e.g. 10-Min Guided Lesson" }
2. "split_visual": { "illustrationMotif": "knowledge_layers|neural_bridge|blueprint_schematic|balance_scale|lens_discovery|gear_pipeline|signal_wave|building_blocks|compass_path|shield_check", "calloutTitle": "Short label", "calloutText": "Analogy or core visual insight", "visualPoints": ["2-3 short visual callouts"] }
3. "big_statement": { "statement": "Impactful 1-2 sentence central insight", "supportingContext": "Brief supporting explanation" }
4. "step_process": { "steps": [{ "stepNumber": 1, "label": "Short title (<=5 words)", "detail": "Clear step action", "stateTag": "Input|Step 2|Output" }] } (3-5 steps)
5. "timeline": { "orientation": "horizontal|vertical", "events": [{ "marker": "Phase 1", "title": "Milestone", "description": "What happens" }] } (3-5 events)
6. "comparison": { "leftTitle": "Subject A", "rightTitle": "Subject B", "rows": [{ "criterion": "Dimension", "leftValue": "A detail", "rightValue": "B detail" }] } (3-4 rows)
7. "before_after": { "beforeTitle": "Before / Traditional", "afterTitle": "After / Proposed", "beforePoints": ["..."], "afterPoints": ["..."], "transformationLabel": "Key Shift" }
8. "problem_solution": { "problemTitle": "The Challenge", "problemPoints": ["..."], "solutionTitle": "The Solution", "solutionPoints": ["..."], "impactNote": "Resulting benefit" }
9. "architecture": { "nodes": [{ "id": "n1", "label": "Component (<=4 words)", "role": "What it does", "layer": "input|core|storage|output" }], "edges": [{ "from": "n1", "to": "n2", "label": "data/signal" }] } (3-6 nodes)
10. "flowchart": { "nodes": [{ "id": "f1", "label": "Action or question?", "kind": "start|process|decision|end" }], "edges": [{ "from": "f1", "to": "f2", "label": "Yes/Next" }] } (3-6 nodes)
11. "infographic": { "metrics": [{ "value": "Short stat/badge e.g. 94% or 3x or Step 1", "label": "Metric name", "detail": "Concise explanation" }] } (3-4 metrics, grounded in document!)
12. "data_chart": { "chartType": "bar|horizontal_bar|line|donut", "unit": "% or ms or units", "chartTitle": "Descriptive chart title", "dataPoints": [{ "label": "Short label", "value": 42, "displayValue": "42%", "note": "Brief context" }] } (ONLY use real numeric values from the document! If no numeric data exists, change visualType to "infographic" or "comparison")
13. "concept_map": { "nodes": [{ "id": "center", "label": "Central Theme", "isCenter": true }, { "id": "c1", "label": "Concept", "isCenter": false }], "edges": [{ "from": "center", "to": "c1", "label": "relationship verb" }] } (5-7 nodes)
14. "real_world_example": { "illustrationMotif": "balance_scale|neural_bridge|building_blocks", "analogyTitle": "Everyday Analogy", "analogyBody": "Relatable intuition", "technicalTitle": "How It Works in Practice", "technicalBody": "Concrete mechanism" }
15. "summary_revision": { "rememberPoints": ["4-5 essential takeaways to remember"], "nextStepNote": "Encouraging bridge to the quiz" }
16. "quiz": { "previewQuestions": ["2-3 teaser questions from the lesson"] }

Return ONLY valid JSON:
{
  "visuals": [
    {
      "slideNumber": 1,
      "visualType": "confirmed or improved visualType",
      "visualSpec": { }
    }
  ]
}

CRITICAL: Keep all node labels, chart labels, and criterion labels concise so diagrams are clean and readable with zero text overlap.`;

export const buildNarrationBatchPrompt = (batchSlides, allSlidesOutline, durationMinutes, pdfName) => `You are an inspiring, deeply knowledgeable university professor teaching "${pdfName}" to a smart student who has ZERO prior background in this topic.

PRESENTATION OUTLINE (for smooth slide-to-slide transitions):
${allSlidesOutline.map((s) => `Slide ${s.slideNumber}: ${s.title} (${s.visualType})`).join('\n')}

TARGET PRESENTATION DURATION: ${durationMinutes} minute(s) (~${Math.round(durationMinutes * 135)} words total across ALL ${allSlidesOutline.length} slides)

SLIDES IN THIS BATCH (write narration for each):
${JSON.stringify(
  batchSlides.map((s) => ({
    slideNumber: s.slideNumber,
    title: s.title,
    subtitle: s.subtitle,
    visualType: s.visualType,
    bullets: s.bullets,
    keyTerms: s.keyTerms,
    analogy: s.analogy,
    example: s.example,
    formulaOrMetric: s.formulaOrMetric,
    takeaway: s.takeaway,
    visualSpec: s.visualSpec,
    sourcePages: s.sourcePages,
    targetWords: s.targetWords || 85,
  })),
  null,
  2
)}

Return ONLY valid JSON:
{
  "narrations": [
    {
      "slideNumber": 1,
      "narration": "Natural spoken teacher script..."
    }
  ]
}

NARRATION GUIDELINES:
1. Sound like a passionate, warm teacher speaking aloud — NEVER like someone reading bullet points off a slide!
2. Connect from the previous slide ("Now that we understand X, let's look at...") and smoothly set up the next slide at the end.
3. Explicitly walk the student through what is visible on the slide — e.g. "If you look at the diagram...", "Notice in this comparison...", "On this chart...".
4. Define any technical term in everyday language before diving into details.
5. Weave in the analogy ("Think of it like...") and practical example naturally, while grounding facts in the document ("As the document explains on page X...").
6. STRICT WORD BUDGET: Stay within ±15% of each slide's "targetWords" value (do NOT write long essays per slide) so the full presentation fits cleanly inside ${durationMinutes} minute(s).`;

export const buildQuizPrompt = (analysis, slides, quizCount, availablePages) => `You are an educational assessment designer.
Create a ${quizCount}-question Knowledge-Check Quiz (between 5 and 10 questions) to test genuine conceptual understanding of "${analysis.documentTitle}".

CORE TOPICS & DATA FROM DOCUMENT:
${JSON.stringify(
  {
    coreTopics: analysis.coreTopics,
    terminology: analysis.terminology.slice(0, 10),
    formulasAndData: analysis.formulasAndData.slice(0, 8),
    slidesCovered: slides.map((s) => ({ slideNumber: s.slideNumber, title: s.title, takeaway: s.takeaway, sourcePages: s.sourcePages })),
  },
  null,
  2
)}

AVAILABLE SOURCE PAGES: [${availablePages.join(', ')}]

Return ONLY valid JSON:
{
  "questions": [
    {
      "id": "q_1",
      "question": "Clear, conceptual or applied question grounded in the presentation",
      "options": ["Option A", "Option B", "Option C", "Option D"],
      "correctIndex": 0,
      "explanation": "Clear 1-2 sentence explanation of why the answer is right and why distractors are wrong",
      "difficulty": "easy | medium | challenge",
      "sourcePages": [1]
    }
  ]
}

RULES:
- Provide exactly ${Math.max(5, Math.min(10, quizCount))} high-quality multiple-choice questions.
- Mix conceptual understanding ("why does X happen?"), terminology, and practical application questions.
- Every question and answer MUST be factually grounded in the document.`;

export const buildCoverageAuditPrompt = (analysis, slides) => `You are an academic quality auditor verifying educational accuracy and coverage.
Compare the extracted document topics/data against the generated presentation slides.

DOCUMENT TOPICS & KEY DATA (Stage 1):
${JSON.stringify(
  {
    coreTopics: analysis.coreTopics.map((t) => ({ name: t.name, subtopics: t.subtopics, sourcePages: t.sourcePages })),
    formulasAndData: analysis.formulasAndData.map((f) => ({ name: f.name, valueOrExpression: f.valueOrExpression, sourcePages: f.sourcePages })),
    terminology: analysis.terminology.slice(0, 12).map((t) => t.term),
  },
  null,
  2
)}

GENERATED SLIDES:
${JSON.stringify(
  slides.map((s) => ({
    slideNumber: s.slideNumber,
    title: s.title,
    bullets: s.bullets,
    formulaOrMetric: s.formulaOrMetric,
    takeaway: s.takeaway,
    sourcePages: s.sourcePages,
  })),
  null,
  2
)}

Return ONLY valid JSON:
{
  "coveredTopics": ["Topic names clearly taught in the slides"],
  "missedTopics": ["Any major topic from coreTopics that was omitted, or empty array"],
  "accuracyScore": 95,
  "groundingNotes": "Brief 1-2 sentence assessment of factual accuracy and beginner clarity",
  "recommendedFix": null
}

If an essential coreTopic was completely missed, optionally set "recommendedFix" to:
{
  "title": "Missing topic slide title",
  "subtitle": "Clear subtitle",
  "bullets": ["Concise grounded bullet 1", "Concise grounded bullet 2", "Concise grounded bullet 3"],
  "takeaway": "Key takeaway",
  "caption": "Short caption",
  "narration": "Teacher narration explaining this missing topic simply and connecting it to the lesson.",
  "sourcePages": [1]
}`;
