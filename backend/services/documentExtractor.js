import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { PDFParse } from 'pdf-parse';
import mammoth from 'mammoth';
import * as xlsx from 'xlsx';
import { OfficeParser } from 'officeparser';
import * as fflate from 'fflate';

/**
 * Supported file types mapping and validation
 */
export const SUPPORTED_EXTENSIONS = new Set([
  'pdf',
  'docx',
  'txt',
  'md',
  'pptx',
  'xlsx',
  'csv',
]);

export const MIME_TYPE_MAP = {
  pdf: ['application/pdf'],
  docx: [
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/msword',
  ],
  txt: ['text/plain'],
  md: ['text/markdown', 'text/x-markdown', 'text/plain'],
  pptx: [
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'application/vnd.ms-powerpoint',
  ],
  xlsx: [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-excel',
  ],
  csv: ['text/csv', 'application/csv', 'text/plain'],
};

export const getFileType = (filename = '', mimeType = '') => {
  const ext = path.extname(filename).toLowerCase().replace('.', '');
  if (SUPPORTED_EXTENSIONS.has(ext)) return ext;

  // Fallback to mimeType inspection if extension is unclear
  for (const [type, mimes] of Object.entries(MIME_TYPE_MAP)) {
    if (mimes.includes(mimeType)) return type;
  }
  return null;
};

/**
 * Compute SHA-256 hash of a file on disk
 */
export const computeFileHash = (filePath) => {
  const buffer = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buffer).digest('hex');
};

/**
 * PDF Text Extraction (preserving existing pdf-parse logic)
 */
export const extractPdf = async (filePath) => {
  const dataBuffer = fs.readFileSync(filePath);
  if (!dataBuffer || dataBuffer.length === 0) {
    throw new Error('PDF file is empty.');
  }

  let parser;
  let data;
  try {
    parser = new PDFParse({ data: dataBuffer, verbosity: 0 });
    data = await parser.getText();
  } catch (pdfErr) {
    if (pdfErr.message?.toLowerCase().includes('password') || pdfErr.name === 'PasswordException') {
      throw new Error(`Password-protected PDF files cannot be processed: ${path.basename(filePath)}`);
    }
    throw new Error(`Corrupted or unreadable PDF: ${pdfErr.message}`);
  } finally {
    if (parser) {
      try {
        await parser.destroy();
      } catch (_) {}
    }
  }

  const pages = (data.pages || []).map((page) => ({
    sourceType: 'pdf',
    pageNumber: page.num,
    text: page.text || '',
  }));

  const totalText = pages.map((p) => p.text).join('').trim();
  const pageCount = data.total || pages.length;

  // Check for scanned / non-extractable PDF
  const isScannedPdf = totalText.length < 50 && pageCount > 0;

  return {
    sections: pages,
    metadata: {
      fileType: 'pdf',
      pageCount,
      isScannedPdf,
      totalCharacters: totalText.length,
      ocrRequired: isScannedPdf,
    },
  };
};

/**
 * DOCX Text Extraction via mammoth
 */
export const extractDocx = async (filePath) => {
  const result = await mammoth.extractRawText({ path: filePath });
  const rawText = result.value || '';

  if (!rawText.trim()) {
    throw new Error('No readable text could be extracted from this DOCX file.');
  }

  // Split into paragraphs / sections while preserving meaningful line breaks
  const rawParagraphs = rawText.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

  const sections = [];
  let currentSectionTitle = null;

  for (let i = 0; i < rawParagraphs.length; i++) {
    const para = rawParagraphs[i];
    // Check if this short paragraph looks like a heading
    const firstLine = para.split('\n')[0].trim();
    if (firstLine.length < 90 && !firstLine.endsWith('.') && para.length < 120) {
      currentSectionTitle = firstLine;
    }

    sections.push({
      sourceType: 'docx',
      paragraphNumber: i + 1,
      sectionTitle: currentSectionTitle,
      text: para,
    });
  }

  return {
    sections,
    metadata: {
      fileType: 'docx',
      paragraphCount: rawParagraphs.length,
      totalCharacters: rawText.length,
    },
  };
};

/**
 * Plain Text & Markdown Extraction
 */
export const extractTextOrMarkdown = async (filePath, fileType) => {
  const content = fs.readFileSync(filePath, 'utf8');
  if (!content.trim()) {
    throw new Error(`File is empty (${fileType.toUpperCase()}).`);
  }

  const sections = [];
  const lines = content.split('\n');

  let currentHeading = null;
  let currentBlock = [];

  const flushBlock = (index) => {
    if (currentBlock.length > 0) {
      const blockText = currentBlock.join('\n').trim();
      if (blockText) {
        sections.push({
          sourceType: fileType,
          sectionTitle: currentHeading || `Section ${sections.length + 1}`,
          text: blockText,
        });
      }
      currentBlock = [];
    }
  };

  for (const line of lines) {
    const trimmed = line.trim();
    const isMdHeading = fileType === 'md' && /^#{1,6}\s+(.+)$/.test(trimmed);
    const isTxtHeading =
      fileType === 'txt' &&
      trimmed.length > 0 &&
      trimmed.length < 80 &&
      !trimmed.endsWith('.') &&
      /^[A-Z0-9][A-Za-z0-9\s:_\-]{2,70}$/.test(trimmed);

    if (isMdHeading || isTxtHeading) {
      flushBlock();
      currentHeading = isMdHeading ? trimmed.replace(/^#{1,6}\s+/, '') : trimmed;
      currentBlock.push(line);
    } else {
      currentBlock.push(line);
    }
  }
  flushBlock();

  // If no sections were identified, treat entire text as one section
  if (sections.length === 0 && content.trim()) {
    sections.push({
      sourceType: fileType,
      sectionTitle: 'Main Content',
      text: content.trim(),
    });
  }

  return {
    sections,
    metadata: {
      fileType,
      sectionCount: sections.length,
      totalCharacters: content.length,
    },
  };
};

/**
 * Fallback PPTX XML parser directly extracting slide XMLs using fflate
 */
const parsePptxDirectly = (filePath) => {
  const buffer = fs.readFileSync(filePath);
  const unzipped = fflate.unzipSync(new Uint8Array(buffer));

  const slideFiles = Object.keys(unzipped)
    .filter((k) => /^ppt\/slides\/slide\d+\.xml$/i.test(k))
    .sort((a, b) => {
      const numA = parseInt(a.replace(/\D/g, ''), 10) || 0;
      const numB = parseInt(b.replace(/\D/g, ''), 10) || 0;
      return numA - numB;
    });

  if (!slideFiles.length) {
    throw new Error('No slides found in PPTX file.');
  }

  const sections = [];
  slideFiles.forEach((slideKey, idx) => {
    const slideXml = fflate.strFromU8(unzipped[slideKey]);
    // Extract title if present: look for shape with type="title" or "ctrTitle"
    let slideTitle = null;
    const titleMatch = slideXml.match(/<p:sp>[\s\S]*?<p:ph[^>]*type="(?:title|ctrTitle)"[\s\S]*?<\/p:sp>/);
    if (titleMatch) {
      const titleTexts = [...titleMatch[0].matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map((m) => m[1]);
      if (titleTexts.length) slideTitle = titleTexts.join(' ').trim();
    }

    // Extract all text inside <a:t> tags
    const texts = [...slideXml.matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map((m) => m[1].trim()).filter(Boolean);
    const slideText = texts.join('\n');

    if (slideText) {
      sections.push({
        sourceType: 'pptx',
        slideNumber: idx + 1,
        sectionTitle: slideTitle || `Slide ${idx + 1}`,
        text: slideTitle && !slideText.startsWith(slideTitle) ? `${slideTitle}\n${slideText}` : slideText,
      });
    }
  });

  return {
    sections,
    metadata: {
      fileType: 'pptx',
      slideCount: slideFiles.length,
      totalCharacters: sections.reduce((sum, s) => sum + s.text.length, 0),
    },
  };
};

/**
 * PPTX Slide-by-Slide Extraction
 */
export const extractPptx = async (filePath) => {
  try {
    const ast = await OfficeParser.parseOffice(filePath);
    const nodes = ast.content || [];
    const slideNodes = nodes.filter((n) => n.type === 'slide');

    if (slideNodes.length > 0) {
      const sections = [];
      slideNodes.forEach((node, idx) => {
        const slideNumber = node.metadata?.slideNumber ?? idx + 1;
        // Collect text from children
        const textPieces = [];
        if (node.text) textPieces.push(node.text);
        if (Array.isArray(node.children)) {
          for (const c of node.children) {
            if (c.text) textPieces.push(c.text);
            if (Array.isArray(c.children)) {
              for (const gc of c.children) {
                if (gc.text) textPieces.push(gc.text);
              }
            }
          }
        }
        const combined = [...new Set(textPieces)].join('\n').trim();
        if (combined) {
          sections.push({
            sourceType: 'pptx',
            slideNumber,
            sectionTitle: `Slide ${slideNumber}`,
            text: combined,
          });
        }
      });

      if (sections.length > 0) {
        return {
          sections,
          metadata: {
            fileType: 'pptx',
            slideCount: slideNodes.length,
            totalCharacters: sections.reduce((sum, s) => sum + s.text.length, 0),
          },
        };
      }
    }
  } catch (err) {
    console.warn('[documentExtractor] OfficeParser failed on PPTX, attempting direct XML extraction:', err.message);
  }

  // Fallback to direct XML extraction
  return parsePptxDirectly(filePath);
};

/**
 * XLSX and CSV Tabular Extraction
 */
export const extractSpreadsheet = async (filePath, fileType) => {
  const buffer = fs.readFileSync(filePath);
  if (!buffer || buffer.length === 0) {
    throw new Error('Spreadsheet file is empty.');
  }

  const workbook = xlsx.read(buffer, { type: 'buffer' });
  const sheetNames = workbook.SheetNames || [];

  if (sheetNames.length === 0) {
    throw new Error('Workbook contains no sheets.');
  }

  const sections = [];
  let totalRows = 0;

  for (const sheetName of sheetNames) {
    const worksheet = workbook.Sheets[sheetName];
    if (!worksheet) continue;

    // Convert sheet to array of rows
    const rawRows = xlsx.utils.sheet_to_json(worksheet, { header: 1, defval: '' });
    // Filter out completely empty rows
    const rows = rawRows.filter((r) => Array.isArray(r) && r.some((c) => String(c).trim() !== ''));

    if (rows.length === 0) continue;
    totalRows += rows.length;

    const headers = rows[0].map((h, i) => (String(h).trim() ? String(h).trim() : `Col_${i + 1}`));
    const dataRows = rows.slice(1);

    if (dataRows.length === 0) {
      // Only headers
      sections.push({
        sourceType: fileType,
        sheetName,
        rowNumber: 1,
        sectionTitle: `Sheet: ${sheetName}`,
        text: `Sheet: ${sheetName}\nHeaders: ${headers.join(' | ')}`,
      });
      continue;
    }

    // Chunk rows in readable table format (e.g., 15-20 rows per chunk)
    const ROWS_PER_CHUNK = 20;
    for (let i = 0; i < dataRows.length; i += ROWS_PER_CHUNK) {
      const chunkRows = dataRows.slice(i, i + ROWS_PER_CHUNK);
      const startRowIdx = i + 2; // +1 for 0-index, +1 for header row
      const endRowIdx = startRowIdx + chunkRows.length - 1;

      const formattedRows = chunkRows
        .map((row, rIdx) => {
          const actualRow = startRowIdx + rIdx;
          const cellPairs = row
            .map((val, cIdx) => {
              const h = headers[cIdx] || `Col_${cIdx + 1}`;
              const v = String(val ?? '').trim();
              return v ? `${h}: ${v}` : null;
            })
            .filter(Boolean)
            .join(' | ');
          return cellPairs ? `[Row ${actualRow}] ${cellPairs}` : null;
        })
        .filter(Boolean);

      if (formattedRows.length === 0) continue;

      const sectionText = `Worksheet: ${sheetName}\nColumns: ${headers.join(' | ')}\nData (Rows ${startRowIdx} to ${endRowIdx}):\n${formattedRows.join('\n')}`;

      sections.push({
        sourceType: fileType,
        sheetName,
        rowNumber: startRowIdx,
        endRowNumber: endRowIdx,
        sectionTitle: `Sheet "${sheetName}" (Rows ${startRowIdx}-${endRowIdx})`,
        text: sectionText,
      });
    }
  }

  if (sections.length === 0) {
    throw new Error('No data could be extracted from this spreadsheet.');
  }

  return {
    sections,
    metadata: {
      fileType,
      sheetCount: sheetNames.length,
      rowCount: totalRows,
      totalCharacters: sections.reduce((sum, s) => sum + s.text.length, 0),
    },
  };
};

/**
 * Unified Document Extractor
 */
export const extractDocumentContent = async (filePath, originalName, mimeType) => {
  const fileType = getFileType(originalName, mimeType);
  if (!fileType) {
    const ext = path.extname(originalName);
    throw new Error(
      `Unsupported file format: ${ext || 'unknown'}. Supported formats are: .pdf, .docx, .txt, .md, .pptx, .xlsx, .csv.`
    );
  }

  if (!fs.existsSync(filePath)) {
    throw new Error(`File does not exist: ${filePath}`);
  }

  const stat = fs.statSync(filePath);
  if (stat.size === 0) {
    throw new Error(`File is empty: ${originalName}`);
  }

  const contentHash = computeFileHash(filePath);
  let result;

  switch (fileType) {
    case 'pdf':
      result = await extractPdf(filePath);
      break;
    case 'docx':
      result = await extractDocx(filePath);
      break;
    case 'txt':
    case 'md':
      result = await extractTextOrMarkdown(filePath, fileType);
      break;
    case 'pptx':
      result = await extractPptx(filePath);
      break;
    case 'xlsx':
    case 'csv':
      result = await extractSpreadsheet(filePath, fileType);
      break;
    default:
      throw new Error(`Unsupported file type: ${fileType}`);
  }

  if (result && result.metadata) {
    result.metadata.contentHash = contentHash;
  }

  return result;
};
