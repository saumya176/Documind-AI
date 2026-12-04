import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { runEvaluationSuite, evaluateDatasetItem } from '../services/evaluationService.js';
import { evaluationDataset } from './dataset.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const resultsDir = path.join(__dirname, 'results');

const loadPreviousRun = () => {
  const files = fs.existsSync(resultsDir)
    ? fs.readdirSync(resultsDir).filter((file) => file.endsWith('.json')).sort()
    : [];

  if (!files.length) return null;
  const latest = files[files.length - 1];
  const content = fs.readFileSync(path.join(resultsDir, latest), 'utf8');
  return JSON.parse(content);
};

const compareRuns = (current, previous) => {
  if (!previous) {
    return { changed: false, message: 'No previous run available for comparison.' };
  }

  const currentSummary = current.summary;
  const previousSummary = previous.summary;
  const delta = {
    averageRecallAtK: (currentSummary.averageRecallAtK - previousSummary.averageRecallAtK).toFixed(3),
    averageCitationCorrectness: (currentSummary.averageCitationCorrectness - previousSummary.averageCitationCorrectness).toFixed(3),
    averageAnswerCorrectness: (currentSummary.averageAnswerCorrectness - previousSummary.averageAnswerCorrectness).toFixed(3),
    averageTotalMs: (currentSummary.averageTotalMs - previousSummary.averageTotalMs).toFixed(1),
  };

  return { changed: true, delta };
};

const formatDelta = (value) => {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return 'n/a';
  return `${numeric >= 0 ? '+' : ''}${numeric}`;
};

const main = () => {
  const baseline = runEvaluationSuite(evaluationDataset);
  fs.mkdirSync(resultsDir, { recursive: true });
  const fileName = `baseline-${Date.now()}.json`;
  const reportPath = path.join(resultsDir, fileName);
  fs.writeFileSync(reportPath, JSON.stringify(baseline, null, 2));

  const previous = loadPreviousRun();
  const comparison = compareRuns(baseline, previous);

  console.log('\n=== Evaluation Baseline ===');
  console.log(`Run: ${baseline.generatedAt}`);
  console.log(`Items: ${baseline.summary.totalItems}`);
  console.log(`Recall@3: ${baseline.summary.averageRecallAtK.toFixed(3)}`);
  console.log(`Citation correctness: ${baseline.summary.averageCitationCorrectness.toFixed(3)}`);
  console.log(`Answer correctness: ${baseline.summary.averageAnswerCorrectness.toFixed(3)}`);
  console.log(`Retrieval latency: ${baseline.summary.averageRetrievalMs.toFixed(1)} ms`);
  console.log(`Verification latency: ${baseline.summary.averageVerificationMs.toFixed(1)} ms`);
  console.log(`Total research latency: ${baseline.summary.averageTotalMs.toFixed(1)} ms`);
  console.log('\nAutomated claim metrics:');
  console.log(JSON.stringify(baseline.summary.automatedMetrics, null, 2));
  console.log('\nLLM-based judgments:');
  console.log(JSON.stringify(baseline.llmJudgments, null, 2));

  if (comparison.changed) {
    console.log('\nCompared with previous run:');
    console.log(`Recall@3: ${formatDelta(comparison.delta.averageRecallAtK)}`);
    console.log(`Citation correctness: ${formatDelta(comparison.delta.averageCitationCorrectness)}`);
    console.log(`Answer correctness: ${formatDelta(comparison.delta.averageAnswerCorrectness)}`);
    console.log(`Total ms: ${formatDelta(comparison.delta.averageTotalMs)}`);
  } else {
    console.log('\nNo previous run was found for comparison.');
  }

  const weakItem = baseline.results.reduce((best, item) => {
    const score = item.answerCorrectness * 0.6 + item.recallAtK * 0.4;
    return score < best.score ? { itemId: item.itemId, score } : best;
  }, { itemId: null, score: Number.POSITIVE_INFINITY });

  console.log('\nLargest weakness identified:');
  console.log(`${weakItem.itemId} has the lowest measured composite retrieval quality. Review the retrieval scope and evidence set for that question.`);
  console.log(`Report saved to ${reportPath}`);
};

main();
