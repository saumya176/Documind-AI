import test from 'node:test';
import assert from 'node:assert/strict';
import {
  VERIFICATION_STATUS,
  validateCitationId,
  validateExcerpt,
  validateClaimCitations,
  computeVerificationSummary,
  resolveVerificationStatus,
} from '../services/citationValidator.js';

const evidenceMap = new Map([
  [
    'pdf1:1',
    {
      chunkId: 'pdf1:1',
      pdfId: 'pdf1',
      pdfName: 'Doc A.pdf',
      pageNumber: 2,
      chunkNumber: 1,
      text: 'The system uses MongoDB and Express for backend services.',
    },
  ],
  [
    'pdf2:3',
    {
      chunkId: 'pdf2:3',
      pdfId: 'pdf2',
      pdfName: 'Doc B.pdf',
      pageNumber: 5,
      chunkNumber: 3,
      text: 'The backend relies on PostgreSQL only.',
    },
  ],
]);

test('validateCitationId accepts known evidence IDs', () => {
  const result = validateCitationId('pdf1:1', evidenceMap);
  assert.equal(result.valid, true);
  assert.equal(result.record.pdfName, 'Doc A.pdf');
});

test('validateCitationId rejects unknown evidence IDs', () => {
  const result = validateCitationId('pdf9:99', evidenceMap);
  assert.equal(result.valid, false);
});

test('validateExcerpt accepts substring from source text', () => {
  const record = evidenceMap.get('pdf1:1');
  const result = validateExcerpt('MongoDB and Express', record);
  assert.equal(result.valid, true);
});

test('validateExcerpt rejects fabricated excerpt', () => {
  const record = evidenceMap.get('pdf1:1');
  const result = validateExcerpt('Uses Oracle database exclusively', record);
  assert.equal(result.valid, false);
});

test('resolveVerificationStatus marks supported claim with valid citations', () => {
  const resolved = resolveVerificationStatus({
    modelStatus: 'SUPPORTED',
    citationValidation: { hasValidCitation: true, invalid: [] },
    excerptValidation: { valid: true },
    modelMalformed: false,
    timedOut: false,
  });
  assert.equal(resolved.status, VERIFICATION_STATUS.SUPPORTED);
});

test('resolveVerificationStatus marks contradicted claim only with valid conflicting excerpt', () => {
  const resolved = resolveVerificationStatus({
    modelStatus: 'CONTRADICTED',
    citationValidation: { hasValidCitation: true, invalid: [] },
    excerptValidation: { valid: true },
    modelMalformed: false,
    timedOut: false,
  });
  assert.equal(resolved.status, VERIFICATION_STATUS.CONTRADICTED);
});

test('resolveVerificationStatus distinguishes contradiction without valid excerpt as insufficient', () => {
  const resolved = resolveVerificationStatus({
    modelStatus: 'CONTRADICTED',
    citationValidation: { hasValidCitation: true, invalid: [] },
    excerptValidation: { valid: false },
    modelMalformed: false,
    timedOut: false,
  });
  assert.equal(resolved.status, VERIFICATION_STATUS.INSUFFICIENT_EVIDENCE);
});

test('resolveVerificationStatus marks malformed model output as unverified', () => {
  const resolved = resolveVerificationStatus({
    modelStatus: 'SUPPORTED',
    citationValidation: { hasValidCitation: true, invalid: [] },
    excerptValidation: { valid: true },
    modelMalformed: true,
    timedOut: false,
  });
  assert.equal(resolved.status, VERIFICATION_STATUS.UNVERIFIED);
});

test('resolveVerificationStatus treats missing citation validation as insufficient evidence', () => {
  const resolved = resolveVerificationStatus({
    modelStatus: 'SUPPORTED',
    citationValidation: undefined,
    excerptValidation: { valid: true },
    modelMalformed: false,
    timedOut: false,
  });
  assert.equal(resolved.status, VERIFICATION_STATUS.INSUFFICIENT_EVIDENCE);
  assert.equal(resolved.flags.missingEvidence, true);
});

test('validateClaimCitations flags invalid citations', () => {
  const result = validateClaimCitations(
    { citationIds: ['pdf1:1', 'bad:id'] },
    evidenceMap
  );
  assert.equal(result.hasValidCitation, true);
  assert.equal(result.invalid.length, 1);
});

test('computeVerificationSummary counts statuses', () => {
  const summary = computeVerificationSummary([
    { status: VERIFICATION_STATUS.SUPPORTED, flags: {} },
    { status: VERIFICATION_STATUS.CONTRADICTED, flags: {} },
    { status: VERIFICATION_STATUS.INSUFFICIENT_EVIDENCE, flags: { invalidCitations: ['x'] } },
    { status: VERIFICATION_STATUS.UNVERIFIED, flags: {} },
  ]);
  assert.equal(summary.totalClaimsChecked, 4);
  assert.equal(summary.supported, 1);
  assert.equal(summary.contradicted, 1);
  assert.equal(summary.insufficientEvidence, 1);
  assert.equal(summary.unverified, 1);
  assert.equal(summary.invalidCitationFlags, 1);
});
