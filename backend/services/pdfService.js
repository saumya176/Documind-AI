import fs from 'fs';
import { PDFParse } from 'pdf-parse';
import { embedText, embedTexts } from '../utils/gemini.js';
import { makeChunkId } from '../utils/chunkId.js';

// Assuming 1 token ≈ 4 characters
const TARGET_CHUNK_CHARS = 2400; // ~600 tokens
const CHUNK_OVERLAP_CHARS = 500;  // ~125 tokens

const HEADING_RE = /^[A-Z0-9][A-Z0-9\s&/\-:]{2,80}$/;
const NUMBERED_HEADING_RE = /^\d+(\.\d+)*\s+[A-Z][A-Za-z0-9\s\-:]{2,80}$/;

export const extractTextFromPdf = async (filePath) => {
  const dataBuffer = fs.readFileSync(filePath);
  const parser = new PDFParse({ data: dataBuffer, verbosity: 0 });
  const data = await parser.getText();
  await parser.destroy();

  return {
    pages: (data.pages || []).map((page) => ({
      pageNumber: page.num,
      text: page.text || '',
    })),
    pageCount: data.total || 0,
  };
};

export const cleanText = (text) =>
  text
    .replace(/\u0000/g, '') // Remove null bytes
    .replace(/[ \t]+/g, ' ') // Normalize spaces
    .replace(/\n{3,}/g, '\n\n') // Normalize multiple newlines
    .replace(/^\s*[-—_]*\s*(page)?\s*\d+\s*(of\s*\d+)?\s*[-—_]*\s*$/gim, '') // Remove page footers/headers
    .replace(/([a-z])-\n([a-z])/g, '$1$2') // Fix hyphenated line breaks
    .trim();

const isHeadingLine = (line) => {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 100) return false;
  if (HEADING_RE.test(trimmed)) return true;
  if (NUMBERED_HEADING_RE.test(trimmed)) return true;
  if (/^[A-Z][A-Za-z0-9\s\-/&]+:\s*$/.test(trimmed)) return true;
  return false;
};

const splitIntoSections = (text) => {
  const lines = text.split('\n');
  const sections = [];
  let current = { heading: null, lines: [] };

  for (const line of lines) {
    if (isHeadingLine(line)) {
      if (current.heading || current.lines.length > 0) sections.push(current);
      current = { heading: line.trim(), lines: [] };
      continue;
    }
    current.lines.push(line);
  }

  if (current.heading || current.lines.length > 0) sections.push(current);
  return sections;
};

const chunkSectionText = (sectionText, chunkSize, overlap) => {
  if (!sectionText) return [];
  if (sectionText.length <= chunkSize) return [sectionText];

  const chunks = [];
  let start = 0;

  while (start < sectionText.length) {
    let end = Math.min(start + chunkSize, sectionText.length);

    // Try to find a clean break (paragraph, sentence, or word)
    if (end < sectionText.length) {
      const slice = sectionText.slice(start, end);
      const breakAt = Math.max(
        slice.lastIndexOf('\n\n'), 
        slice.lastIndexOf('. '), 
        slice.lastIndexOf('\n'),
        slice.lastIndexOf(' ')
      );
      if (breakAt > chunkSize * 0.5) end = start + breakAt;
    }

    chunks.push(sectionText.slice(start, end).trim());
    if (end >= sectionText.length) break;
    start = Math.max(end - overlap, start + 1);
  }

  return chunks.filter(Boolean);
};

export const chunkDocumentSections = (
  sections,
  filename,
  chunkSize = Number(process.env.CHUNK_SIZE || TARGET_CHUNK_CHARS),
  overlap = Number(process.env.CHUNK_OVERLAP || CHUNK_OVERLAP_CHARS)
) => {
  const chunks = [];
  let chunkIndex = 0;

  for (const section of sections) {
    const cleaned = cleanText(section.text || '');
    if (!cleaned) continue;

    // For PDF pages or unstructured text blocks, optionally detect sub-headings
    const subSections = section.sourceType === 'pdf'
      ? splitIntoSections(cleaned)
      : [{ heading: section.sectionTitle || null, lines: [cleaned] }];

    for (const sub of subSections) {
      const body = sub.lines.join('\n').trim();
      const heading = sub.heading || section.sectionTitle || null;
      const sectionText = heading && !body.startsWith(heading) ? `${heading}\n${body}`.trim() : body;
      const sectionChunks = chunkSectionText(sectionText, chunkSize, overlap);

      for (const text of sectionChunks) {
        chunkIndex += 1;
        chunks.push({
          id: `chunk_${Date.now()}_${chunkIndex}`,
          filename,
          text,
          chunkIndex,
          tokenCount: Math.ceil(text.length / 4),
          sourceType: section.sourceType || 'pdf',
          pageNumber: section.pageNumber || null,
          slideNumber: section.slideNumber || null,
          sheetName: section.sheetName || null,
          rowNumber: section.rowNumber || null,
          paragraphNumber: section.paragraphNumber || null,
          sectionHeading: heading,
          isHeadingChunk: Boolean(heading && text.startsWith(heading)),
          previousChunk: chunkIndex - 1,
          nextChunk: chunkIndex + 1,
        });
      }
    }
  }

  return chunks;
};

export const chunkPages = (pages, filename, chunkSize = TARGET_CHUNK_CHARS, overlap = CHUNK_OVERLAP_CHARS) => {
  const sections = (pages || []).map((page) => ({
    sourceType: 'pdf',
    pageNumber: page.pageNumber,
    text: page.text,
  }));
  return chunkDocumentSections(sections, filename, chunkSize, overlap);
};

// Simple concurrency limit for Promises
const asyncPool = async (limit, items, fn) => {
  const results = [];
  const executing = [];
  for (const item of items) {
    const p = Promise.resolve().then(() => fn(item));
    results.push(p);
    if (limit <= items.length) {
      const e = p.then(() => executing.splice(executing.indexOf(e), 1));
      executing.push(e);
      if (executing.length >= limit) {
        await Promise.race(executing);
      }
    }
  }
  return Promise.all(results);
};

export const buildEmbeddingChunks = async (chunks, pdfId, userId, pdfName, options = {}) => {
  console.time('Embedding Generation');
  const startTime = Date.now();
  const { onProgress } = options;

  // Filter out any chunks with empty text
  const validChunks = (chunks || []).filter((c) => c && c.text && String(c.text).trim().length > 0);
  if (validChunks.length === 0) {
    console.timeEnd('Embedding Generation');
    return [];
  }

  let embeddings = [];
  try {
    // 1. High-performance batch embedding with chunk-level caching and bounded concurrency
    embeddings = await embedTexts(
      validChunks.map((c) => c.text),
      process.env.GEMINI_EMBEDDING_MODEL || 'gemini-embedding-001',
      { onProgress }
    );
  } catch (batchErr) {
    console.warn(`[pdfService] batchEmbedContents failed (${batchErr.message}), falling back to bounded single embedding...`);
    // 2. Fallback to single embedding with minimal delay
    embeddings = [];
    for (let i = 0; i < validChunks.length; i++) {
      const chunk = validChunks[i];
      let emb = [];
      try {
        emb = await embedText(chunk.text);
      } catch (singleErr) {
        console.warn(`Failed to embed chunk ${chunk.chunkIndex}, retrying once in 800ms...`);
        await new Promise((res) => setTimeout(res, 800));
        emb = await embedText(chunk.text);
      }
      embeddings.push(emb);
      if (onProgress) {
        onProgress({ completed: i + 1, total: validChunks.length });
      }
      if (i < validChunks.length - 1) {
        await new Promise((res) => setTimeout(res, 100));
      }
    }
  }

  const vectors = validChunks.map((chunk, idx) => ({
    pdfId,
    userId,
    pdfName,
    chunkId: makeChunkId(pdfId, chunk.chunkIndex),
    chunkNumber: chunk.chunkIndex,
    sourceType: chunk.sourceType || 'pdf',
    pageNumber: chunk.pageNumber,
    slideNumber: chunk.slideNumber,
    sheetName: chunk.sheetName,
    rowNumber: chunk.rowNumber,
    paragraphNumber: chunk.paragraphNumber,
    sectionHeading: chunk.sectionHeading,
    isHeadingChunk: chunk.isHeadingChunk,
    text: chunk.text,
    tokenCount: chunk.tokenCount,
    embedding: embeddings[idx],
  }));

  console.timeEnd('Embedding Generation');
  return vectors;
};
