import test from 'node:test';
import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import EmbeddedChunk from '../models/EmbeddedChunk.js';
import { vectorStore, VectorStore } from '../utils/vectorStore.js';
import { migrateVectorStore } from '../scripts/migrateVectorStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/pdf-chatbot';

// Generate synthetic 3072-dimensional normalized embeddings from text
const createMockEmbedding = (text) => {
  const vec = new Array(3072).fill(0);
  const words = String(text).toLowerCase().split(/\s+/).filter(Boolean);
  for (const word of words) {
    let hash = 0;
    for (let i = 0; i < word.length; i++) {
      hash = (hash * 31 + word.charCodeAt(i)) >>> 0;
    }
    const idx = hash % 3072;
    vec[idx] += 1;
  }
  const mag = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0));
  return mag ? vec.map((v) => v / mag) : vec;
};

// Unique test run prefix to keep tests isolated
const RUN_ID = `test_${Date.now()}`;
const TEST_USER_A = new mongoose.Types.ObjectId();
const TEST_USER_B = new mongoose.Types.ObjectId();
const TEST_DOC_1 = new mongoose.Types.ObjectId();
const TEST_DOC_2 = new mongoose.Types.ObjectId();

test.before(async () => {
  if (mongoose.connection.readyState !== 1) {
    await mongoose.connect(MONGO_URI);
  }
  // Clear any existing test data for these IDs
  await EmbeddedChunk.deleteMany({ userId: { $in: [TEST_USER_A, TEST_USER_B] } });
});

test.after(async () => {
  // Clean up test data and close connection so test runner exits
  if (mongoose.connection.readyState === 1) {
    await EmbeddedChunk.deleteMany({ userId: { $in: [TEST_USER_A, TEST_USER_B] } });
    await mongoose.disconnect();
  }
});

test('1. Embedding persistence in MongoDB via vectorStore.addMany', async () => {
  const testChunks = [
    {
      pdfId: TEST_DOC_1,
      userId: TEST_USER_A,
      pdfName: 'system_architecture.pdf',
      chunkId: `${TEST_DOC_1}:1`,
      chunkNumber: 1,
      sourceType: 'pdf',
      pageNumber: 2,
      sectionHeading: 'Microservices Overview',
      text: 'DocuMind AI uses MongoDB Atlas Vector Search for scalable document intelligence and semantic retrieval.',
      tokenCount: 22,
      embedding: createMockEmbedding('DocuMind AI uses MongoDB Atlas Vector Search for scalable document intelligence and semantic retrieval.'),
    },
    {
      pdfId: TEST_DOC_1,
      userId: TEST_USER_A,
      pdfName: 'system_architecture.pdf',
      chunkId: `${TEST_DOC_1}:2`,
      chunkNumber: 2,
      sourceType: 'pdf',
      pageNumber: 3,
      sectionHeading: 'Data Ingestion',
      text: 'Documents are processed via chunkDocumentSections and embedded using Google Gemini 3072-dimensional vectors.',
      tokenCount: 20,
      embedding: createMockEmbedding('Documents are processed via chunkDocumentSections and embedded using Google Gemini 3072-dimensional vectors.'),
    },
  ];

  await vectorStore.addMany(testChunks);

  const stored = await EmbeddedChunk.find({ pdfId: TEST_DOC_1 }).lean();
  assert.equal(stored.length, 2, 'Both chunks must be persisted in MongoDB');
  assert.equal(stored[0].embedding.length, 3072, 'Embedding must be preserved at 3072 dimensions');
  assert.equal(stored[0].pdfName, 'system_architecture.pdf');
  assert.equal(stored[0].pageNumber, 2);
  assert.equal(stored[0].sectionHeading, 'Microservices Overview');
});

test('2. Successful vector retrieval with confidence score and citations', async () => {
  const query = 'MongoDB Atlas Vector Search semantic retrieval';
  const queryEmb = createMockEmbedding(query);

  const hits = await vectorStore.search(query, queryEmb, 5, TEST_USER_A, TEST_DOC_1);
  assert.ok(hits.length > 0, 'Retrieval must return relevant hits');
  assert.equal(hits[0].chunkId, `${TEST_DOC_1}:1`);
  assert.equal(hits[0].pageNumber, 2);
  assert.equal(hits[0].sectionHeading, 'Microservices Overview');
  assert.ok(hits[0].vectorScore !== undefined || hits[0].rrfScore !== undefined, 'Hits must retain ranking score');
});

test('3. User isolation and document ownership (Tenant Isolation)', async () => {
  const secretDoc = new mongoose.Types.ObjectId();
  const bobChunks = [
    {
      pdfId: secretDoc,
      userId: TEST_USER_B,
      pdfName: 'financial_secrets.pdf',
      chunkId: `${secretDoc}:1`,
      chunkNumber: 1,
      sourceType: 'pdf',
      pageNumber: 1,
      text: 'Confidential corporate acquisitions and undisclosed Q4 revenue projections.',
      embedding: createMockEmbedding('Confidential corporate acquisitions and undisclosed Q4 revenue projections.'),
    },
  ];

  await vectorStore.addMany(bobChunks);

  const query = 'confidential corporate acquisitions';
  const queryEmb = createMockEmbedding(query);

  // User A searches for User B's confidential terms across all docs
  const hitsA = await vectorStore.search(query, queryEmb, 5, TEST_USER_A, 'all');
  assert.equal(hitsA.length, 0, "User A MUST NOT retrieve User B's documents under any query");

  // User B searches and can retrieve their document
  const hitsB = await vectorStore.search(query, queryEmb, 5, TEST_USER_B, 'all');
  assert.ok(hitsB.length > 0, 'User B must retrieve their own document');
  assert.equal(hitsB[0].chunkId, `${secretDoc}:1`);
});

test('4. Multi-document retrieval vs single-document restricted retrieval', async () => {
  const doc2Chunks = [
    {
      pdfId: TEST_DOC_2,
      userId: TEST_USER_A,
      pdfName: 'database_benchmarks.xlsx',
      chunkId: `${TEST_DOC_2}:1`,
      chunkNumber: 1,
      sourceType: 'xlsx',
      sheetName: 'Performance',
      rowNumber: 14,
      text: 'Database benchmarks: Atlas Vector Search provides sub-second p99 latency for hybrid RAG retrieval.',
      embedding: createMockEmbedding('Database benchmarks: Atlas Vector Search provides sub-second p99 latency for hybrid RAG retrieval.'),
    },
  ];

  await vectorStore.addMany(doc2Chunks);

  const query = 'Atlas Vector Search hybrid retrieval latency';
  const queryEmb = createMockEmbedding(query);

  // Search across all documents for User A
  const allHits = await vectorStore.search(query, queryEmb, 5, TEST_USER_A, 'all');
  const pdfIdsInHits = new Set(allHits.map((h) => h.pdfId.toString()));
  assert.ok(pdfIdsInHits.has(TEST_DOC_1.toString()) || pdfIdsInHits.has(TEST_DOC_2.toString()));

  // Restrict search to TEST_DOC_2 only
  const doc2Hits = await vectorStore.search(query, queryEmb, 5, TEST_USER_A, TEST_DOC_2);
  assert.ok(doc2Hits.every((h) => h.pdfId.toString() === TEST_DOC_2.toString()), 'Only TEST_DOC_2 chunks allowed');

  // Search across specific multi-document array: [TEST_DOC_1, TEST_DOC_2]
  const scopedHits = await vectorStore.search(query, queryEmb, 5, TEST_USER_A, null, [TEST_DOC_1, TEST_DOC_2]);
  assert.ok(scopedHits.length > 0);
  assert.ok(scopedHits.every((h) => [TEST_DOC_1.toString(), TEST_DOC_2.toString()].includes(h.pdfId.toString())));
});

test('5. Empty search results handling for unrelated queries', async () => {
  const query = 'astrophysics quantum tunneling in neutron stars';
  // orthogonal zero-like embedding with high minSim
  const dummyEmbedding = new Array(3072).fill(0);
  dummyEmbedding[3000] = 1.0;

  const hits = await vectorStore.search(query, dummyEmbedding, 5, TEST_USER_A, TEST_DOC_1);
  assert.equal(Array.isArray(hits), true);
  assert.equal(hits.length, 0, 'Unrelated query must return empty array without errors');
});

test('6. Duplicate upload prevention and re-indexing idempotency', async () => {
  const initialCount = await EmbeddedChunk.countDocuments({ pdfId: TEST_DOC_1 });
  assert.equal(initialCount, 2);

  // Simulate reprocessing the same document with modified text in chunk 1
  const updatedChunks = [
    {
      pdfId: TEST_DOC_1,
      userId: TEST_USER_A,
      pdfName: 'system_architecture.pdf',
      chunkId: `${TEST_DOC_1}:1`,
      chunkNumber: 1,
      sourceType: 'pdf',
      pageNumber: 2,
      sectionHeading: 'Updated Architecture',
      text: 'Updated text content for re-indexing test.',
      tokenCount: 12,
      embedding: createMockEmbedding('Updated text content for re-indexing test.'),
    },
  ];

  // Using addMany with same chunkId should upsert rather than duplicate
  await vectorStore.addMany(updatedChunks);

  const newCount = await EmbeddedChunk.countDocuments({ pdfId: TEST_DOC_1 });
  assert.equal(newCount, 2, 'Total chunk count must NOT increase on re-indexing');

  const updatedChunk = await EmbeddedChunk.findOne({ chunkId: `${TEST_DOC_1}:1` }).lean();
  assert.equal(updatedChunk.sectionHeading, 'Updated Architecture');
  assert.equal(updatedChunk.text, 'Updated text content for re-indexing test.');
});

test('7. Document deletion cascade purges all chunks and embeddings', async () => {
  const countBefore = await EmbeddedChunk.countDocuments({ pdfId: TEST_DOC_2 });
  assert.equal(countBefore, 1);

  await vectorStore.removeByPdfId(TEST_DOC_2);

  const countAfter = await EmbeddedChunk.countDocuments({ pdfId: TEST_DOC_2 });
  assert.equal(countAfter, 0, 'All chunks for deleted document must be purged from database');

  const hitsAfter = await vectorStore.search('benchmarks', createMockEmbedding('benchmarks'), 5, TEST_USER_A, TEST_DOC_2);
  assert.equal(hitsAfter.length, 0, 'Deleted document must return 0 hits in search');
});

test('8. Database and vector error handling (graceful fallback on empty/missing embedding)', async () => {
  // Empty embedding vector
  const resultEmpty = await vectorStore.search('test', [], 5, TEST_USER_A, TEST_DOC_1);
  assert.equal(Array.isArray(resultEmpty), true, 'Must handle empty embedding gracefully');

  // Null embedding
  const resultNull = await vectorStore.search('test', null, 5, TEST_USER_A, TEST_DOC_1);
  assert.equal(Array.isArray(resultNull), true, 'Must handle null embedding gracefully');

  // Cosine similarity mathematical validation
  assert.equal(vectorStore.cosineSimilarity([], []), 0);
  assert.equal(vectorStore.cosineSimilarity([1, 0], [0, 1]), 0);
  assert.equal(Math.round(vectorStore.cosineSimilarity([1, 1], [1, 1])), 1);
});

test('9. Migration idempotency (running migration twice produces identical chunk counts)', async () => {
  const firstRun = await migrateVectorStore({ dryRun: false, verbose: false });
  assert.ok(firstRun.totalRecords > 0);
  const count1 = await EmbeddedChunk.countDocuments();

  const secondRun = await migrateVectorStore({ dryRun: false, verbose: false });
  const count2 = await EmbeddedChunk.countDocuments();

  assert.equal(count1, count2, 'Second migration run must be completely idempotent with 0 duplicate records');
  assert.equal(secondRun.upsertedCount, 0, 'Second run must upsert 0 new chunks');
});

test('10. RAG responses retain accurate multi-source attribution and citations', async () => {
  const sample = await EmbeddedChunk.findOne({ pdfName: { $exists: true } }).lean();
  assert.ok(sample, 'Must have at least one indexed document chunk');

  const hits = await vectorStore.search(sample.text.slice(0, 50), sample.embedding, 3, sample.userId, sample.pdfId);
  assert.ok(hits.length > 0);

  const hit = hits[0];
  assert.ok(hit.pdfName, 'Source attribution must include document name');
  assert.ok(hit.chunkNumber >= 1, 'Chunk number must be valid');
  assert.ok(hit.sourceType, 'Source type must be preserved (e.g. pdf, docx, xlsx, pptx)');
});
