import test from 'node:test';
import assert from 'node:assert/strict';
import { assertResearchPdfSelection } from '../services/researchService.js';

test('research mode requires 2 to 20 PDFs', () => {
  assert.throws(() => assertResearchPdfSelection(['a']), /Select between 2 and 20/);
  assert.throws(
    () => assertResearchPdfSelection(Array.from({ length: 21 }, (_, i) => `p${i}`)),
    /Select between 2 and 20/
  );
  assert.doesNotThrow(() => assertResearchPdfSelection(['a', 'b']));
});

test('access control helper rejects duplicate PDF IDs in selection', () => {
  assert.throws(() => assertResearchPdfSelection(['pdf1', 'pdf1', 'pdf2']), /Duplicate PDFs/);
});
