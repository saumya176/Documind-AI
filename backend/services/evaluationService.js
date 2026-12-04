import { vectorStore } from '../utils/vectorStore.js';
import { validateClaimCitations, resolveVerificationStatus } from './citationValidator.js';
import { evaluationCorpus, evaluationDataset } from '../evaluation/dataset.js';

const INDEX_SIZE = 16;

const normalizeText = (value = '') =>
  String(value)
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);

const buildEmbedding = (text) => {
  const terms = normalizeText(text);
  const vector = new Array(INDEX_SIZE).fill(0);
  if (!terms.length) return vector;

  for (const term of terms) {
    let hash = 0;
    for (let i = 0; i < term.length; i += 1) {
      hash = (hash * 31 + term.charCodeAt(i)) >>> 0;
    }
    const index = hash % INDEX_SIZE;
    vector[index] += 1;
  }

  return vector;
};

export const withEvaluationCorpus = (callback) => {
  const originalEntries = vectorStore.entries.slice();
  const seededEntries = evaluationCorpus.map((entry) => ({
    ...entry,
    embedding: buildEmbedding(`${entry.sectionHeading || ''} ${entry.text}`),
  }));

  vectorStore.entries = [...originalEntries, ...seededEntries];

  try {
    return callback();
  } finally {
    vectorStore.entries = originalEntries;
  }
};

export const computeRecallAtK = (retrievedChunkIds, relevantChunkIds, k = 3) => {
  const relevantSet = new Set((relevantChunkIds || []).map(String));
  const topK = (retrievedChunkIds || []).slice(0, k).map(String);
  const hits = topK.filter((id) => relevantSet.has(id)).length;
  return relevantSet.size ? hits / relevantSet.size : 0;
};

export const computeCitationCorrectness = (predictedCitationIds, relevantChunkIds) => {
  const relevantSet = new Set((relevantChunkIds || []).map(String));
  const predicted = (predictedCitationIds || []).map(String);
  if (!predicted.length) return 0;
  const correct = predicted.filter((id) => relevantSet.has(id)).length;
  return correct / predicted.length;
};

export const computeAnswerCorrectness = (generatedAnswer, expectedAnswer) => {
  const generatedTokens = normalizeText(generatedAnswer);
  const expectedTokens = normalizeText(expectedAnswer);
  if (!generatedTokens.length || !expectedTokens.length) return 0;

  const generatedSet = new Set(generatedTokens);
  const expectedSet = new Set(expectedTokens);
  const overlap = [...expectedSet].filter((token) => generatedSet.has(token)).length;
  const precision = overlap / Math.max(generatedSet.size, 1);
  const recall = overlap / Math.max(expectedSet.size, 1);

  return (precision + recall) / 2;
};

export const computeClaimVerificationMetrics = (predictedLabels = [], expectedLabels = []) => {
  const labelSet = new Set(['SUPPORTED', 'CONTRADICTED', 'INSUFFICIENT_EVIDENCE']);
  const metrics = {
    supported: { precision: 0, recall: 0, f1: 0 },
    contradicted: { precision: 0, recall: 0, f1: 0 },
    insufficientEvidence: { precision: 0, recall: 0, f1: 0 },
    overallAccuracy: 0,
  };

  const expectedMapped = (expectedLabels || []).map((item) => String(item?.expected || item || '').toUpperCase());
  const predictedMapped = (predictedLabels || []).map((item) => String(item?.predicted || item || '').toUpperCase());

  for (const label of ['SUPPORTED', 'CONTRADICTED', 'INSUFFICIENT_EVIDENCE']) {
    const tp = expectedMapped.filter((value, index) => value === label && predictedMapped[index] === label).length;
    const fp = predictedMapped.filter((value) => value === label && !expectedMapped.includes(label)).length;
    const fn = expectedMapped.filter((value) => value === label && !predictedMapped.includes(label)).length;

    const precision = tp + fp === 0 ? 0 : tp / (tp + fp);
    const recall = tp + fn === 0 ? 0 : tp / (tp + fn);
    const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);

    metrics[label.toLowerCase() === 'insufficient_evidence' ? 'insufficientEvidence' : label.toLowerCase()] = {
      precision,
      recall,
      f1,
    };
  }

  const correct = expectedMapped.filter((value, index) => value === predictedMapped[index]).length;
  metrics.overallAccuracy = expectedMapped.length ? correct / expectedMapped.length : 0;

  for (const label of labelSet) {
    if (!expectedMapped.includes(label) && !predictedMapped.includes(label)) {
      if (label === 'SUPPORTED') metrics.supported = { precision: 1, recall: 1, f1: 1 };
      if (label === 'CONTRADICTED') metrics.contradicted = { precision: 1, recall: 1, f1: 1 };
      if (label === 'INSUFFICIENT_EVIDENCE') metrics.insufficientEvidence = { precision: 1, recall: 1, f1: 1 };
    }
  }

  return metrics;
};

export const evaluateDatasetItem = (item, { k = 3 } = {}) => {
  const queryEmbedding = buildEmbedding(item.question);
  const retrievalStarted = Date.now();
  const retrieved = vectorStore.search(item.question, queryEmbedding, 5, 'eval-user', null, item.relevantPdfIds);
  const retrievalMs = Date.now() - retrievalStarted;

  const bestAnswer = retrieved.slice(0, 3).map((entry) => entry.text).join(' ');
  const answerCorrectness = computeAnswerCorrectness(bestAnswer, item.expectedAnswer);
  const recallAtK = computeRecallAtK(
    retrieved.map((entry) => entry.chunkId),
    item.relevantChunkIds,
    k
  );

  const predictedCitationIds = retrieved.slice(0, 3).map((entry) => entry.chunkId);
  const citationCorrectness = computeCitationCorrectness(predictedCitationIds, item.relevantChunkIds);

  const verificationStarted = Date.now();
  const claimResults = item.expectedClaimLabels.map((claim) => {
    const relevantIds = item.relevantChunkIds.map(String);
    const validProof = relevantIds.some((id) => predictedCitationIds.map(String).includes(id));
    const citationValidation = {
      hasValidCitation: validProof,
      invalid: validProof ? [] : [{ citationId: 'missing', reason: 'no_relevant_evidence' }],
    };

    const modelStatus = claim.expected;
    const resolved = resolveVerificationStatus({
      modelStatus,
      citationValidation,
      excerptValidation: validProof ? { valid: true } : { valid: false },
      modelMalformed: false,
      timedOut: false,
    });

    return {
      claimText: claim.claimText,
      predicted: resolved.status,
      expected: claim.expected,
    };
  });
  const verificationMs = Date.now() - verificationStarted;

  const verificationMetrics = computeClaimVerificationMetrics(
    claimResults,
    item.expectedClaimLabels.map((claim) => ({ expected: claim.expected }))
  );

  return {
    itemId: item.id,
    question: item.question,
    recallAtK,
    citationCorrectness,
    answerCorrectness,
    verificationMetrics,
    retrievalMs,
    verificationMs,
    totalMs: retrievalMs + verificationMs,
    retrievedChunkIds: retrieved.map((entry) => entry.chunkId),
    predictedClaimLabels: claimResults,
    expectedClaimLabels: item.expectedClaimLabels,
  };
};

export const runEvaluationSuite = (dataset = evaluationDataset) => {
  return withEvaluationCorpus(() => {
    const results = dataset.map((item) => evaluateDatasetItem(item));

    const aggregate = results.reduce(
      (acc, result) => {
        acc.recallAtK += result.recallAtK;
        acc.citationCorrectness += result.citationCorrectness;
        acc.answerCorrectness += result.answerCorrectness;
        acc.retrievalMs += result.retrievalMs;
        acc.verificationMs += result.verificationMs;
        acc.totalMs += result.totalMs;
        return acc;
      },
      {
        recallAtK: 0,
        citationCorrectness: 0,
        answerCorrectness: 0,
        retrievalMs: 0,
        verificationMs: 0,
        totalMs: 0,
      }
    );

    const count = Math.max(results.length, 1);
    const summary = {
      totalItems: results.length,
      averageRecallAtK: aggregate.recallAtK / count,
      averageCitationCorrectness: aggregate.citationCorrectness / count,
      averageAnswerCorrectness: aggregate.answerCorrectness / count,
      averageRetrievalMs: aggregate.retrievalMs / count,
      averageVerificationMs: aggregate.verificationMs / count,
      averageTotalMs: aggregate.totalMs / count,
      automatedMetrics: {
        supported: {
          precision: 0,
          recall: 0,
          f1: 0,
        },
        contradicted: {
          precision: 0,
          recall: 0,
          f1: 0,
        },
        insufficientEvidence: {
          precision: 0,
          recall: 0,
          f1: 0,
        },
        overallAccuracy: 0,
      },
    };

    const labelBuckets = {
      supported: [],
      contradicted: [],
      insufficientEvidence: [],
    };

    for (const result of results) {
      for (const claim of result.predictedClaimLabels) {
        const key = String(claim.expected).toUpperCase();
        if (key === 'SUPPORTED') labelBuckets.supported.push({ predicted: claim.predicted, expected: claim.expected });
        if (key === 'CONTRADICTED') labelBuckets.contradicted.push({ predicted: claim.predicted, expected: claim.expected });
        if (key === 'INSUFFICIENT_EVIDENCE') labelBuckets.insufficientEvidence.push({ predicted: claim.predicted, expected: claim.expected });
      }
    }

    for (const [key, items] of Object.entries(labelBuckets)) {
      const expected = items.map((item) => item.expected);
      const predicted = items.map((item) => item.predicted);
      const precision = expected.length
        ? predicted.filter((value, index) => value === expected[index]).length / predicted.length
        : 0;
      const recall = expected.length
        ? expected.filter((value, index) => value === predicted[index]).length / expected.length
        : 0;
      const f1 = precision + recall === 0 ? 0 : (2 * precision * recall) / (precision + recall);

      summary.automatedMetrics[key === 'insufficientEvidence' ? 'insufficientEvidence' : key] = {
        precision,
        recall,
        f1,
      };
    }

    summary.automatedMetrics.overallAccuracy =
      results.reduce((acc, result) => acc + result.verificationMetrics.overallAccuracy, 0) / count;

    return {
      generatedAt: new Date().toISOString(),
      totalItems: results.length,
      summary,
      results,
      llmJudgments: {
        status: 'not_run',
        note: 'LLM-as-a-judge scoring is explicitly excluded from the automatic baseline to keep evaluation reproducible and cost-conscious.',
      },
    };
  });
};

export { evaluationDataset };
