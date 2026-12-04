import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as xlsx from 'xlsx';
import * as fflate from 'fflate';

import { extractDocumentContent } from '../services/documentExtractor.js';
import { chunkDocumentSections, chunkPages } from '../services/pdfService.js';
import { vectorStore } from '../utils/vectorStore.js';
import { assertResearchPdfSelection } from '../services/researchService.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const tempDir = path.join(__dirname, 'temp_rag_tests');

// Helper to create synthetic 3072-dimensional normalized embeddings from text
const createMockEmbedding = (text) => {
  const vec = new Array(3072).fill(0);
  const words = String(text).toLowerCase().split(/\s+/).filter(Boolean);
  for (const word of words) {
    let hash = 0;
    for (let i = 0; i < word.length; i++) {
      hash = (hash * 31 + word.charCodeAt(i)) >>> 0;
    }
    const idx = hash % 3072;
    vec[idx] += 1;
  }
  // Normalize
  const mag = Math.sqrt(vec.reduce((sum, v) => sum + v * v, 0));
  return mag ? vec.map((v) => v / mag) : vec;
};

test.before(() => {
  if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
});

test.after(() => {
  if (fs.existsSync(tempDir)) {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('1. PDF extraction preserves page numbers for citations', async () => {
  const pdfPath = path.resolve(__dirname, '..', 'sample-valid.pdf');
  if (fs.existsSync(pdfPath)) {
    const { sections } = await extractDocumentContent(pdfPath, 'sample-valid.pdf', 'application/pdf');
    const chunks = chunkDocumentSections(sections, 'sample-valid.pdf');

    assert.ok(chunks.length > 0);
    assert.equal(chunks[0].sourceType, 'pdf');
    assert.equal(typeof chunks[0].pageNumber, 'number');
    assert.ok(chunks[0].pageNumber >= 1);
  }
});

test('2. DOCX extraction preserves paragraph structure and does not fabricate pages', async () => {
  const filePath = path.join(tempDir, 'manual.docx');
  const docXml =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Architecture Overview</w:t></w:r></w:p><w:p><w:r><w:t>The platform uses Node.js and MongoDB with custom RAG pipeline.</w:t></w:r></w:p></w:body></w:document>';
  const contentTypes =
    '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';

  const zipped = fflate.zipSync({
    '[Content_Types].xml': fflate.strToU8(contentTypes),
    'word/document.xml': fflate.strToU8(docXml),
  });
  fs.writeFileSync(filePath, Buffer.from(zipped));

  const { sections } = await extractDocumentContent(filePath, 'manual.docx');
  const chunks = chunkDocumentSections(sections, 'manual.docx');

  assert.ok(chunks.length > 0);
  assert.equal(chunks[0].sourceType, 'docx');
  assert.equal(chunks[0].pageNumber, null); // Must not fabricate page numbers
  assert.ok(chunks[0].paragraphNumber >= 1 || chunks[0].sectionHeading);
});

test('3. TXT and Markdown files extract structured headings and content', async () => {
  const mdPath = path.join(tempDir, 'guide.md');
  fs.writeFileSync(
    mdPath,
    '# API Guide\nAuthentication requires Bearer token.\n\n# Endpoints\nGET /api/pdf lists all user documents.'
  );

  const { sections } = await extractDocumentContent(mdPath, 'guide.md', 'text/markdown');
  const chunks = chunkDocumentSections(sections, 'guide.md');

  assert.ok(chunks.length >= 2);
  assert.equal(chunks[0].sourceType, 'md');
  assert.equal(chunks[0].pageNumber, null);
  assert.ok(chunks.some((c) => c.sectionHeading === 'API Guide'));
  assert.ok(chunks.some((c) => c.sectionHeading === 'Endpoints'));
});

test('4. PPTX extracts slide-by-slide text with slide numbers', async () => {
  const filePath = path.join(tempDir, 'presentation.pptx');

  const slide1Xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:sp><p:nvSpPr><p:cNvPr id="1" name="Title"/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>Quarterly Financial Results</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>';
  const slide2Xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:sp><p:nvSpPr><p:cNvPr id="2" name="Body"/><p:nvPr/></p:nvSpPr><p:txBody><a:p><a:r><a:t>Operating margin increased by 4 percent.</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>';
  const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/><Override PartName="/ppt/slides/slide2.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/></Types>';
  const presentationXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:sldIdLst><p:sldId id="256" r:id="rId1" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/><p:sldId id="257" r:id="rId2" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/></p:sldIdLst></p:presentation>';

  const zipped = fflate.zipSync({
    '[Content_Types].xml': fflate.strToU8(contentTypes),
    'ppt/presentation.xml': fflate.strToU8(presentationXml),
    'ppt/slides/slide1.xml': fflate.strToU8(slide1Xml),
    'ppt/slides/slide2.xml': fflate.strToU8(slide2Xml),
  });
  fs.writeFileSync(filePath, Buffer.from(zipped));

  const { sections } = await extractDocumentContent(filePath, 'presentation.pptx');
  const chunks = chunkDocumentSections(sections, 'presentation.pptx');

  assert.equal(chunks[0].sourceType, 'pptx');
  assert.equal(chunks[0].slideNumber, 1);
  assert.equal(chunks[1].slideNumber, 2);
  assert.ok(chunks[0].text.includes('Quarterly Financial Results'));
  assert.ok(chunks[1].text.includes('Operating margin'));
});

test('5. Multi-sheet XLSX preserves sheet names and row references', async () => {
  const filePath = path.join(tempDir, 'company.xlsx');
  const wb = xlsx.utils.book_new();

  const wsRevenue = xlsx.utils.aoa_to_sheet([
    ['Year', 'Revenue', 'Profit'],
    ['2024', '10M', '2M'],
    ['2025', '15M', '3.5M'],
  ]);
  xlsx.utils.book_append_sheet(wb, wsRevenue, 'Financials');

  const wsHR = xlsx.utils.aoa_to_sheet([
    ['Role', 'Headcount'],
    ['Engineering', '50'],
    ['Sales', '30'],
  ]);
  xlsx.utils.book_append_sheet(wb, wsHR, 'Headcount');

  xlsx.writeFile(wb, filePath);

  const { sections } = await extractDocumentContent(filePath, 'company.xlsx');
  const chunks = chunkDocumentSections(sections, 'company.xlsx');

  assert.ok(chunks.some((c) => c.sheetName === 'Financials' && c.text.includes('Revenue: 10M')));
  assert.ok(chunks.some((c) => c.sheetName === 'Headcount' && c.text.includes('Role: Engineering') && c.text.includes('Headcount: 50')));
  assert.ok(chunks.some((c) => c.rowNumber >= 2));
});

test('6. CSV extracts tabular relationships and cell values', async () => {
  const filePath = path.join(tempDir, 'customers.csv');
  fs.writeFileSync(filePath, 'ID,Customer,Country\n101,Acme Corp,USA\n102,Globex,UK');

  const { sections } = await extractDocumentContent(filePath, 'customers.csv', 'text/csv');
  const chunks = chunkDocumentSections(sections, 'customers.csv');

  assert.ok(chunks.length >= 1);
  assert.equal(chunks[0].sourceType, 'csv');
  assert.ok(chunks[0].text.includes('Acme Corp'));
  assert.ok(chunks[0].text.includes('Globex'));
});

test('7 & 8. Multi-document search vs single-document restricted search', () => {
  const userId = 'user_rag_test_1';
  const docId1 = 'doc_alpha_1';
  const docId2 = 'doc_beta_2';

  const entry1 = {
    pdfId: docId1,
    userId,
    pdfName: 'alpha.docx',
    chunkId: `${docId1}:1`,
    chunkNumber: 1,
    sourceType: 'docx',
    sectionHeading: 'Alpha Architecture',
    text: 'Alpha system uses microservices architecture with Redis cache.',
    embedding: createMockEmbedding('Alpha system uses microservices architecture with Redis cache.'),
  };

  const entry2 = {
    pdfId: docId2,
    userId,
    pdfName: 'beta.pptx',
    chunkId: `${docId2}:1`,
    chunkNumber: 1,
    sourceType: 'pptx',
    slideNumber: 3,
    text: 'Beta system uses monolithic database with Postgres storage.',
    embedding: createMockEmbedding('Beta system uses monolithic database with Postgres storage.'),
  };

  vectorStore.add(entry1);
  vectorStore.add(entry2);

  // Search across all documents for user
  const query = 'microservices architecture';
  const queryEmb = createMockEmbedding(query);
  const multiHits = vectorStore.search(query, queryEmb, 5, userId, 'all');
  assert.ok(multiHits.some((h) => h.pdfId === docId1));

  // Restrict search to docId2 only: docId1 must NOT appear
  const restrictedHits = vectorStore.search(query, queryEmb, 5, userId, docId2);
  assert.ok(!restrictedHits.some((h) => h.pdfId === docId1));

  // Clean up
  vectorStore.removeByPdfId(docId1);
  vectorStore.removeByPdfId(docId2);
});

test('9. User A cannot retrieve or delete User B documents (Tenant Isolation)', () => {
  const userA = 'user_alice';
  const userB = 'user_bob';
  const docB = 'doc_secret_b';

  const secretEntry = {
    pdfId: docB,
    userId: userB,
    pdfName: 'confidential.xlsx',
    chunkId: `${docB}:1`,
    chunkNumber: 1,
    sourceType: 'xlsx',
    text: 'Top secret proprietary algorithm hyperparameters.',
    embedding: createMockEmbedding('Top secret proprietary algorithm hyperparameters.'),
  };

  vectorStore.add(secretEntry);

  // User A searches for secret terms: User A MUST NOT receive User B's chunk
  const query = 'secret proprietary algorithm';
  const queryEmb = createMockEmbedding(query);
  const hitsA = vectorStore.search(query, queryEmb, 5, userA, 'all');

  assert.equal(hitsA.length, 0, "User A must not retrieve User B's documents");

  // User B can retrieve it
  const hitsB = vectorStore.search(query, queryEmb, 5, userB, 'all');
  assert.ok(hitsB.some((h) => h.pdfId === docB));

  // Clean up
  vectorStore.removeByPdfId(docB);
});

test('10. Deleting a document purges all its vectors from in-memory store', () => {
  const userId = 'user_deletion_test';
  const docId = 'doc_to_delete';

  const entry = {
    pdfId: docId,
    userId,
    pdfName: 'notes.txt',
    chunkId: `${docId}:1`,
    chunkNumber: 1,
    sourceType: 'txt',
    text: 'UniqueKeywordForDeletionVerification in file.',
    embedding: createMockEmbedding('UniqueKeywordForDeletionVerification in file.'),
  };

  vectorStore.add(entry);
  const query = 'UniqueKeywordForDeletionVerification';
  const queryEmb = createMockEmbedding(query);

  const beforeDelete = vectorStore.search(query, queryEmb, 5, userId, docId);
  assert.equal(beforeDelete.length, 1);

  // Delete
  vectorStore.removeByPdfId(docId);

  const afterDelete = vectorStore.search(query, queryEmb, 5, userId, docId);
  assert.equal(afterDelete.length, 0, 'Deleted document vectors must not appear in subsequent searches');
});

test('11. Rejection of corrupted, empty, and unsupported files', async () => {
  const emptyPath = path.join(tempDir, 'empty.md');
  fs.writeFileSync(emptyPath, '   ');

  await assert.rejects(
    () => extractDocumentContent(emptyPath, 'empty.md', 'text/markdown'),
    /File is empty/
  );

  const unsupportedPath = path.join(tempDir, 'script.py');
  fs.writeFileSync(unsupportedPath, 'print("hello")');

  await assert.rejects(
    () => extractDocumentContent(unsupportedPath, 'script.py', 'text/x-python'),
    /Unsupported file format/
  );
});

test('12. AI Research Mode selection validation enforces 2 to 20 documents and rejects duplicates', () => {
  assert.throws(() => assertResearchPdfSelection(['only_one']), /Select between 2 and 20/);
  assert.throws(
    () => assertResearchPdfSelection(Array.from({ length: 21 }, (_, i) => `doc_${i}`)),
    /Select between 2 and 20/
  );
  assert.throws(() => assertResearchPdfSelection(['doc_1', 'doc_1', 'doc_2']), /Duplicate/);
  assert.doesNotThrow(() => assertResearchPdfSelection(['doc_1', 'doc_2', 'doc_3']));
});
