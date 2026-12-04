import mongoose from 'mongoose';
import EmbeddedChunk from '../models/EmbeddedChunk.js';

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'is', 'are', 'was', 'were', 'what', 'which', 'who', 'how',
  'in', 'on', 'at', 'to', 'for', 'of', 'and', 'or', 'my', 'me', 'this', 'that',
  'list', 'show', 'tell', 'give', 'find', 'about', 'from', 'have', 'has', 'been',
  'can', 'you', 'i', 'we', 'they', 'it', 'with', 'as', 'by', 'do', 'does', 'did',
]);

const extractQueryTerms = (query) => {
  return String(query || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !STOP_WORDS.has(w));
};

const computeKeywordScore = (entry, terms) => {
  if (!terms || !terms.length) return 0;

  const text = (entry.text || '').toLowerCase();
  const heading = (entry.sectionHeading || '').toLowerCase();

  let score = 0;
  for (const term of terms) {
    if (heading.includes(term)) score += 2.0;

    let count = 0;
    let pos = text.indexOf(term);
    while (pos !== -1) {
      count++;
      pos = text.indexOf(term, pos + term.length);
    }

    if (count > 0) {
      score += 1 + Math.log(count);
    }
  }
  return score;
};

const computeRRF = (vectorRank, keywordRank, k = 60) => {
  const vectorScore = 1 / (k + vectorRank);
  const keywordScore = 1 / (k + keywordRank);
  return vectorScore + keywordScore;
};

const toMongoFilterId = (val) => {
  if (!val) return val;
  const str = String(val);
  if (mongoose.Types.ObjectId.isValid(str) && str.length === 24) {
    return new mongoose.Types.ObjectId(str);
  }
  return str;
};

const toMongoQueryIn = (val) => {
  if (!val) return [];
  const str = String(val);
  if (mongoose.Types.ObjectId.isValid(str) && str.length === 24) {
    return [new mongoose.Types.ObjectId(str), str];
  }
  return [str];
};

export class VectorStore {
  constructor() {
    this.entries = []; // In-memory fallback / testing entries
    this.cache = new Map();
    this.atlasSupported = null; // null: untested, true: supported, false: unsupported
  }

  cosineSimilarity(a, b) {
    if (!a?.length || !b?.length || a.length !== b.length) return 0;
    let dot = 0;
    let magA = 0;
    let magB = 0;
    for (let i = 0; i < a.length; i++) {
      const va = a[i];
      const vb = b[i] || 0;
      dot += va * vb;
      magA += va * va;
      magB += vb * vb;
    }
    magA = Math.sqrt(magA);
    magB = Math.sqrt(magB);
    if (!magA || !magB) return 0;
    return dot / (magA * magB);
  }

  /**
   * Add a single chunk into MongoDB and in-memory pool if active.
   */
  async add(entry) {
    return this.addMany([entry]);
  }

  /**
   * Add multiple chunks using batched upserts to avoid duplicate entries.
   */
  async addMany(entries, batchSize = 100) {
    if (!entries || !entries.length) return { insertedCount: 0 };

    this.cache.clear();

    // If MongoDB is NOT connected (offline testing mode), keep in-memory pool synchronized
    if (mongoose.connection.readyState !== 1) {
      for (const entry of entries) {
        const chunkId = entry.chunkId || `${entry.pdfId}:${entry.chunkNumber}`;
        const doc = { ...entry, chunkId };
        const idx = this.entries.findIndex((e) => e.chunkId === chunkId);
        if (idx !== -1) {
          this.entries[idx] = doc;
        } else {
          this.entries.push(doc);
        }
      }
      return { insertedCount: entries.length };
    }

    // When MongoDB is connected, persist chunks using bulkWrite upserts directly to MongoDB
    const sanitizedDocs = entries.map((e) => {
      const chunkId = e.chunkId || `${e.pdfId}:${e.chunkNumber}`;
      const pdfId = toMongoFilterId(e.pdfId);
      const userId = toMongoFilterId(e.userId);
      return {
        ...e,
        chunkId,
        pdfId,
        userId,
      };
    });

    for (let i = 0; i < sanitizedDocs.length; i += batchSize) {
      const slice = sanitizedDocs.slice(i, i + batchSize);
      const ops = slice.map((doc) => ({
        updateOne: {
          filter: { chunkId: doc.chunkId },
          update: { $set: doc },
          upsert: true,
        },
      }));
      await EmbeddedChunk.bulkWrite(ops, { ordered: false });
    }

    return { insertedCount: entries.length };
  }

  /**
   * Remove chunks for a given PDF ID from database and memory.
   */
  async removeByPdfId(pdfId) {
    this.cache.clear();

    this.entries = this.entries.filter((e) => e.pdfId?.toString() !== pdfId.toString());

    if (mongoose.connection.readyState === 1) {
      const idVariants = toMongoQueryIn(pdfId);
      await EmbeddedChunk.deleteMany({ pdfId: { $in: idVariants } });
    }
  }

  /**
   * Invalidate query cache.
   */
  reload() {
    this.cache.clear();
  }

  /**
   * Fetch a single chunk by PDF ID and chunkNumber.
   */
  async getChunk(pdfId, chunkNumber) {
    if (this.entries.length > 0) {
      const found = this.entries.find(
        (e) => e.pdfId?.toString() === pdfId?.toString() && e.chunkNumber === chunkNumber
      );
      if (found) return found;
    }

    if (mongoose.connection.readyState === 1) {
      const idVariants = toMongoQueryIn(pdfId);
      const chunk = await EmbeddedChunk.findOne({
        pdfId: { $in: idVariants },
        chunkNumber,
      }).lean();
      return chunk;
    }

    return null;
  }

  /**
   * Efficiently batch-retrieve neighbor chunks (prev/next) for a list of seed chunks.
   */
  async getNeighbors(chunks) {
    const neighborMap = new Map();
    if (!chunks || !chunks.length) return neighborMap;

    const lookups = [];
    for (const chunk of chunks) {
      if (!chunk.pdfId) continue;
      const prevNum = chunk.chunkNumber - 1;
      const nextNum = chunk.chunkNumber + 1;
      if (prevNum >= 1) {
        lookups.push({ pdfId: chunk.pdfId, chunkNumber: prevNum });
      }
      lookups.push({ pdfId: chunk.pdfId, chunkNumber: nextNum });
    }

    if (!lookups.length) return neighborMap;

    // Check in-memory pool first
    if (this.entries.length > 0) {
      for (const item of lookups) {
        const found = this.entries.find(
          (e) => e.pdfId?.toString() === item.pdfId.toString() && e.chunkNumber === item.chunkNumber
        );
        if (found) {
          neighborMap.set(`${found.pdfId}:${found.chunkNumber}`, found);
        }
      }
    }

    // Query MongoDB for remaining lookups
    if (mongoose.connection.readyState === 1) {
      const orConditions = lookups.map((l) => ({
        pdfId: { $in: toMongoQueryIn(l.pdfId) },
        chunkNumber: l.chunkNumber,
      }));

      const results = await EmbeddedChunk.find({ $or: orConditions }).lean();
      for (const r of results) {
        neighborMap.set(`${r.pdfId}:${r.chunkNumber}`, r);
      }
    }

    return neighborMap;
  }

  /**
   * Search vector store using MongoDB Atlas Vector Search or memory/database fallback.
   * If in-memory entries are populated (e.g. evaluation test suites), returns synchronously.
   */
  search(query, queryEmbedding, topK = 8, userId = null, pdfId = null, pdfIds = null) {
    const pdfScope = pdfIds?.length ? pdfIds.join(',') : pdfId;
    const cacheKey = `${userId}_${pdfScope}_${query}`;
    if (this.cache.has(cacheKey)) {
      return this.cache.get(cacheKey);
    }

    const terms = extractQueryTerms(query);
    const minSim = Number(process.env.MIN_SIMILARITY || 0.25);

    // 1. If MongoDB is NOT connected (e.g. offline unit testing), evaluate synchronously against in-memory entries
    if (mongoose.connection.readyState !== 1) {
      return this._searchInMemory(query, queryEmbedding, topK, userId, pdfId, pdfIds, terms, minSim, cacheKey);
    }

    // 2. If in-memory entries are explicitly populated (e.g. evaluation test suites), return synchronously
    if (this.entries.length > 0) {
      return this._searchInMemory(query, queryEmbedding, topK, userId, pdfId, pdfIds, terms, minSim, cacheKey);
    }

    // 3. If MongoDB is connected and no in-memory entries, execute Atlas Vector Search or DB fallback asynchronously
    return this._searchDatabase(
      query,
      queryEmbedding,
      topK,
      userId,
      pdfId,
      pdfIds,
      terms,
      minSim,
      cacheKey
    );
  }

  async _searchDatabase(
    query,
    queryEmbedding,
    topK,
    userId,
    pdfId,
    pdfIds,
    terms,
    minSim,
    cacheKey
  ) {
    if (mongoose.connection.readyState === 1) {
      try {
        if (this.atlasSupported !== false && Array.isArray(queryEmbedding) && queryEmbedding.length > 0) {
          return await this._searchAtlasVector(
            query,
            queryEmbedding,
            topK,
            userId,
            pdfId,
            pdfIds,
            terms,
            minSim,
            cacheKey
          );
        }
      } catch (atlasError) {
        // If $vectorSearch is unsupported (e.g. local mongod, or index building), log explanation and fallback
        const msg = atlasError?.message || '';
        const isUnsupported =
          msg.includes('Unrecognized pipeline stage name: $vectorSearch') ||
          msg.includes('PlanExecutor error') ||
          msg.includes('Index not found') ||
          atlasError?.code === 40324;

        if (isUnsupported) {
          this.atlasSupported = false;
          console.warn(
            `[VectorStore] Atlas Vector Search ($vectorSearch) is unavailable on this MongoDB host: "${msg}". Falling back to database-backed similarity search.`
          );
        } else {
          console.error('[VectorStore] Atlas Vector Search query failed:', msg);
        }
      }

      // Database fallback (exact cosine similarity on filtered candidate documents)
      return await this._searchDatabaseFallback(
        query,
        queryEmbedding,
        topK,
        userId,
        pdfId,
        pdfIds,
        terms,
        minSim,
        cacheKey
      );
    }

    return [];
  }

  /**
   * Execute MongoDB Atlas Vector Search pipeline.
   */
  async _searchAtlasVector(
    query,
    queryEmbedding,
    topK,
    userId,
    pdfId,
    pdfIds,
    terms,
    minSim,
    cacheKey
  ) {
    const indexName = process.env.ATLAS_VECTOR_INDEX || 'vector_index';
    const atlasFilter = {};

    if (userId) {
      atlasFilter.userId = toMongoFilterId(userId);
    }

    if (pdfIds && pdfIds.length) {
      atlasFilter.pdfId = { $in: pdfIds.map(toMongoFilterId) };
    } else if (pdfId && pdfId !== 'all') {
      atlasFilter.pdfId = toMongoFilterId(pdfId);
    }

    // In Atlas Vector Search, if filter is empty, omit filter object
    const vectorSearchStage = {
      index: indexName,
      path: 'embedding',
      queryVector: queryEmbedding,
      numCandidates: Math.max(topK * 15, 100),
      limit: topK * 3, // oversample for hybrid keyword reranking
    };

    if (Object.keys(atlasFilter).length > 0) {
      vectorSearchStage.filter = atlasFilter;
    }

    console.time('Atlas Vector Search Time');
    const candidates = await EmbeddedChunk.aggregate([
      { $vectorSearch: vectorSearchStage },
      {
        $project: {
          _id: 1,
          pdfId: 1,
          userId: 1,
          pdfName: 1,
          chunkId: 1,
          chunkNumber: 1,
          sourceType: 1,
          pageNumber: 1,
          slideNumber: 1,
          sheetName: 1,
          rowNumber: 1,
          paragraphNumber: 1,
          sectionHeading: 1,
          isHeadingChunk: 1,
          text: 1,
          tokenCount: 1,
          vectorScore: { $meta: 'vectorSearchScore' },
        },
      },
    ]);
    console.timeEnd('Atlas Vector Search Time');

    this.atlasSupported = true;

    // If Atlas returned candidates, apply minSim threshold and keyword fusion
    if (candidates.length > 0) {
      const filtered = candidates.filter((c) => (c.vectorScore ?? 1) >= minSim);
      const hybridResults = this._applyKeywordFusion(filtered, terms, topK);

      this.cache.set(cacheKey, hybridResults);
      const cacheTimer = setTimeout(() => this.cache.delete(cacheKey), 5 * 60 * 1000);
      if (cacheTimer?.unref) cacheTimer.unref();

      return hybridResults;
    }

    // If Atlas returned 0 candidates (e.g. newly inserted document still syncing to Atlas Lucene index),
    // check database fallback to guarantee zero ingestion lag
    return this._searchDatabaseFallback(
      query,
      queryEmbedding,
      topK,
      userId,
      pdfId,
      pdfIds,
      terms,
      minSim,
      cacheKey
    );
  }

  /**
   * Database fallback: retrieves user/document scoped chunks from MongoDB and computes similarity.
   */
  async _searchDatabaseFallback(
    query,
    queryEmbedding,
    topK,
    userId,
    pdfId,
    pdfIds,
    terms,
    minSim,
    cacheKey
  ) {
    const mongoFilter = {};

    if (userId) {
      mongoFilter.userId = { $in: toMongoQueryIn(userId) };
    }

    if (pdfIds && pdfIds.length) {
      const allowed = [];
      for (const id of pdfIds) {
        allowed.push(...toMongoQueryIn(id));
      }
      mongoFilter.pdfId = { $in: allowed };
    } else if (pdfId && pdfId !== 'all') {
      mongoFilter.pdfId = { $in: toMongoQueryIn(pdfId) };
    }

    const pool = await EmbeddedChunk.find(mongoFilter).lean();

    return this._rankPool(pool, queryEmbedding, topK, terms, minSim, cacheKey);
  }

  /**
   * In-memory search: evaluates against `this.entries`.
   */
  _searchInMemory(query, queryEmbedding, topK, userId, pdfId, pdfIds, terms, minSim, cacheKey) {
    let pool = this.entries;

    if (userId) {
      pool = pool.filter((e) => e.userId?.toString() === userId.toString());
    }

    if (pdfIds?.length) {
      const allowed = new Set(pdfIds.map(String));
      pool = pool.filter((e) => allowed.has(e.pdfId?.toString()));
    } else if (pdfId && pdfId !== 'all') {
      pool = pool.filter((e) => e.pdfId?.toString() === pdfId.toString());
    }

    return this._rankPool(pool, queryEmbedding, topK, terms, minSim, cacheKey);
  }

  /**
   * Common ranking pipeline for candidate pools.
   */
  _rankPool(pool, queryEmbedding, topK, terms, minSim, cacheKey) {
    // 1. Vector Search scoring
    const hasEmbedding = Array.isArray(queryEmbedding) && queryEmbedding.length > 0;
    const scoredPool = pool
      .map((entry) => ({
        ...entry,
        vectorScore: hasEmbedding ? this.cosineSimilarity(queryEmbedding, entry.embedding || []) : 0,
      }))
      .filter((e) => !hasEmbedding || e.vectorScore >= minSim)
      .sort((a, b) => b.vectorScore - a.vectorScore);

    // 2. Keyword Fusion
    const finalResults = this._applyKeywordFusion(scoredPool, terms, topK);

    this.cache.set(cacheKey, finalResults);
    const cacheTimer = setTimeout(() => this.cache.delete(cacheKey), 5 * 60 * 1000);
    if (cacheTimer?.unref) cacheTimer.unref();

    return finalResults;
  }

  /**
   * Apply Reciprocal Rank Fusion between vector score rank and keyword match rank.
   */
  _applyKeywordFusion(scoredPool, terms, topK) {
    if (!scoredPool.length) return [];

    // Keyword ranking
    const keywordRanked = [...scoredPool]
      .map((entry) => ({
        ...entry,
        keywordScore: computeKeywordScore(entry, terms),
      }))
      .filter((e) => e.keywordScore > 0)
      .sort((a, b) => b.keywordScore - a.keywordScore);

    const rrfMap = new Map();

    scoredPool.forEach((entry, index) => {
      const key = entry.chunkId || `${entry.pdfId}_${entry.chunkNumber}`;
      rrfMap.set(key, {
        ...entry,
        vectorRank: index + 1,
        keywordRank: 1000,
      });
    });

    keywordRanked.forEach((entry, index) => {
      const key = entry.chunkId || `${entry.pdfId}_${entry.chunkNumber}`;
      if (rrfMap.has(key)) {
        rrfMap.get(key).keywordRank = index + 1;
      } else {
        rrfMap.set(key, {
          ...entry,
          vectorRank: 1000,
          keywordRank: index + 1,
        });
      }
    });

    const finalResults = Array.from(rrfMap.values())
      .map((entry) => ({
        ...entry,
        rrfScore: computeRRF(entry.vectorRank, entry.keywordRank),
      }))
      .sort((a, b) => b.rrfScore - a.rrfScore)
      .slice(0, topK);

    return finalResults;
  }
}

export const vectorStore = new VectorStore();
