/**
 * lessonPipeline/config.js
 *
 * Central configuration for the 8-stage DocuMind AI presentation pipeline.
 */

export const WPM = 135;

export const DURATION_CONFIG = {
  1: { targetWords: 140, minSlides: 4, maxSlides: 6, quizCount: 3, maxBatches: 1 },
  2: { targetWords: 280, minSlides: 5, maxSlides: 8, quizCount: 5, maxBatches: 2 },
  5: { targetWords: 680, minSlides: 8, maxSlides: 12, quizCount: 5, maxBatches: 2 },
  10: { targetWords: 1350, minSlides: 12, maxSlides: 18, quizCount: 6, maxBatches: 3 },
  15: { targetWords: 2025, minSlides: 16, maxSlides: 22, quizCount: 8, maxBatches: 4 },
  20: { targetWords: 2700, minSlides: 20, maxSlides: 28, quizCount: 10, maxBatches: 5 },
};

export const SUPPORTED_DURATIONS = new Set([1, 2, 5, 10, 15, 20]);

export const LAYOUT_TYPES = [
  'hero_title',
  'split_visual',
  'big_statement',
  'step_process',
  'timeline',
  'comparison',
  'before_after',
  'problem_solution',
  'architecture',
  'flowchart',
  'infographic',
  'data_chart',
  'concept_map',
  'real_world_example',
  'summary_revision',
  'quiz',
];

export const LEGACY_LAYOUT_ALIASES = {
  text: 'split_visual',
  key_takeaway: 'big_statement',
};

export const VALID_VISUAL_TYPES = new Set([
  ...LAYOUT_TYPES,
  ...Object.keys(LEGACY_LAYOUT_ALIASES),
]);

export const ILLUSTRATION_MOTIFS = new Set([
  'knowledge_layers',
  'neural_bridge',
  'blueprint_schematic',
  'balance_scale',
  'lens_discovery',
  'gear_pipeline',
  'signal_wave',
  'building_blocks',
  'compass_path',
  'shield_check',
]);

export const ACCENT_THEMES = [
  'indigo',
  'teal',
  'lavender',
  'slateBlue',
  'amber',
  'coral',
];

export const PIPELINE_STAGES = [
  { number: 1, key: 'analysis', label: 'Deep Document Analysis' },
  { number: 2, key: 'learning_path', label: 'Learning Path Design' },
  { number: 3, key: 'content', label: 'Educational Content Generation' },
  { number: 4, key: 'layout', label: 'Intelligent Layout Selection' },
  { number: 5, key: 'visuals', label: 'Diagram & Visual Architecture' },
  { number: 6, key: 'narration', label: 'Professor-Style Narration' },
  { number: 7, key: 'validation', label: 'Coverage & Accuracy Audit' },
  { number: 8, key: 'rendering', label: 'Final Presentation Assembly' },
];

export const MAX_CONTEXT_CHARS = 65000;
export const STAGE_TIMEOUT_MS = 90000;
export const BATCH_SIZE = 5;
