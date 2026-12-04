import express from 'express';
import { deletePdf, listPdfs, uploadPdf, streamUploadProgress } from '../controllers/pdfController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/upload', protect, uploadPdf);
router.get('/progress/:jobId', protect, streamUploadProgress);
router.get('/', protect, listPdfs);
router.delete('/:id', protect, deletePdf);

export default router;
