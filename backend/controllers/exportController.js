/**
 * exportController.js
 *
 * Supports both:
 *   - POST /api/lessons/export/start        (async job + SSE progress + download)
 *   - GET  /api/lessons/export/progress/:id (SSE progress stream)
 *   - GET  /api/lessons/export/download/:id (stream finished MP4)
 *   - POST /api/lessons/export              (legacy synchronous download)
 */

import { randomUUID } from 'crypto';
import { createReadStream, existsSync, statSync } from 'fs';
import { rm } from 'fs/promises';
import mongoose from 'mongoose';
import Pdf from '../models/Pdf.js';
import { exportLesson, exportLessonToFile } from '../services/exportService.js';
import { progressManager } from '../utils/progressManager.js';

// In-memory registry of completed export files: exportId -> { userId, finalPath, tmpDir, filename, status }
const exportJobs = new Map();

const verifyPdfOwnership = async (pdfId, userId) => {
  if (!mongoose.Types.ObjectId.isValid(String(pdfId))) {
    return null;
  }
  const pdf = await Pdf.findOne({ _id: pdfId, userId });
  return pdf;
};

/**
 * POST /api/lessons/export/start
 * Starts MP4 rendering asynchronously and returns { exportId } immediately.
 */
export const startExportHandler = async (req, res) => {
  const { lessonData, pdfId } = req.body;

  if (!lessonData || !lessonData.slides?.length) {
    return res.status(400).json({ message: 'lessonData with slides is required.' });
  }
  if (!pdfId) {
    return res.status(400).json({ message: 'pdfId is required for authorization.' });
  }

  try {
    const pdf = await verifyPdfOwnership(pdfId, req.user._id);
    if (!pdf) {
      return res.status(404).json({ message: 'PDF not found or access denied.' });
    }
  } catch (err) {
    console.error('[exportController] PDF lookup failed:', err.message);
    return res.status(500).json({ message: 'Failed to verify PDF ownership.' });
  }

  const exportId = randomUUID();
  const safeTitle = (lessonData.title || 'presentation')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 50);
  const filename = `${safeTitle || 'lesson'}_${Date.now()}.mp4`;

  exportJobs.set(exportId, {
    userId: String(req.user._id),
    status: 'processing',
    finalPath: null,
    tmpDir: null,
    filename,
    error: null,
  });

  progressManager.createJob(exportId, 1);
  progressManager.updateProgress(exportId, {
    stage: 'exporting',
    percent: 2,
    message: `Preparing ${lessonData.slides.length} slides for video export…`,
    completed: false,
  });

  setImmediate(async () => {
    try {
      const { finalPath, tmpDir } = await exportLessonToFile(lessonData, exportId, (pct, msg) => {
        console.log(`[export ${exportId}] ${pct}% — ${msg}`);
        progressManager.updateProgress(exportId, {
          stage: pct >= 100 ? 'completed' : 'exporting',
          percent: pct,
          message: msg,
          completed: pct >= 100,
        });
      });

      exportJobs.set(exportId, {
        userId: String(req.user._id),
        status: 'completed',
        finalPath,
        tmpDir,
        filename,
        error: null,
      });

      progressManager.updateProgress(exportId, {
        stage: 'completed',
        percent: 100,
        message: 'Export complete! Downloading MP4…',
        completed: true,
      });

      // TTL cleanup after 15 minutes if client never downloads
      setTimeout(() => {
        const job = exportJobs.get(exportId);
        if (job?.tmpDir) {
          rm(job.tmpDir, { recursive: true, force: true }).catch(() => {});
        }
        exportJobs.delete(exportId);
      }, 15 * 60 * 1000);
    } catch (err) {
      console.error(`[exportController] Async export ${exportId} failed:`, err.message);
      exportJobs.set(exportId, {
        userId: String(req.user._id),
        status: 'failed',
        finalPath: null,
        tmpDir: null,
        filename,
        error: err.message,
      });
      progressManager.updateProgress(exportId, {
        stage: 'failed',
        error: err.message,
        message: `Video export failed: ${err.message}`,
      });
    } finally {
      progressManager.cleanup(exportId);
    }
  });

  return res.status(202).json({ exportId });
};

/**
 * GET /api/lessons/export/progress/:exportId
 * SSE stream of real-time export progress.
 */
export const streamExportProgress = (req, res) => {
  const { exportId } = req.params;
  if (!exportId) return res.status(400).json({ message: 'exportId is required.' });

  const job = exportJobs.get(exportId);
  if (job && job.userId !== String(req.user._id)) {
    return res.status(403).json({ message: 'Access denied.' });
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  if (typeof res.flushHeaders === 'function') res.flushHeaders();
  progressManager.registerClient(exportId, res);
};

/**
 * GET /api/lessons/export/status/:exportId
 * Polling fallback for export job progress and terminal status.
 */
export const getExportStatusHandler = (req, res) => {
  const { exportId } = req.params;
  if (!exportId) return res.status(400).json({ message: 'exportId is required.' });

  const job = exportJobs.get(exportId);
  if (!job) {
    return res.status(404).json({ message: 'Export job not found or expired.' });
  }
  if (job.userId !== String(req.user._id)) {
    return res.status(403).json({ message: 'Access denied.' });
  }

  const progress = progressManager.getJob(exportId);
  return res.json({
    exportId,
    status: job.status,
    stage: progress?.stage || (job.status === 'completed' ? 'completed' : job.status === 'failed' ? 'failed' : 'exporting'),
    percent: job.status === 'completed' ? 100 : (progress?.percent ?? 0),
    message:
      job.status === 'completed'
        ? 'Export complete! Downloading MP4…'
        : job.status === 'failed'
        ? job.error || 'Video export failed.'
        : progress?.message || 'Rendering MP4…',
    completed: job.status === 'completed',
    error: job.error || null,
  });
};

/**
 * GET /api/lessons/export/download/:exportId
 * Streams the completed MP4 file to the client and cleans up temp files afterward.
 */
export const downloadExportHandler = (req, res) => {
  const { exportId } = req.params;
  const job = exportJobs.get(exportId);

  if (!job) {
    return res.status(404).json({ message: 'Export job not found or expired.' });
  }
  if (job.userId !== String(req.user._id)) {
    return res.status(403).json({ message: 'Access denied.' });
  }
  if (job.status === 'failed') {
    return res.status(500).json({ message: job.error || 'Video export failed.' });
  }
  if (job.status !== 'completed' || !job.finalPath || !existsSync(job.finalPath)) {
    return res.status(409).json({ message: 'Video export is still processing.' });
  }

  const fileSize = statSync(job.finalPath).size;
  res.setHeader('Content-Type', 'video/mp4');
  res.setHeader('Content-Disposition', `attachment; filename="${job.filename}"`);
  res.setHeader('Content-Length', fileSize);
  res.setHeader('X-Export-Id', exportId);

  const stream = createReadStream(job.finalPath);
  let cleaned = false;
  const cleanupTemp = () => {
    if (cleaned) return;
    cleaned = true;
    if (job.tmpDir) {
      rm(job.tmpDir, { recursive: true, force: true }).catch(() => {});
    }
    exportJobs.delete(exportId);
  };

  stream.on('close', cleanupTemp);
  res.on('close', cleanupTemp);
  stream.on('error', (err) => {
    console.error('[exportController] Stream error:', err.message);
    cleanupTemp();
    if (!res.headersSent) res.status(500).end();
  });
  stream.pipe(res);
};

/**
 * POST /api/lessons/export
 * Synchronous MP4 export (backward-compatible).
 */
export const exportLessonHandler = async (req, res) => {
  const { lessonData, pdfId } = req.body;

  if (!lessonData || !lessonData.slides?.length) {
    return res.status(400).json({ message: 'lessonData with slides is required.' });
  }
  if (!pdfId) {
    return res.status(400).json({ message: 'pdfId is required for authorization.' });
  }

  try {
    const pdf = await verifyPdfOwnership(pdfId, req.user._id);
    if (!pdf) {
      return res.status(404).json({ message: 'PDF not found or access denied.' });
    }
  } catch (err) {
    console.error('[exportController] PDF lookup failed:', err.message);
    return res.status(500).json({ message: 'Failed to verify PDF ownership.' });
  }

  // Disable request/response idle timeout for large exports
  req.setTimeout?.(0);
  res.setTimeout?.(0);

  const exportId = randomUUID();
  console.log(`[exportController] Starting export ${exportId} — ${lessonData.slides.length} slides`);

  try {
    const videoBuffer = await exportLesson(
      lessonData,
      exportId,
      (pct, msg) => console.log(`[export ${exportId}] ${pct}% — ${msg}`)
    );

    const filename = `lesson_${Date.now()}.mp4`;

    res.setHeader('Content-Type', 'video/mp4');
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    res.setHeader('Content-Length', videoBuffer.length);
    res.setHeader('X-Export-Id', exportId);

    return res.end(videoBuffer);
  } catch (err) {
    console.error(`[exportController] Export ${exportId} failed:`, err.message);
    if (!res.headersSent) {
      return res.status(500).json({
        message: `Video export failed: ${err.message}`,
      });
    }
  }
};
