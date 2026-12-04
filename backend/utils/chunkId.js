export const makeChunkId = (pdfId, chunkNumber) => `${String(pdfId)}:${Number(chunkNumber)}`;

export const parseChunkId = (chunkId) => {
  if (!chunkId || typeof chunkId !== 'string') return null;
  const idx = chunkId.lastIndexOf(':');
  if (idx <= 0) return null;
  const pdfId = chunkId.slice(0, idx);
  const chunkNumber = Number(chunkId.slice(idx + 1));
  if (!pdfId || Number.isNaN(chunkNumber)) return null;
  return { pdfId, chunkNumber };
};
