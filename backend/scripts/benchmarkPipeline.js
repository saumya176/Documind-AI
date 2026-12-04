import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { fileURLToPath } from 'url';

import { extractDocumentContent, computeFileHash } from '../services/documentExtractor.js';
import { chunkDocumentSections, buildEmbeddingChunks } from '../services/pdfService.js';
import { vectorStore } from '../utils/vectorStore.js';
import EmbeddedChunk from '../models/EmbeddedChunk.js';
import EmbeddingCache from '../models/EmbeddingCache.js';
import Pdf from '../models/Pdf.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/pdf-chatbot';

const formatMs = (ms) => `${(ms).toFixed(1)} ms`;
const formatMem = (bytes) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;

const findCandidateFiles = () => {
  const candidates = [];
  const searchDirs = [
    path.join(__dirname, '..'),
    path.join(__dirname, '..', 'uploads'),
  ];

  for (const dir of searchDirs) {
    if (!fs.existsSync(dir)) continue;
    const files = fs.readdirSync(dir);
    for (const file of files) {
      const fullPath = path.join(dir, file);
      if (fs.statSync(fullPath).isFile() && (file.endsWith('.pdf') || file.endsWith('.pptx'))) {
        candidates.push({ filename: file, path: fullPath, size: fs.statSync(fullPath).size });
      }
    }
  }

  // Sort by file size descending so we test representative files
  return candidates.sort((a, b) => b.size - a.size);
};

export async function runPipelineBenchmark() {
  console.log('='.repeat(70));
  console.log('DocuMind AI: Pipeline Optimization & Performance Benchmark');
  console.log('='.repeat(70));

  await mongoose.connect(MONGO_URI);
  console.log('Connected to MongoDB Atlas\n');

  const files = findCandidateFiles();
  if (!files.length) {
    console.warn('No sample PDF/PPTX files found for benchmarking.');
    await mongoose.disconnect();
    return;
  }

  const testFile = files.find(f => f.filename.endsWith('.pdf')) || files[0];
  console.log(`Primary Benchmark File: ${testFile.filename} (${(testFile.size / 1024).toFixed(1)} KB)`);

  const mockUserId = new mongoose.Types.ObjectId();
  const benchmarkPdfId = new mongoose.Types.ObjectId();

  const memBefore = process.memoryUsage().heapUsed;

  // ─── STAGE 1: Text Extraction ──────────────────────────────────────────────
  console.log('\n--- 1. Text Extraction Benchmark ---');
  const tExtractStart = performance.now();
  const extraction = await extractDocumentContent(testFile.path, testFile.filename, 'application/pdf');
  const tExtractEnd = performance.now();
  const extractionMs = tExtractEnd - tExtractStart;
  console.log(`Extraction Time:    ${formatMs(extractionMs)}`);
  console.log(`Extracted Sections: ${extraction.sections.length}`);
  console.log(`Document Type:      ${extraction.metadata.fileType}`);
  console.log(`Total Characters:   ${extraction.metadata.totalCharacters || 0}`);
  console.log(`Content Hash:       ${extraction.metadata.contentHash?.substring(0, 16)}...`);

  // ─── STAGE 2: Chunking ──────────────────────────────────────────────────────
  console.log('\n--- 2. Semantic Chunking Benchmark ---');
  const tChunkStart = performance.now();
  const chunks = chunkDocumentSections(extraction.sections, testFile.filename);
  const tChunkEnd = performance.now();
  const chunkingMs = tChunkEnd - tChunkStart;
  console.log(`Chunking Time:      ${formatMs(chunkingMs)}`);
  console.log(`Generated Chunks:   ${chunks.length}`);
  console.log(`Average Token Count:${Math.round(chunks.reduce((s, c) => s + c.tokenCount, 0) / chunks.length)} tokens/chunk`);

  // ─── STAGE 3: Embedding Generation (Cache Miss vs Cache Hit) ───────────────
  console.log('\n--- 3. Embedding Generation Benchmark ---');
  
  // Pick sample slice of 10 chunks to compare live network call vs cache hit accurately
  const sampleChunks = chunks.slice(0, Math.min(chunks.length, 10));

  // Run 3A: Cold Embedding (or standard API call)
  console.log(`Embedding ${sampleChunks.length} chunks (First Run)...`);
  const tEmbed1Start = performance.now();
  const vectors1 = await buildEmbeddingChunks(sampleChunks, benchmarkPdfId, mockUserId, testFile.filename);
  const tEmbed1End = performance.now();
  const embed1Ms = tEmbed1End - tEmbed1Start;
  console.log(`First Run Duration: ${formatMs(embed1Ms)} (${vectors1.length} vectors, ${vectors1[0]?.embedding?.length || 0}-dim)`);

  // Run 3B: Warm Embedding (Cache Hit)
  console.log(`Embedding same ${sampleChunks.length} chunks (Second Run / Cache Hit)...`);
  const tEmbed2Start = performance.now();
  const vectors2 = await buildEmbeddingChunks(sampleChunks, benchmarkPdfId, mockUserId, testFile.filename);
  const tEmbed2End = performance.now();
  const embed2Ms = tEmbed2End - tEmbed2Start;
  console.log(`Second Run Duration (Cached): ${formatMs(embed2Ms)}`);
  const speedup = embed1Ms > 0 ? (embed1Ms / Math.max(embed2Ms, 0.1)).toFixed(1) : '1.0';
  console.log(`Cache Acceleration:           ${speedup}x faster`);

  // ─── STAGE 4: MongoDB Vector Store Batch Upsert ─────────────────────────────
  console.log('\n--- 4. Database Vector Indexing Benchmark ---');
  const tIndexStart = performance.now();
  await vectorStore.addMany(vectors1);
  const tIndexEnd = performance.now();
  const indexingMs = tIndexEnd - tIndexStart;
  console.log(`Vector DB Bulk Upsert: ${formatMs(indexingMs)}`);

  // ─── STAGE 5: Vector Search Latency ─────────────────────────────────────────
  console.log('\n--- 5. Vector Search Query Benchmark ---');
  const query = 'system architecture overview';
  const queryVector = vectors1[0].embedding;
  const tSearchStart = performance.now();
  const hits = await vectorStore.search(query, queryVector, 5, mockUserId, benchmarkPdfId);
  const tSearchEnd = performance.now();
  const searchMs = tSearchEnd - tSearchStart;
  console.log(`Retrieval Latency:     ${formatMs(searchMs)}`);
  console.log(`Hits Surfaced:         ${hits.length}`);

  // ─── STAGE 6: Content Hash Deduplication ────────────────────────────────────
  console.log('\n--- 6. Deduplication Check Benchmark ---');
  const hash = computeFileHash(testFile.path);
  const tDedupStart = performance.now();
  const existingPdf = await Pdf.findOne({ contentHash: hash });
  const tDedupEnd = performance.now();
  console.log(`Content Hash Dedup Check: ${formatMs(tDedupEnd - tDedupStart)}`);

  // Memory Usage
  const memAfter = process.memoryUsage().heapUsed;
  const peakMem = process.memoryUsage().rss;

  console.log('\n' + '='.repeat(70));
  console.log('SUMMARY BENCHMARK REPORT');
  console.log('='.repeat(70));
  console.log(`Document:              ${testFile.filename} (${(testFile.size / 1024).toFixed(1)} KB)`);
  console.log(`Sections Extracted:    ${extraction.sections.length}`);
  console.log(`Chunks Created:        ${chunks.length}`);
  console.log(`Extraction Time:       ${formatMs(extractionMs)}`);
  console.log(`Chunking Time:         ${formatMs(chunkingMs)}`);
  console.log(`Embedding Time (10):   ${formatMs(embed1Ms)} (Cold) vs ${formatMs(embed2Ms)} (Cached) -> ${speedup}x speedup`);
  console.log(`DB Vector Upsert Time: ${formatMs(indexingMs)}`);
  console.log(`Vector Search Latency: ${formatMs(searchMs)}`);
  console.log(`Peak Process RSS:      ${formatMem(peakMem)}`);
  console.log('='.repeat(70));

  // Cleanup benchmark test data
  await EmbeddedChunk.deleteMany({ userId: mockUserId });
  await mongoose.disconnect();
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  runPipelineBenchmark()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('Benchmark failed:', err);
      process.exit(1);
    });
}
