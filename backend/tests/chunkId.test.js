import test from 'node:test';
import assert from 'node:assert/strict';
import { makeChunkId, parseChunkId } from '../utils/chunkId.js';

test('makeChunkId and parseChunkId are reversible', () => {
  const id = makeChunkId('abc123', 7);
  assert.equal(id, 'abc123:7');
  const parsed = parseChunkId(id);
  assert.deepEqual(parsed, { pdfId: 'abc123', chunkNumber: 7 });
});

test('parseChunkId rejects malformed IDs', () => {
  assert.equal(parseChunkId('invalid'), null);
  assert.equal(parseChunkId(''), null);
});
