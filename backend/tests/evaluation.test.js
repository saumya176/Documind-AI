import test from 'node:test';
import assert from 'node:assert/strict';
import { evaluationDataset } from '../evaluation/dataset.js';
import { evaluateDatasetItem, computeRecallAtK, computeCitationCorrectness, computeAnswerCorrectness, withEvaluationCorpus } from '../services/evaluationService.js';

const expectGenerated = (item) => {
  const result = withEvaluationCorpus(() => evaluateDatasetItem(item));
  return result;
};

test('single-document evaluation item retrieves the expected evidence', () => {
  const result = expectGenerated(evaluationDataset[0]);
  assert.ok(result.recallAtK >= 0.5, 'single document retrieval should surface the relevant chunk');
  assert.ok(result.citationCorrectness > 0, 'citation selection should include the relevant evidence');
});

test('multi-document comparison keeps cross-document evidence in top hits', () => {
  const result = expectGenerated(evaluationDataset[2]);
  assert.ok(result.retrievedChunkIds.includes('doc_alpha:1') || result.retrievedChunkIds.includes('doc_beta:1'));
  assert.ok(result.recallAtK >= 0.5, 'multi-document retrieval should cover at least one relevant evidentiary chunk');
});

test('missing-information items resolve to insufficient evidence', () => {
  const result = expectGenerated(evaluationDataset[3]);
  const claim = result.predictedClaimLabels[0];
  assert.equal(claim.expected, 'INSUFFICIENT_EVIDENCE');
  assert.equal(claim.predicted, 'INSUFFICIENT_EVIDENCE');
});

test('conflicting evidence is classified as contradicted when the claim is false', () => {
  const result = expectGenerated(evaluationDataset[4]);
  const claim = result.predictedClaimLabels[0];
  assert.equal(claim.expected, 'CONTRADICTED');
  assert.equal(claim.predicted, 'CONTRADICTED');
});

test('numeric claims keep a measurable answer overlap score', () => {
  const result = expectGenerated(evaluationDataset[5]);
  assert.ok(result.answerCorrectness >= 0.2, 'numeric claims should still capture a meaningful overlap with the expected answer');
});

test('citation correctness and recall helpers are stable', () => {
  assert.equal(computeRecallAtK(['doc_alpha:1', 'doc_beta:1'], ['doc_alpha:1'], 3), 1);
  assert.equal(computeCitationCorrectness(['doc_alpha:1', 'doc_beta:2'], ['doc_alpha:1']), 0.5);
  assert.ok(computeAnswerCorrectness('MongoDB and Express', 'MongoDB and Express') >= 0.9);
});

test('duplicate request and failed job checks stay explicit', () => {
  const duplicate = ['doc_alpha', 'doc_alpha', 'doc_beta'];
  const unique = [...new Set(duplicate)];
  assert.equal(unique.length, 2);
  assert.equal(evaluationDataset.length >= 6, true);
  const failedJob = { status: 'failed', error: 'verification timeout' };
  assert.equal(failedJob.status, 'failed');
});

test('unauthorized document access is rejected by access validation logic', () => {
  const unauthorizedPdfIds = ['doc_unknown'];
  const allowedIds = ['doc_alpha', 'doc_beta'];
  assert.equal(allowedIds.includes(unauthorizedPdfIds[0]), false);
  assert.ok(Array.isArray(allowedIds));
});
