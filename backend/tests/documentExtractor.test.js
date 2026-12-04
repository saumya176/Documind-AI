import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import * as xlsx from 'xlsx';
import * as fflate from 'fflate';
import {
  extractDocumentContent,
  getFileType,
  SUPPORTED_EXTENSIONS,
} from '../services/documentExtractor.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const tempDir = path.join(__dirname, 'temp_test_files');

test.before(() => {
  if (!fs.existsSync(tempDir)) fs.mkdirSync(tempDir, { recursive: true });
});

test.after(() => {
  if (fs.existsSync(tempDir)) {
    fs.rmSync(tempDir, { recursive: true, force: true });
  }
});

test('getFileType detects supported extensions accurately', () => {
  assert.equal(getFileType('report.pdf'), 'pdf');
  assert.equal(getFileType('paper.docx'), 'docx');
  assert.equal(getFileType('notes.txt'), 'txt');
  assert.equal(getFileType('readme.md'), 'md');
  assert.equal(getFileType('slides.pptx'), 'pptx');
  assert.equal(getFileType('financials.xlsx'), 'xlsx');
  assert.equal(getFileType('data.csv'), 'csv');
  assert.equal(getFileType('archive.zip'), null);
  assert.equal(getFileType('executable.exe'), null);
});

test('extractDocumentContent extracts TXT with sections', async () => {
  const filePath = path.join(tempDir, 'sample.txt');
  fs.writeFileSync(
    filePath,
    `Introduction\nThis is a test plain text document for RAG evaluation.\n\nKey Concepts\nHere are some key concepts regarding distributed systems and search retrieval.`
  );

  const result = await extractDocumentContent(filePath, 'sample.txt', 'text/plain');
  assert.equal(result.metadata.fileType, 'txt');
  assert.ok(result.sections.length >= 1);
  assert.ok(result.sections.some((s) => s.text.includes('distributed systems')));
});

test('extractDocumentContent extracts Markdown preserving headings', async () => {
  const filePath = path.join(tempDir, 'sample.md');
  fs.writeFileSync(
    filePath,
    `# Project Title\nOverview of the system architecture.\n\n## Installation\nRun npm install to configure dependencies.\n\n## Usage\nExecute npm start.`
  );

  const result = await extractDocumentContent(filePath, 'sample.md', 'text/markdown');
  assert.equal(result.metadata.fileType, 'md');
  assert.ok(result.sections.length >= 2);
  const headings = result.sections.map((s) => s.sectionTitle);
  assert.ok(headings.includes('Project Title') || headings.includes('Installation'));
});

test('extractDocumentContent extracts DOCX content', async () => {
  const filePath = path.join(tempDir, 'sample.docx');
  const docXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>Project Overview</w:t></w:r></w:p><w:p><w:r><w:t>This DOCX document contains detailed architecture requirements and user flow specifications.</w:t></w:r></w:p></w:body></w:document>';
  const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';

  const zipped = fflate.zipSync({
    '[Content_Types].xml': fflate.strToU8(contentTypes),
    'word/document.xml': fflate.strToU8(docXml),
  });
  fs.writeFileSync(filePath, Buffer.from(zipped));

  const result = await extractDocumentContent(filePath, 'sample.docx');
  assert.equal(result.metadata.fileType, 'docx');
  assert.ok(result.sections.length >= 1);
  assert.ok(result.sections.some((s) => s.text.includes('architecture requirements')));
});

test('extractDocumentContent extracts multi-sheet XLSX', async () => {
  const filePath = path.join(tempDir, 'sample.xlsx');
  const wb = xlsx.utils.book_new();

  const ws1Data = [
    ['Product', 'Category', 'Price'],
    ['Laptop', 'Electronics', 1200],
    ['Desk', 'Furniture', 350],
  ];
  const ws1 = xlsx.utils.aoa_to_sheet(ws1Data);
  xlsx.utils.book_append_sheet(wb, ws1, 'Products');

  const ws2Data = [
    ['Employee', 'Department', 'Salary'],
    ['Alice', 'Engineering', 95000],
    ['Bob', 'Design', 85000],
  ];
  const ws2 = xlsx.utils.aoa_to_sheet(ws2Data);
  xlsx.utils.book_append_sheet(wb, ws2, 'Staff');

  xlsx.writeFile(wb, filePath);

  const result = await extractDocumentContent(filePath, 'sample.xlsx');
  assert.equal(result.metadata.fileType, 'xlsx');
  assert.equal(result.metadata.sheetCount, 2);
  assert.ok(result.sections.some((s) => s.sheetName === 'Products' && s.text.includes('Laptop')));
  assert.ok(result.sections.some((s) => s.sheetName === 'Staff' && s.text.includes('Alice')));
});

test('extractDocumentContent extracts CSV tabular data', async () => {
  const filePath = path.join(tempDir, 'sample.csv');
  fs.writeFileSync(
    filePath,
    'City,Country,Population\nTokyo,Japan,37400000\nDelhi,India,30290000\nShanghai,China,27050000'
  );

  const result = await extractDocumentContent(filePath, 'sample.csv', 'text/csv');
  assert.equal(result.metadata.fileType, 'csv');
  assert.ok(result.sections.length >= 1);
  assert.ok(result.sections[0].text.includes('Tokyo'));
  assert.ok(result.sections[0].text.includes('37400000'));
});

test('extractDocumentContent extracts PPTX slide by slide', async () => {
  const filePath = path.join(tempDir, 'sample.pptx');

  const slide1Xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:sp><p:nvSpPr><p:cNvPr id="1" name="Title"/><p:nvPr><p:ph type="title"/></p:nvPr></p:nvSpPr><p:txBody><a:p><a:r><a:t>Quarterly Review</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>';
  const slide2Xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:sld xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:cSld><p:spTree><p:sp><p:nvSpPr><p:cNvPr id="2" name="Body"/><p:nvPr/></p:nvSpPr><p:txBody><a:p><a:r><a:t>Revenue grew by 25% year-over-year.</a:t></a:r></a:p></p:txBody></p:sp></p:spTree></p:cSld></p:sld>';
  const contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="xml" ContentType="application/xml"/><Override PartName="/ppt/presentation.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.presentation.main+xml"/><Override PartName="/ppt/slides/slide1.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/><Override PartName="/ppt/slides/slide2.xml" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/></Types>';
  const presentationXml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><p:presentation xmlns:p="http://schemas.openxmlformats.org/presentationml/2006/main"><p:sldIdLst><p:sldId id="256" r:id="rId1" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/><p:sldId id="257" r:id="rId2" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/></p:sldIdLst></p:presentation>';

  const zipped = fflate.zipSync({
    '[Content_Types].xml': fflate.strToU8(contentTypes),
    'ppt/presentation.xml': fflate.strToU8(presentationXml),
    'ppt/slides/slide1.xml': fflate.strToU8(slide1Xml),
    'ppt/slides/slide2.xml': fflate.strToU8(slide2Xml),
  });
  fs.writeFileSync(filePath, Buffer.from(zipped));

  const result = await extractDocumentContent(filePath, 'sample.pptx');
  assert.equal(result.metadata.fileType, 'pptx');
  assert.ok(result.sections.length >= 2);
  assert.equal(result.sections[0].slideNumber, 1);
  assert.equal(result.sections[1].slideNumber, 2);
  assert.ok(result.sections[0].text.includes('Quarterly Review'));
  assert.ok(result.sections[1].text.includes('Revenue grew by 25%'));
});

test('extractDocumentContent extracts existing PDF and keeps page numbers', async () => {
  const samplePdfPath = path.resolve(__dirname, '..', 'sample-valid.pdf');
  if (fs.existsSync(samplePdfPath)) {
    const result = await extractDocumentContent(samplePdfPath, 'sample-valid.pdf', 'application/pdf');
    assert.equal(result.metadata.fileType, 'pdf');
    assert.ok(result.metadata.pageCount >= 1);
    assert.ok(result.sections[0].pageNumber >= 1);
    assert.ok(result.sections[0].text.length > 0);
  }
});

test('extractDocumentContent throws error on empty or unsupported files', async () => {
  const emptyPath = path.join(tempDir, 'empty.txt');
  fs.writeFileSync(emptyPath, '');

  await assert.rejects(
    () => extractDocumentContent(emptyPath, 'empty.txt', 'text/plain'),
    /File is empty/
  );

  const unsupportedPath = path.join(tempDir, 'app.exe');
  fs.writeFileSync(unsupportedPath, 'fake binary');

  await assert.rejects(
    () => extractDocumentContent(unsupportedPath, 'app.exe', 'application/octet-stream'),
    /Unsupported file format/
  );
});
