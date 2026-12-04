import dotenv from 'dotenv';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '..', '.env') });

const MONGO_URI = process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/pdf-chatbot';
const INDEX_NAME = process.env.ATLAS_VECTOR_INDEX || 'vector_index';
const DIMENSIONS = 3072;
const SIMILARITY = 'cosine';

export async function initVectorIndex(options = {}) {
  const { maxWaitSeconds = 60, verbose = true } = options;

  if (verbose) {
    console.log('Connecting to MongoDB...');
  }
  await mongoose.connect(MONGO_URI);

  const db = mongoose.connection.db;

  // 1. Ensure 'embeddedchunks' collection exists
  const collections = await db.listCollections({ name: 'embeddedchunks' }).toArray();
  if (!collections.length) {
    if (verbose) console.log('Creating collection "embeddedchunks"...');
    await db.createCollection('embeddedchunks');
  }

  const collection = db.collection('embeddedchunks');

  // 2. Check if search index management is supported by host
  if (typeof collection.listSearchIndexes !== 'function') {
    const msg = 'listSearchIndexes is not supported by this MongoDB driver/host.';
    if (verbose) console.warn(msg);
    return { ok: false, status: 'UNSUPPORTED', message: msg };
  }

  try {
    const existing = await collection.listSearchIndexes().toArray();
    const target = existing.find((idx) => idx.name === INDEX_NAME);

    if (target) {
      if (verbose) {
        console.log(`Vector search index "${INDEX_NAME}" already exists with status: ${target.status || 'READY'}`);
      }
      return { ok: true, status: target.status || 'READY', index: target };
    }

    if (verbose) {
      console.log(`Creating Atlas Vector Search index "${INDEX_NAME}" (${DIMENSIONS} dimensions, ${SIMILARITY} similarity)...`);
    }

    await collection.createSearchIndex({
      name: INDEX_NAME,
      type: 'vectorSearch',
      definition: {
        fields: [
          {
            type: 'vector',
            path: 'embedding',
            numDimensions: DIMENSIONS,
            similarity: SIMILARITY,
          },
          {
            type: 'filter',
            path: 'userId',
          },
          {
            type: 'filter',
            path: 'pdfId',
          },
        ],
      },
    });

    if (verbose) {
      console.log('Index creation initiated. Waiting for index to become READY...');
    }

    // 3. Poll until ready
    const pollIntervalMs = 2000;
    const maxAttempts = Math.ceil((maxWaitSeconds * 1000) / pollIntervalMs);

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      await new Promise((resolve) => setTimeout(resolve, pollIntervalMs));
      const indexes = await collection.listSearchIndexes().toArray();
      const current = indexes.find((idx) => idx.name === INDEX_NAME);

      const status = current?.status;
      if (verbose) {
        console.log(`Attempt ${attempt}/${maxAttempts}: status = ${status || 'PENDING'}`);
      }

      if (status === 'READY' || current?.queryable === true) {
        if (verbose) {
          console.log(`Vector Search index "${INDEX_NAME}" is READY!`);
        }
        return { ok: true, status: 'READY', index: current };
      }
    }

    if (verbose) {
      console.log(`Index "${INDEX_NAME}" creation submitted; index is still building in background.`);
    }
    return { ok: true, status: 'BUILDING' };
  } catch (error) {
    const isUnsupported =
      error.message?.includes('Unrecognized pipeline stage') ||
      error.message?.includes('no such command') ||
      error.codeName === 'CommandNotFound' ||
      error.code === 59;

    if (isUnsupported) {
      const msg = `Host does not support Atlas Vector Search: ${error.message}`;
      if (verbose) console.warn(`\n[Notice] ${msg}`);
      return { ok: false, status: 'UNSUPPORTED', message: msg };
    }

    if (verbose) console.error('Index creation error:', error.message);
    throw error;
  }
}

// Auto-run when executed directly via CLI
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  initVectorIndex()
    .then(async (res) => {
      console.log('Result:', JSON.stringify(res, null, 2));
      await mongoose.disconnect();
      process.exit(res.ok ? 0 : 1);
    })
    .catch(async (err) => {
      console.error('Failed to initialize vector index:', err);
      await mongoose.disconnect();
      process.exit(1);
    });
}
