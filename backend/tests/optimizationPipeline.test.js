import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import mongoose from 'mongoose';
import dotenv from 'dotenv';

import { computeFileHash, extractDocumentContent } from '../services/documentExtractor.js';
import { progressManager } from '../utils/progressManager.js';
import { EmbeddingCache } from '../models/EmbeddingCache.js';
import { batchEmbedRequest } from '../utils/gemini.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const tempDir = path.join(__dirname, 'temp_opt_test');

dotenv.config({ path: path.join(__dirname, '../.env') });

test.before(async () => {
  if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
  if (process.env.MONGO_URI && mongoose.connection.readyState === 0) {
    await mongoose.connect(process.env.MONGO_URI);
  }
});

test.after(async () => {
  if (fs.existsSync(tempDir)) {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
  // Clean up any test cache entries
  try {
    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }
  } catch (err) {
    // ignore
  }
});

test('1. computeFileHash produces stable SHA-256 digest for identical content', () => {
  const filePath1 = path.join(tempDir, 'file1.txt');
  const filePath2 = path.join(tempDir, 'file2.txt');
  const content = 'DocuMind AI high-performance content hash test.';

  fs.writeFileSync(filePath1, content);
  fs.writeFileSync(filePath2, content);

  const hash1 = computeFileHash(filePath1);
  const hash2 = computeFileHash(filePath2);

  assert.ok(hash1);
  assert.equal(hash1.length, 64);
  assert.equal(hash1, hash2);

  // Different content produces different hash
  const filePath3 = path.join(tempDir, 'file3.txt');
  fs.writeFileSync(filePath3, content + ' modified');
  const hash3 = computeFileHash(filePath3);
  assert.notEqual(hash1, hash3);
});

test('2. ProgressManager registers clients, emits SSE events, and cleans up on complete', () => {
  const jobId = 'test-job-' + Date.now();
  const events = [];

  const mockRes = {
    write: (data) => {
      events.push(data);
    },
    end: () => {},
    on: (event, handler) => {},
  };

  progressManager.registerClient(jobId, mockRes);

  progressManager.updateProgress(jobId, {
    stage: 'extracting',
    currentFile: 'test.pdf',
    fileIndex: 1,
    totalFiles: 2,
    percent: 25,
  });

  progressManager.updateProgress(jobId, {
    stage: 'embedding',
    currentFile: 'test.pdf',
    chunksEmbedded: 10,
    totalChunks: 20,
    percent: 60,
  });

  progressManager.updateProgress(jobId, { stage: 'completed', percent: 100, success: true });

  assert.ok(events.length >= 3);
  assert.ok(events.some((e) => e.includes('"stage":"extracting"')));
  assert.ok(events.some((e) => e.includes('"stage":"embedding"')));
  assert.ok(events.some((e) => e.includes('"stage":"completed"')));

  const finalJob = progressManager.getJob(jobId);
  assert.ok(finalJob);
  assert.equal(finalJob.stage, 'completed');
  assert.equal(finalJob.percent, 100);
});

test('3. EmbeddingCache persists and retrieves 3072-dimensional embeddings', async () => {
  if (mongoose.connection.readyState !== 1) {
    return; // skip if no db connection
  }

  const testText = 'TEST_OPT_ Embedding cache verification chunk text.';
  const testEmbedding = new Array(3072).fill(0.01234);
  const contentHash = crypto.createHash('sha256').update('gemini-embedding-001:3072:' + testText).digest('hex');

  // Upsert test cache record
  await EmbeddingCache.findOneAndUpdate(
    { contentHash },
    {
      contentHash,
      model: 'gemini-embedding-001',
      dimensions: 3072,
      embedding: testEmbedding,
    },
    { upsert: true, new: true }
  );

  // Retrieve cached record
  const cached = await EmbeddingCache.findOne({ contentHash }).lean();
  assert.ok(cached);
  assert.equal(cached.dimensions, 3072);
  assert.equal(cached.embedding.length, 3072);
  assert.equal(cached.contentHash, contentHash);

  // Clean up
  await EmbeddingCache.deleteOne({ contentHash });
});

test('4. extractDocumentContent rejects corrupted and empty files gracefully', async () => {
  const emptyPath = path.join(tempDir, 'empty.pdf');
  fs.writeFileSync(emptyPath, Buffer.alloc(0));

  await assert.rejects(
    async () => {
      await extractDocumentContent(emptyPath, 'empty.pdf', 'application/pdf');
    },
    { message: /empty/i }
  );

  const corruptedPath = path.join(tempDir, 'corrupt.pdf');
  fs.writeFileSync(corruptedPath, 'Not a valid PDF header content at all.');

  await assert.rejects(
    async () => {
      await extractDocumentContent(corruptedPath, 'corrupt.pdf', 'application/pdf');
    }
  );
});

test('5. batchEmbedRequest validates 3072-dimensions and utilizes cache', async () => {
  if (!process.env.GEMINI_API_KEY || mongoose.connection.readyState !== 1) {
    return; // skip if offline
  }

  const uniqueText = `TEST_OPT_ Unique prompt for batch test ${Date.now()}`;
  
  // 1st run: misses cache, calls Gemini API
  const progressReports = [];
  const res1 = await batchEmbedRequest([uniqueText], {
    onProgress: (p) => progressReports.push(p),
  });

  assert.equal(res1.length, 1);
  assert.equal(res1[0].length, 3072);
  assert.ok(progressReports.length > 0);

  // 2nd run: should hit cache instantly
  const startCached = Date.now();
  const res2 = await batchEmbedRequest([uniqueText]);
  const cachedDuration = Date.now() - startCached;

  assert.equal(res2.length, 1);
  assert.equal(res2[0].length, 3072);
  assert.deepEqual(res1[0], res2[0]);

  // Verify it exists in the database cache
  const contentHash = crypto.createHash('sha256').update('gemini-embedding-001:3072:' + uniqueText).digest('hex');
  const cachedRecord = await EmbeddingCache.findOne({ contentHash }).lean();
  assert.ok(cachedRecord, 'Expected embedding to be persisted in EmbeddingCache');
  assert.equal(cachedRecord.dimensions, 3072);

  // Clean up cache entry
  await EmbeddingCache.deleteOne({ contentHash });
});
