import dotenv from 'dotenv';
import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import EmbeddedChunk from '../models/EmbeddedChunk.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/pdf-chatbot';
const EXPECTED_DIMENSIONS = 3072;

const parseArgs = () => {
  const args = process.argv.slice(2);
  const options = {
    dryRun: false,
    batchSize: 50,
    verify: true,
    file: path.join(__dirname, '..', 'data', 'vector-store.json'),
  };

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--dry-run') {
      options.dryRun = true;
    } else if (arg.startsWith('--batch-size=')) {
      options.batchSize = parseInt(arg.split('=')[1], 10) || 50;
    } else if (arg === '--batch-size' && args[i + 1]) {
      options.batchSize = parseInt(args[++i], 10) || 50;
    } else if (arg.startsWith('--file=')) {
      options.file = path.resolve(arg.split('=')[1]);
    } else if (arg === '--no-verify') {
      options.verify = false;
    }
  }

  return options;
};

const toMongoFilterId = (val) => {
  if (!val) return val;
  const str = String(val);
  if (mongoose.Types.ObjectId.isValid(str) && str.length === 24) {
    return new mongoose.Types.ObjectId(str);
  }
  return str;
};

export async function migrateVectorStore(options = {}) {
  const {
    dryRun = false,
    batchSize = 50,
    verify = true,
    file = path.join(__dirname, '..', 'data', 'vector-store.json'),
    verbose = true,
  } = options;

  const startTime = Date.now();

  if (verbose) {
    console.log('='.repeat(60));
    console.log(`Starting Vector Store Migration${dryRun ? ' [DRY RUN MODE]' : ''}`);
    console.log(`Source File: ${file}`);
    console.log(`Batch Size:  ${batchSize}`);
    console.log('='.repeat(60));
  }

  if (!fs.existsSync(file)) {
    throw new Error(`Vector store source file not found: ${file}`);
  }

  const raw = fs.readFileSync(file, 'utf8').trim();
  if (!raw) {
    if (verbose) console.log('Vector store file is empty. Nothing to migrate.');
    return { total: 0, valid: 0, migrated: 0 };
  }

  const entries = JSON.parse(raw);
  if (!Array.isArray(entries)) {
    throw new Error('Vector store file does not contain a JSON array.');
  }

  if (verbose) console.log(`Loaded ${entries.length} records from JSON file. Validating schema & embeddings...`);

  const validDocs = [];
  const invalidDocs = [];

  for (let idx = 0; idx < entries.length; idx++) {
    const entry = entries[idx];
    const errors = [];

    if (!entry.pdfId) errors.push('missing pdfId');
    if (!entry.userId) errors.push('missing userId');
    if (typeof entry.chunkNumber !== 'number') errors.push('missing or invalid chunkNumber');
    if (!entry.text || typeof entry.text !== 'string') errors.push('missing or invalid text');

    if (!Array.isArray(entry.embedding)) {
      errors.push('embedding is not an array');
    } else if (entry.embedding.length !== EXPECTED_DIMENSIONS) {
      errors.push(`embedding length (${entry.embedding.length}) !== expected (${EXPECTED_DIMENSIONS})`);
    } else {
      const hasNaN = entry.embedding.some((v) => typeof v !== 'number' || Number.isNaN(v));
      if (hasNaN) errors.push('embedding contains NaN or non-number elements');
    }

    if (errors.length > 0) {
      invalidDocs.push({ index: idx, chunkId: entry.chunkId || `${entry.pdfId}:${entry.chunkNumber}`, errors });
      continue;
    }

    const chunkId = entry.chunkId || `${entry.pdfId}:${entry.chunkNumber}`;
    const doc = {
      pdfId: toMongoFilterId(entry.pdfId),
      userId: toMongoFilterId(entry.userId),
      chunkId,
      pdfName: entry.pdfName || 'unknown',
      chunkNumber: entry.chunkNumber,
      sourceType: entry.sourceType || 'pdf',
      pageNumber: entry.pageNumber ?? null,
      slideNumber: entry.slideNumber ?? null,
      sheetName: entry.sheetName ?? null,
      rowNumber: entry.rowNumber ?? null,
      paragraphNumber: entry.paragraphNumber ?? null,
      sectionHeading: entry.sectionHeading ?? null,
      isHeadingChunk: Boolean(entry.isHeadingChunk),
      text: entry.text,
      tokenCount: entry.tokenCount || Math.ceil(entry.text.length / 4),
      embedding: entry.embedding,
    };

    validDocs.push(doc);
  }

  if (verbose) {
    console.log(`Validation complete: ${validDocs.length} valid records, ${invalidDocs.length} invalid records.`);
    if (invalidDocs.length > 0) {
      console.warn('Sample invalid records:', JSON.stringify(invalidDocs.slice(0, 3), null, 2));
    }
  }

  if (dryRun) {
    if (verbose) {
      console.log('\n[DRY RUN] No database writes were performed.');
      console.log('Summary:');
      console.log(`- Total Records Evaluated: ${entries.length}`);
      console.log(`- Valid for Migration:     ${validDocs.length}`);
      console.log(`- Invalid Records:         ${invalidDocs.length}`);
    }
    return {
      total: entries.length,
      valid: validDocs.length,
      invalid: invalidDocs.length,
      migrated: 0,
      dryRun: true,
    };
  }

  // Connect to MongoDB
  await mongoose.connect(MONGO_URI);
  if (verbose) console.log(`Connected to MongoDB Atlas: ${mongoose.connection.name}`);

  // Idempotent insertion using bulkWrite with upsert
  let upsertedCount = 0;
  let modifiedCount = 0;
  let matchedCount = 0;

  const totalBatches = Math.ceil(validDocs.length / batchSize);
  for (let b = 0; b < totalBatches; b++) {
    const batch = validDocs.slice(b * batchSize, (b + 1) * batchSize);
    const ops = batch.map((doc) => ({
      updateOne: {
        filter: { chunkId: doc.chunkId },
        update: { $set: doc },
        upsert: true,
      },
    }));

    const result = await EmbeddedChunk.bulkWrite(ops, { ordered: false });
    upsertedCount += result.upsertedCount || 0;
    modifiedCount += result.modifiedCount || 0;
    matchedCount += result.matchedCount || 0;

    if (verbose) {
      const percent = Math.round(((b + 1) / totalBatches) * 100);
      console.log(`Batch ${b + 1}/${totalBatches} (${percent}%) - ${batch.length} docs processed`);
    }
  }

  // Post-migration Verification
  let verificationStats = null;
  if (verify) {
    const totalInDb = await EmbeddedChunk.countDocuments();
    const distinctPdfs = await EmbeddedChunk.distinct('pdfId');
    const sample = await EmbeddedChunk.findOne().lean();

    verificationStats = {
      totalInDb,
      distinctPdfsCount: distinctPdfs.length,
      sampleChunkId: sample?.chunkId,
      sampleEmbeddingDims: sample?.embedding?.length,
    };

    if (verbose) {
      console.log('\n--- Post-Migration Verification ---');
      console.log(`Total EmbeddedChunk documents in DB: ${totalInDb}`);
      console.log(`Unique PDFs indexed in DB:           ${distinctPdfs.length}`);
      console.log(`Sample Chunk verified:               ${sample?.chunkId} (${sample?.embedding?.length} dims)`);
    }
  }

  const durationMs = Date.now() - startTime;

  const summary = {
    totalRecords: entries.length,
    validRecords: validDocs.length,
    invalidRecords: invalidDocs.length,
    upsertedCount,
    modifiedCount,
    matchedCount,
    durationMs,
    verification: verificationStats,
    rollbackInstructions:
      'To roll back migration, run: node -e "import(\'./models/EmbeddedChunk.js\').then(m => m.default.deleteMany({}))" or drop the "embeddedchunks" collection in MongoDB Atlas.',
  };

  if (verbose) {
    console.log('\n' + '='.repeat(60));
    console.log('Migration Completed Successfully!');
    console.log(`Duration:  ${(durationMs / 1000).toFixed(2)}s`);
    console.log(`Upserted:  ${upsertedCount} new chunks`);
    console.log(`Updated:   ${modifiedCount + matchedCount} existing chunks`);
    console.log('='.repeat(60));
    console.log('\nRollback Strategy (if needed):');
    console.log(summary.rollbackInstructions);
    console.log('Note: backend/data/vector-store.json has been kept unmodified as a backup.');
  }

  return summary;
}

// Auto-run if executed directly via CLI
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const options = parseArgs();
  migrateVectorStore(options)
    .then(async () => {
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch(async (err) => {
      console.error('Migration failed:', err);
      await mongoose.disconnect();
      process.exit(1);
    });
}
