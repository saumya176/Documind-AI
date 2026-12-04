import { makeChunkId } from './chunkId.js';

export const buildEvidenceRegistry = (chunks, pdfMetaById = new Map()) => {
  const evidenceMap = new Map();
  const list = [];

  for (const chunk of chunks) {
    const chunkId = chunk.chunkId || makeChunkId(chunk.pdfId, chunk.chunkNumber);
    const pdfMeta = pdfMetaById.get(String(chunk.pdfId)) || {};
    const record = {
      chunkId,
      pdfId: String(chunk.pdfId),
      pdfName: chunk.pdfName || pdfMeta.originalName || 'Unknown',
      pageNumber: chunk.pageNumber ?? 1,
      slideNumber: chunk.slideNumber,
      sheetName: chunk.sheetName,
      rowNumber: chunk.rowNumber,
      sourceType: chunk.sourceType || 'pdf',
      chunkNumber: chunk.chunkNumber,
      text: chunk.text || '',
      sectionHeading: chunk.sectionHeading || null,
    };
    evidenceMap.set(chunkId, record);
    list.push(record);
  }

  return { evidenceMap, evidenceList: list };
};

export const trimEvidenceForContext = (evidenceList, maxChars = 80000) => {
  let used = 0;
  const selected = [];
  for (const item of evidenceList) {
    const block = `[${item.chunkId}] Document: ${item.pdfName} | Page: ${item.pageNumber} | Chunk: ${item.chunkNumber}\n${item.text}\n`;
    if (used + block.length > maxChars) break;
    selected.push(item);
    used += block.length;
  }
  return selected;
};

export const formatEvidenceForPrompt = (evidenceList) =>
  evidenceList
    .map(
      (item) =>
        `[EVIDENCE_ID: ${item.chunkId}]\nDocument: ${item.pdfName}\nPDF ID: ${item.pdfId}\nPage: ${item.pageNumber}\nChunk: ${item.chunkNumber}\nText:\n${item.text}`
    )
    .join('\n\n---\n\n');
