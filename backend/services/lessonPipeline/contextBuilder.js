/**
 * lessonPipeline/contextBuilder.js
 *
 * Full-document retrieval & structured context builder.
 * Ensures every major section, formula, table, and conclusion across the entire
 * document is represented in document order — rather than truncating after page 5.
 */

import mongoose from 'mongoose';
import EmbeddedChunk from '../../models/EmbeddedChunk.js';
import { vectorStore } from '../../utils/vectorStore.js';
import { embedQuery } from '../../utils/gemini.js';
import { MAX_CONTEXT_CHARS } from './config.js';

const getChunkRef = (chunk) =>
  Number(chunk.pageNumber || chunk.slideNumber || chunk.paragraphNumber || chunk.chunkNumber || 1);

const sortChunksInOrder = (chunks) =>
  [...chunks].sort((a, b) => {
    const refDiff = getChunkRef(a) - getChunkRef(b);
    if (refDiff !== 0) return refDiff;
    return (a.chunkNumber ?? 0) - (b.chunkNumber ?? 0);
  });

/**
 * Fetch all ordered chunks for a document, falling back cleanly between
 * MongoDB, in-memory vectorStore entries, and semantic search.
 */
export const fetchDocumentChunks = async (pdfId, userId, maxChunks = 250) => {
  let chunks = [];

  if (mongoose.connection.readyState === 1) {
    const idVariants = mongoose.Types.ObjectId.isValid(String(pdfId))
      ? [new mongoose.Types.ObjectId(String(pdfId)), String(pdfId)]
      : [String(pdfId)];
    const userVariants = mongoose.Types.ObjectId.isValid(String(userId))
      ? [new mongoose.Types.ObjectId(String(userId)), String(userId)]
      : [String(userId)];

    chunks = await EmbeddedChunk.find({
      pdfId: { $in: idVariants },
      userId: { $in: userVariants },
    })
      .select('-embedding')
      .sort({ pageNumber: 1, slideNumber: 1, chunkNumber: 1 })
      .limit(maxChunks)
      .lean();
  }

  if (chunks.length === 0 && vectorStore.entries.length > 0) {
    chunks = vectorStore.entries.filter(
      (e) =>
        e.pdfId?.toString() === String(pdfId) &&
        (!userId || e.userId?.toString() === String(userId))
    );
    chunks = sortChunksInOrder(chunks).slice(0, maxChunks);
  }

  if (chunks.length === 0) {
    const broadQuery = 'overview summary concepts architecture methodology results conclusion';
    let embedding = [];
    try {
      embedding = await embedQuery(broadQuery);
    } catch {
      embedding = [];
    }
    const searched = await vectorStore.search(broadQuery, embedding, 60, userId, pdfId);
    chunks = sortChunksInOrder(searched);
  }

  return sortChunksInOrder(chunks);
};

/**
 * Score a chunk's pedagogical richness so if uniform sampling is needed on a
 * massive document, chunks with headings, formulas, tables, or stats are kept.
 */
const scorePedagogicalDensity = (text = '', heading = '') => {
  let score = 0;
  if (heading) score += 3;
  if (/\d+(\.\d+)?%|\$[\d,]+|\b\d{2,}\b/.test(text)) score += 2;
  if (/[=<>±∑∫√]|->|=>|\bformula\b|\bequation\b|\balgorithm\b|\btable\b|\bfigure\b/i.test(text)) score += 3;
  if (/\bdefine|definition|architecture|workflow|step\s*\d|example|limitation|conclusion|summary\b/i.test(text)) score += 2;
  return score;
};

/**
 * Build a grounded, full-coverage context string with explicit [Page N] / [Section] markers.
 */
export const buildStructuredContext = (chunks, maxChars = MAX_CONTEXT_CHARS) => {
  const ordered = sortChunksInOrder(chunks || []);
  if (ordered.length === 0) {
    return {
      context: '',
      availablePages: [1],
      headings: [],
      totalChunksUsed: 0,
      totalChunksInDoc: 0,
    };
  }

  const formatChunk = (chunk) => {
    const refNum = getChunkRef(chunk);
    const label = chunk.slideNumber
      ? `Slide ${refNum}`
      : chunk.sheetName
      ? `Sheet ${chunk.sheetName} Row ${chunk.rowNumber || refNum}`
      : `Page ${refNum}`;
    const headingLine = chunk.sectionHeading ? ` | Heading: ${chunk.sectionHeading}` : '';
    return `[${label}${headingLine}]\n${(chunk.text || '').trim()}\n\n`;
  };

  const totalRawLength = ordered.reduce((sum, c) => sum + formatChunk(c).length, 0);

  let selected = ordered;
  if (totalRawLength > maxChars) {
    // Always retain the first 20% (intro/prereqs), last 15% (results/conclusion),
    // and uniformly + density-weighted sample across the middle so the entire document is covered.
    const headCount = Math.max(2, Math.floor(ordered.length * 0.2));
    const tailCount = Math.max(2, Math.floor(ordered.length * 0.15));
    const head = ordered.slice(0, headCount);
    const tail = ordered.slice(Math.max(headCount, ordered.length - tailCount));
    const middle = ordered.slice(headCount, Math.max(headCount, ordered.length - tailCount));

    const usedChars = [...head, ...tail].reduce((s, c) => s + formatChunk(c).length, 0);
    const middleBudget = Math.max(0, maxChars - usedChars);

    const middleRanked = middle
      .map((chunk, idx) => ({
        chunk,
        idx,
        score: scorePedagogicalDensity(chunk.text, chunk.sectionHeading),
      }))
      .sort((a, b) => b.score - a.score);

    const chosenMiddle = [];
    let middleUsed = 0;
    for (const item of middleRanked) {
      const len = formatChunk(item.chunk).length;
      if (middleUsed + len <= middleBudget) {
        chosenMiddle.push(item);
        middleUsed += len;
      }
    }
    chosenMiddle.sort((a, b) => a.idx - b.idx);
    selected = [...head, ...chosenMiddle.map((m) => m.chunk), ...tail];
  }

  let context = '';
  const pageSet = new Set();
  const headingSet = new Set();

  for (const chunk of selected) {
    const formatted = formatChunk(chunk);
    if (context.length + formatted.length > maxChars && context.length > 0) break;
    context += formatted;
    pageSet.add(getChunkRef(chunk));
    if (chunk.sectionHeading) headingSet.add(chunk.sectionHeading);
  }

  const availablePages = Array.from(pageSet).sort((a, b) => a - b);
  return {
    context: context.trim(),
    availablePages: availablePages.length > 0 ? availablePages : [1],
    headings: Array.from(headingSet),
    totalChunksUsed: selected.length,
    totalChunksInDoc: ordered.length,
  };
};
