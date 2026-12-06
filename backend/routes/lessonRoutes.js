import express from 'express';
import {
  generateLessonHandler,
  streamLessonProgress,
} from '../controllers/lessonController.js';
import {
  downloadExportHandler,
  exportLessonHandler,
  getExportStatusHandler,
  startExportHandler,
  streamExportProgress,
} from '../controllers/exportController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

// GET /api/lessons/progress/:jobId — SSE stream of 8-stage generation progress
router.get('/progress/:jobId', protect, streamLessonProgress);

// POST /api/lessons/generate — generate multi-stage educational presentation (JSON)
router.post('/generate', protect, generateLessonHandler);

// Async job-based MP4 export with live SSE progress & file download
router.post('/export/start', protect, startExportHandler);
router.get('/export/progress/:exportId', protect, streamExportProgress);
router.get('/export/status/:exportId', protect, getExportStatusHandler);
router.get('/export/download/:exportId', protect, downloadExportHandler);

// POST /api/lessons/export — synchronous MP4 render & stream (backward-compatible)
router.post('/export', protect, exportLessonHandler);

export default router;
