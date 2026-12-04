import express from 'express';
import {
  createResearchSession,
  listResearchSessions,
  getResearchSession,
  verifyResearchSession,
} from '../controllers/researchController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/', protect, createResearchSession);
router.get('/', protect, listResearchSessions);
router.get('/:id', protect, getResearchSession);
router.post('/:id/verify', protect, verifyResearchSession);

export default router;
