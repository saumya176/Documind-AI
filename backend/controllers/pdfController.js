import fs from 'fs';
import os from 'os';
import path from 'path';
import multer from 'multer';
import mongoose from 'mongoose';
import { fileURLToPath } from 'url';
import Pdf from '../models/Pdf.js';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import { extractDocumentContent, getFileType, computeFileHash } from '../services/documentExtractor.js';
import { chunkDocumentSections, buildEmbeddingChunks } from '../services/pdfService.js';
import { vectorStore } from '../utils/vectorStore.js';
import { progressManager } from '../utils/progressManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProd = () => process.env.NODE_ENV === 'production';

const safeUnlink = (filePath) => {
  if (!filePath) return;
  try {
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch (err) {
    console.warn('[pdfController] Failed to clean up temporary file:', err.message);
  }
};

const getTempUploadDir = () => {
  if (process.env.UPLOAD_DIR) {
    return path.resolve(__dirname, '..', process.env.UPLOAD_DIR);
  }
  return path.join(os.tmpdir(), 'documind-uploads');
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    const uploadDir = getTempUploadDir();
    fs.mkdirSync(uploadDir, { recursive: true });
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const baseName = path.basename(file.originalname || 'document');
    const sanitizedName = baseName.replace(/[^a-zA-Z0-9._\- ]/g, '_');
    const uniqueSuffix = `${Date.now()}-${Math.round(Math.random() * 1e9)}`;
    cb(null, `${uniqueSuffix}-${sanitizedName}`);
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: Number(process.env.MAX_FILE_SIZE || 25 * 1024 * 1024),
    files: 10,
  },
  fileFilter: (_req, file, cb) => {
    const fileType = getFileType(file.originalname, file.mimetype);
    if (fileType) {
      cb(null, true);
    } else {
      cb(
        new Error(
          `Unsupported file format: "${file.originalname}". Supported formats are: .pdf, .docx, .txt, .md, .pptx, .xlsx, .csv`
        )
      );
    }
  },
});

/**
 * Process a single uploaded file through extraction, chunking, embedding and storage
 * Emits real-time progress events for each distinct stage.
 */
const processSingleFile = async (file, userId, options = {}) => {
  const { jobId, fileIndex = 0, totalFiles = 1 } = options;
  const filePath = file.path;
  const tTotalStart = Date.now();

  const fileProgressBase = (fileIndex / totalFiles) * 100;
  const fileProgressSpan = (1 / totalFiles) * 100;

  const emitStage = (stage, relPercent, message, extra = {}) => {
    if (!jobId) return;
    const currentPercent = Math.min(
      Math.round(fileProgressBase + (relPercent / 100) * fileProgressSpan),
      99
    );
    progressManager.updateProgress(jobId, {
      stage,
      percent: currentPercent,
      currentFile: file.originalname,
      fileIndex: fileIndex + 1,
      totalFiles,
      message,
      ...extra,
    });
  };

  try {
    emitStage('uploading', 5, `Checking content for "${file.originalname}"...`);

    // Content-based cryptographic deduplication
    const contentHash = computeFileHash(filePath);
    const existing = await Pdf.findOne({
      userId,
      contentHash,
      status: 'completed',
    });

    if (existing) {
      emitStage('completed', 100, `"${file.originalname}" was already indexed (content verified).`);
      return {
        pdf: existing,
        chunkCount: existing.chunkCount,
        isDuplicate: true,
        message: `"${file.originalname}" was already uploaded and indexed.`,
      };
    }

    // 1. Text Extraction
    emitStage('extracting', 15, `Extracting text from "${file.originalname}"...`);
    const tExtractStart = Date.now();
    let extractionResult;
    try {
      extractionResult = await extractDocumentContent(filePath, file.originalname, file.mimetype);
    } catch (extractErr) {
      emitStage('failed', 0, `Extraction failed: ${extractErr.message}`);
      throw extractErr;
    }
    const extractionMs = Date.now() - tExtractStart;

    const { sections, metadata } = extractionResult;

    // 2. Chunking
    emitStage('chunking', 35, `Splitting "${file.originalname}" into semantic chunks...`);
    const tChunkStart = Date.now();
    const chunks = chunkDocumentSections(sections, file.originalname);
    const chunkingMs = Date.now() - tChunkStart;

    if (!chunks.length) {
      if (metadata.isScannedPdf) {
        throw new Error(
          'No text could be extracted from this PDF. It appears to be a scanned document, which requires OCR (OCR is not supported).'
        );
      }
      throw new Error(`No text could be extracted from "${file.originalname}". The file may be empty or unreadable.`);
    }

    // Create database record with 'processing' status (chunks/vectors live in MongoDB; temp file is removed after indexing)
    const pdfDoc = await Pdf.create({
      userId,
      filename: file.filename,
      originalName: file.originalname,
      path: `mongodb://chunks/${file.filename}`,
      size: file.size,
      contentHash,
      fileType: metadata.fileType || 'pdf',
      pageCount: metadata.pageCount || 0,
      slideCount: metadata.slideCount || 0,
      sheetCount: metadata.sheetCount || 0,
      rowCount: metadata.rowCount || 0,
      chunkCount: chunks.length,
      status: 'processing',
    });

    // 3. Embedding Generation
    emitStage('embedding', 50, `Generating Gemini embeddings for ${chunks.length} chunks...`, {
      chunksCompleted: 0,
      totalChunks: chunks.length,
    });

    const tEmbedStart = Date.now();
    try {
      const vectors = await buildEmbeddingChunks(chunks, pdfDoc._id, userId, file.originalname, {
        onProgress: ({ completed, total }) => {
          emitStage(
            'embedding',
            50 + Math.round((completed / total) * 35),
            `Embedding "${file.originalname}" (${completed}/${total} chunks)...`,
            { chunksCompleted: completed, totalChunks: total }
          );
        },
      });
      const embeddingMs = Date.now() - tEmbedStart;

      // 4. Saving and Indexing
      emitStage('indexing', 90, `Persisting ${vectors.length} vectors in MongoDB Atlas...`);
      const tIndexStart = Date.now();
      await vectorStore.removeByPdfId(pdfDoc._id);
      await vectorStore.addMany(vectors);
      const indexingMs = Date.now() - tIndexStart;

      const totalMs = Date.now() - tTotalStart;
      console.log(
        `[Pipeline Stats] ${file.originalname}: extract=${extractionMs}ms chunk=${chunkingMs}ms embed=${embeddingMs}ms index=${indexingMs}ms total=${totalMs}ms`
      );

      pdfDoc.status = 'completed';
      pdfDoc.processingStats = {
        extractionMs,
        chunkingMs,
        embeddingMs,
        indexingMs,
        totalMs,
      };
      await pdfDoc.save();

      emitStage('completed', 100, `"${file.originalname}" indexed successfully (${chunks.length} chunks).`);

      return {
        pdf: pdfDoc,
        chunkCount: chunks.length,
        isDuplicate: false,
        processingStats: pdfDoc.processingStats,
        ocrNotice: metadata.isScannedPdf ? 'Scanned document may require OCR for full text.' : undefined,
      };
    } catch (embedError) {
      console.error(`Embedding failed for ${file.originalname}:`, embedError.message);
      await Pdf.findByIdAndDelete(pdfDoc._id);
      await vectorStore.removeByPdfId(pdfDoc._id);
      emitStage('failed', 0, `Embedding failed: ${embedError.message}`);
      throw new Error(`Embedding generation failed: ${embedError.message}`);
    }
  } finally {
    // Always clean up temporary uploaded file so ephemeral disk on Render is never exhausted
    safeUnlink(filePath);
  }
};

/**
 * Handle multipart file upload with bounded concurrency and real-time progress
 */
export const uploadPdf = async (req, res) => {
  upload.any()(req, res, async (err) => {
    if (err) {
      if (err instanceof multer.MulterError) {
        const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;
        const msg =
          err.code === 'LIMIT_FILE_SIZE'
            ? 'Uploaded file exceeds the maximum allowed size limit.'
            : err.code === 'LIMIT_FILE_COUNT'
            ? 'Maximum 10 files can be uploaded at once.'
            : err.message;
        return res.status(status).json({ message: msg });
      }
      return res.status(400).json({ message: err.message });
    }

    const files = req.files || (req.file ? [req.file] : []);
    if (!files.length) {
      return res.status(400).json({ message: 'No file uploaded' });
    }

    const jobId =
      req.headers['x-job-id'] ||
      req.body?.jobId ||
      req.query?.jobId ||
      `job_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    progressManager.createJob(jobId, files.length);

    try {
      const processedResults = [];
      const errors = [];
      const CONCURRENT_FILES = Number(process.env.CONCURRENT_FILE_UPLOADS || 2);

      let nextIndex = 0;
      const workers = new Array(Math.min(CONCURRENT_FILES, files.length)).fill(null).map(async () => {
        while (nextIndex < files.length) {
          const currentIdx = nextIndex++;
          const file = files[currentIdx];
          try {
            const result = await processSingleFile(file, req.user._id, {
              jobId,
              fileIndex: currentIdx,
              totalFiles: files.length,
            });
            processedResults.push(result);
          } catch (fileErr) {
            errors.push({ filename: file.originalname, error: fileErr.message });
          }
        }
      });

      await Promise.all(workers);

      // Final progress broadcast
      progressManager.updateProgress(jobId, {
        stage: errors.length === files.length ? 'failed' : 'completed',
        percent: 100,
        message: errors.length
          ? `Processed ${processedResults.length} file(s), ${errors.length} failed`
          : `All ${processedResults.length} document(s) indexed successfully`,
        results: processedResults,
      });
      progressManager.cleanup(jobId);

      if (processedResults.length === 0 && errors.length > 0) {
        return res.status(400).json({
          jobId,
          message: errors[0].error,
          errors,
        });
      }

      // If single file uploaded, maintain standard response shape
      if (files.length === 1 && processedResults.length === 1) {
        const item = processedResults[0];
        return res.status(201).json({
          jobId,
          message: item.isDuplicate
            ? item.message
            : `${item.pdf.originalName} uploaded and processed`,
          pdf: item.pdf,
          chunkCount: item.chunkCount,
          isDuplicate: item.isDuplicate,
          processingStats: item.processingStats,
          ocrNotice: item.ocrNotice,
        });
      }

      // Multi-file response
      return res.status(201).json({
        jobId,
        message:
          `Processed ${processedResults.length} file(s)` +
          (errors.length ? `, ${errors.length} failed` : ''),
        pdfs: processedResults.map((r) => r.pdf),
        results: processedResults,
        errors,
      });
    } catch (error) {
      console.error('Document upload failed:', error.message);
      progressManager.updateProgress(jobId, {
        stage: 'failed',
        percent: 0,
        message: error.message,
        error: error.message,
      });
      progressManager.cleanup(jobId);
      res.status(500).json({
        jobId,
        message: 'Document upload failed',
        ...(isProd() ? {} : { error: error.message }),
      });
    }
  });
};

/**
 * Server-Sent Events (SSE) endpoint for real-time upload and indexing progress
 */
export const streamUploadProgress = (req, res) => {
  const { jobId } = req.params;
  if (!jobId) {
    return res.status(400).json({ message: 'jobId is required' });
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  progressManager.registerClient(jobId, res);
};

export const listPdfs = async (req, res) => {
  try {
    const pdfs = await Pdf.find({ userId: req.user._id }).sort({ createdAt: -1 });
    res.json({ pdfs, documents: pdfs });
  } catch (error) {
    res.status(500).json({
      message: 'Failed to load documents',
      ...(isProd() ? {} : { error: error.message }),
    });
  }
};

export const deletePdf = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid document ID' });
    }

    const pdf = await Pdf.findOneAndDelete({ _id: req.params.id, userId: req.user._id });
    if (!pdf) return res.status(404).json({ message: 'Document not found' });

    // Remove from MongoDB vector store
    await vectorStore.removeByPdfId(pdf._id);

    // Clean up physical file on disk if it exists locally (legacy records)
    if (pdf.path && !pdf.path.startsWith('mongodb://')) {
      const absolutePath = path.resolve(__dirname, '..', pdf.path);
      safeUnlink(absolutePath);
    }

    // Clean up associated conversations
    const deletedConvs = await Conversation.find({ pdfId: pdf._id, userId: req.user._id });
    const convIds = deletedConvs.map((c) => c._id);
    if (convIds.length > 0) {
      await Message.deleteMany({ conversationId: { $in: convIds } });
      await Conversation.deleteMany({ _id: { $in: convIds } });
    }

    res.json({ message: 'Document deleted successfully' });
  } catch (error) {
    res.status(500).json({
      message: 'Failed to delete document',
      ...(isProd() ? {} : { error: error.message }),
    });
  }
};
