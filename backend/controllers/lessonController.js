/**
 * lessonController.js
 *
 * Handles HTTP requests and SSE progress streaming for DocuMind AI
 * multi-stage presentation generation.
 */

import mongoose from 'mongoose';
import Pdf from '../models/Pdf.js';
import { generateLesson } from '../services/lessonService.js';
import { SUPPORTED_DURATIONS } from '../services/lessonPipeline/config.js';
import { progressManager } from '../utils/progressManager.js';

/**
 * GET /api/lessons/progress/:jobId
 * SSE endpoint for real-time 8-stage generation progress.
 */
export const streamLessonProgress = (req, res) => {
  const { jobId } = req.params;
  if (!jobId) {
    return res.status(400).json({ message: 'jobId is required.' });
  }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  progressManager.registerClient(jobId, res);
};

/**
 * POST /api/lessons/generate
 * Body: { pdfId: string, duration: 1|2|5|10|15|20, jobId?: string }
 */
export const generateLessonHandler = async (req, res) => {
  const { pdfId, duration, jobId } = req.body || {};

  if (!pdfId || !mongoose.Types.ObjectId.isValid(String(pdfId))) {
    return res.status(400).json({ message: 'Valid pdfId is required.' });
  }

  const dur = Number(duration);
  if (!SUPPORTED_DURATIONS.has(dur)) {
    return res
      .status(400)
      .json({ message: 'duration must be 1, 2, 5, 10, 15, or 20 (minutes).' });
  }

  try {
    const pdf = await Pdf.findOne({ _id: pdfId, userId: req.user._id });
    if (!pdf) {
      return res.status(404).json({ message: 'Document not found or access denied.' });
    }

    const lesson = await generateLesson(
      pdf._id.toString(),
      pdf.originalName,
      req.user._id.toString(),
      dur,
      { jobId }
    );

    return res.status(200).json({ lesson });
  } catch (err) {
    const status = err.status || 500;
    console.error('[lessonController] generateLesson failed:', err.message);
    if (jobId) {
      progressManager.updateProgress(jobId, {
        stage: 'failed',
        error: err.message,
        message: err.message,
      });
    }
    return res
      .status(status)
      .json({ message: err.message || 'Presentation generation failed.' });
  }
};
