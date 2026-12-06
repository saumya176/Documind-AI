import axios from 'axios';
import crypto from 'crypto';
import mongoose from 'mongoose';
import EmbeddingCache from '../models/EmbeddingCache.js';

const GEMINI_BASE_URL = 'https://generativelanguage.googleapis.com/v1beta/models';

// Axios timeout for all Gemini HTTP calls (ms). Prevents indefinite hangs.
const AXIOS_TIMEOUT_MS = 60_000;

// Max retry attempts for transient 429 / 5xx errors
const MAX_RETRIES = 3;

// Expected vector dimensions for gemini-embedding-001
const EXPECTED_DIMENSIONS = 3072;

const assertApiKey = () => {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error('GEMINI_API_KEY is missing. Set it in your environment configuration.');
  }
};

/**
 * Redact API keys from error objects/messages before logging or rethrowing.
 */
const redactApiKey = (text = '') =>
  String(text).replace(/([?&]key=)[^&\s"']+/gi, '$1[REDACTED]');

/**
 * Compute stable cryptographic hash for chunk content and configuration.
 */
export const computeChunkHash = (text, model, dimensions = EXPECTED_DIMENSIONS) => {
  return crypto
    .createHash('sha256')
    .update(`${model}:${dimensions}:${String(text || '').trim()}`)
    .digest('hex');
};

/**
 * Check if an HTTP status is retryable.
 * 429 (Rate Limit), 500, 502, 503 (Service Unavailable), 504 (Gateway Timeout) are retryable.
 * 400 (Bad Request), 401 (Unauthorized), 403 (Forbidden), 404 (Not Found) are permanent.
 */
const isRetryableStatus = (status) => {
  return status === 429 || (status >= 500 && status <= 504);
};

/**
 * Retry an async fn with exponential backoff and jitter on retryable responses.
 */
const withRetry = async (fn, retries = MAX_RETRIES) => {
  let lastErr;
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      return await fn();
    } catch (err) {
      const status = err.response?.status;
      const apiMessage = err.response?.data?.error?.message;
      if (err.config?.url) {
        err.config.url = redactApiKey(err.config.url);
      }
      if (apiMessage) {
        err.message = redactApiKey(`${apiMessage} (status ${status || err.response?.status})`);
      } else if (err.message) {
        err.message = redactApiKey(err.message);
      }

      if (isRetryableStatus(status) && attempt < retries) {
        // Full jitter exponential backoff: base 1.5s, 3s, 6s... + random jitter
        const jitter = Math.floor(Math.random() * 600);
        const delay = Math.min(1500 * 2 ** attempt + jitter, 15000);
        console.warn(
          `[Gemini] HTTP ${status} on attempt ${attempt + 1}/${retries}: ${redactApiKey(apiMessage || err.message)}, retrying in ${delay}ms...`
        );
        await new Promise((r) => setTimeout(r, delay));
        lastErr = err;
        continue;
      }

      // Permanent error or retries exhausted: throw immediately
      throw err;
    }
  }
  throw lastErr;
};

const embedRequest = async (text, taskType, model) => {
  assertApiKey();

  const url = `${GEMINI_BASE_URL}/${model}:embedContent?key=${process.env.GEMINI_API_KEY}`;
  const response = await withRetry(() =>
    axios.post(url, { content: { parts: [{ text }] }, taskType }, { timeout: AXIOS_TIMEOUT_MS })
  );

  const values = response.data?.embedding?.values;
  if (!Array.isArray(values) || values.length < 100) {
    throw new Error(
      `Invalid embedding returned (length=${values?.length ?? 0}). Check GEMINI_API_KEY and model.`
    );
  }

  return values;
};

/**
 * Bounded concurrent pool execution helper
 */
const runWithBoundedConcurrency = async (items, concurrency, workerFn) => {
  const results = new Array(items.length);
  let nextIndex = 0;

  const workers = new Array(concurrency).fill(null).map(async () => {
    while (nextIndex < items.length) {
      const current = nextIndex++;
      results[current] = await workerFn(items[current], current);
    }
  });

  await Promise.all(workers);
  return results;
};

/**
 * High-performance batch embedding with chunk-level caching and bounded concurrency.
 */
export const batchEmbedRequest = async (
  texts,
  taskType = 'RETRIEVAL_DOCUMENT',
  model = process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001',
  options = {}
) => {
  assertApiKey();
  if (!Array.isArray(texts) || texts.length === 0) return [];

  // Polymorphic argument handling: if options passed in 2nd or 3rd position
  let effectiveTaskType = typeof taskType === 'string' ? taskType : 'RETRIEVAL_DOCUMENT';
  let effectiveModel = typeof model === 'string' ? model : (process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001');
  let effectiveOptions = typeof taskType === 'object' && taskType !== null
    ? taskType
    : (typeof model === 'object' && model !== null ? model : options);

  const { onProgress } = effectiveOptions || {};
  const sanitized = texts.map((t) => {
    const s = String(t || '').trim();
    return s.length > 0 ? s : 'empty';
  });

  const fullModelName = effectiveModel.startsWith('models/') ? effectiveModel : `models/${effectiveModel}`;
  const url = `${GEMINI_BASE_URL}/${effectiveModel}:batchEmbedContents?key=${process.env.GEMINI_API_KEY}`;

  const BATCH_SIZE = Number(process.env.GEMINI_EMBED_BATCH_SIZE || 40);
  const CONCURRENCY = Number(process.env.GEMINI_EMBED_CONCURRENCY || 2);

  const finalVectors = new Array(sanitized.length);
  const uncachedIndices = [];

  // 1. Check persistent MongoDB EmbeddingCache
  const hashes = sanitized.map((text) => computeChunkHash(text, effectiveModel, EXPECTED_DIMENSIONS));
  if (mongoose.connection.readyState === 1) {
    try {
      const cached = await EmbeddingCache.find({ contentHash: { $in: hashes } }).lean();
      const cacheMap = new Map(cached.map((c) => [c.contentHash, c.embedding]));

      for (let i = 0; i < sanitized.length; i++) {
        const h = hashes[i];
        if (cacheMap.has(h) && Array.isArray(cacheMap.get(h)) && cacheMap.get(h).length === EXPECTED_DIMENSIONS) {
          finalVectors[i] = cacheMap.get(h);
        } else {
          uncachedIndices.push(i);
        }
      }

      if (cached.length > 0) {
        console.log(`[Gemini Cache] Reused ${cached.length}/${sanitized.length} chunk embeddings from cache.`);
      }
    } catch (cacheErr) {
      console.warn('[Gemini Cache] Cache lookup error (continuing without cache):', cacheErr.message);
      for (let i = 0; i < sanitized.length; i++) uncachedIndices.push(i);
    }
  } else {
    for (let i = 0; i < sanitized.length; i++) uncachedIndices.push(i);
  }

  if (onProgress) {
    onProgress({ completed: sanitized.length - uncachedIndices.length, total: sanitized.length });
  }

  // If all chunks were resolved from cache, return immediately!
  if (uncachedIndices.length === 0) {
    return finalVectors;
  }

  // 2. Partition uncached chunks into batches
  const batches = [];
  for (let i = 0; i < uncachedIndices.length; i += BATCH_SIZE) {
    const indicesSlice = uncachedIndices.slice(i, i + BATCH_SIZE);
    const textsSlice = indicesSlice.map((idx) => sanitized[idx]);
    batches.push({ indices: indicesSlice, texts: textsSlice });
  }

  let completedUncachedCount = 0;
  const newCacheEntries = [];

  // 3. Dispatch batches with bounded concurrency
  await runWithBoundedConcurrency(batches, CONCURRENCY, async (batch, batchIdx) => {
    const requests = batch.texts.map((text) => ({
      model: fullModelName,
      content: { parts: [{ text }] },
      taskType: effectiveTaskType,
    }));

    const response = await withRetry(() =>
      axios.post(url, { requests }, { timeout: AXIOS_TIMEOUT_MS })
    );

    const embeddings = response.data?.embeddings || [];
    if (!Array.isArray(embeddings) || embeddings.length !== batch.texts.length) {
      throw new Error(
        `Batch embedding returned mismatched count: expected ${batch.texts.length}, got ${embeddings.length}`
      );
    }

    for (let j = 0; j < embeddings.length; j++) {
      const item = embeddings[j];
      const values = item?.values;
      if (!Array.isArray(values) || values.length < 100) {
        throw new Error(
          `Invalid embedding returned in batch (length=${values?.length ?? 0}). Check GEMINI_API_KEY and model.`
        );
      }

      const originalIndex = batch.indices[j];
      finalVectors[originalIndex] = values;

      // Prepare cache entry
      newCacheEntries.push({
        contentHash: hashes[originalIndex],
        model: effectiveModel,
        dimensions: values.length,
        embedding: values,
      });
    }

    completedUncachedCount += batch.texts.length;
    if (onProgress) {
      onProgress({
        completed: (sanitized.length - uncachedIndices.length) + completedUncachedCount,
        total: sanitized.length,
      });
    }

    // Adaptive spacing between concurrent batches to prevent bursts
    await new Promise((r) => setTimeout(r, 150));
  });

  // 4. Asynchronously persist newly generated embeddings to cache in batch
  if (newCacheEntries.length > 0 && mongoose.connection.readyState === 1) {
    const ops = newCacheEntries.map((entry) => ({
      updateOne: {
        filter: { contentHash: entry.contentHash },
        update: { $set: entry },
        upsert: true,
      },
    }));
    EmbeddingCache.bulkWrite(ops, { ordered: false }).catch((writeErr) => {
      console.warn('[Gemini Cache] Failed to persist new cache entries:', writeErr.message);
    });
  }

  return finalVectors;
};

export const embedTexts = async (
  texts,
  model = process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001',
  options = {}
) => {
  return batchEmbedRequest(texts, 'RETRIEVAL_DOCUMENT', model, options);
};

export const geminiRequest = async ({ model, contents, config }) => {
  assertApiKey();

  const url = `${GEMINI_BASE_URL}/${model}:generateContent?key=${process.env.GEMINI_API_KEY}`;
  const response = await withRetry(() =>
    axios.post(url, { contents, generationConfig: config || {} }, { timeout: AXIOS_TIMEOUT_MS })
  );
  return response.data;
};

const extractJsonFromText = (text) => {
  if (!text) return null;
  const trimmed = text.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const match = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (match) {
      try {
        return JSON.parse(match[1].trim());
      } catch {
        return null;
      }
    }
    const start = trimmed.indexOf('{');
    const end = trimmed.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(trimmed.slice(start, end + 1));
      } catch {
        return null;
      }
    }
    return null;
  }
};

export const geminiJsonRequest = async ({ model, prompt, config = {} }) => {
  const result = await geminiRequest({
    model: model || process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    config: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      ...config,
    },
  });

  const text = result?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
  const parsed = extractJsonFromText(text);
  if (!parsed) {
    const err = new Error('Model returned invalid JSON');
    err.rawText = text;
    throw err;
  }
  return parsed;
};

export const embedText = async (text, model = process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001') => {
  return embedRequest(text, 'RETRIEVAL_DOCUMENT', model);
};

export const embedQuery = async (text, model = process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001') => {
  return embedRequest(text, 'RETRIEVAL_QUERY', model);
};

export const expandQuery = async (query) => {
  try {
    const prompt = `You are a search query expansion assistant. 
Given the user query, expand it by including highly relevant synonyms, related terms, and broader concepts to improve search retrieval. 
If the query is a single word (e.g., "skills"), expand it into related concepts (e.g., "abilities, technologies, frameworks, languages, tools, expertise, qualifications").
If the query is a specific question, extract the main keywords and their synonyms.
DO NOT answer the query. ONLY output the expanded query string as a single line of space-separated keywords.

User Query: ${query}

Expanded Keywords:`;

    const result = await geminiRequest({
      model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
      contents: [{ role: 'user', parts: [{ text: prompt }] }],
      config: { temperature: 0.3 },
    });

    const expandedText = result?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
    return `${query} ${expandedText}`.trim().toLowerCase();
  } catch (error) {
    console.warn('Query expansion failed, falling back to original query:', error.message);
    return query;
  }
};
