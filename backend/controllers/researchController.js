import mongoose from 'mongoose';
import ResearchSession from '../models/ResearchSession.js';
import {
  validateResearchPdfAccess,
  runResearchSession,
} from '../services/researchService.js';
import { runVerificationForSession } from '../services/verificationService.js';

const RESEARCH_RATE_WINDOW_MS = 60 * 60 * 1000;
const RESEARCH_RATE_MAX = Number(process.env.RESEARCH_MAX_REQUESTS_PER_HOUR || 10);
const researchRequestLog = new Map();
const isProd = () => process.env.NODE_ENV === 'production';

const checkResearchRateLimit = (userId) => {
  const now = Date.now();
  const key = String(userId);
  const recent = (researchRequestLog.get(key) || []).filter((ts) => now - ts < RESEARCH_RATE_WINDOW_MS);
  if (recent.length >= RESEARCH_RATE_MAX) {
    const err = new Error('Research request limit reached. Please try again later.');
    err.status = 429;
    throw err;
  }
  recent.push(now);
  researchRequestLog.set(key, recent);

  // Prune stale keys periodically to keep memory bounded
  if (researchRequestLog.size > 500) {
    for (const [k, timestamps] of researchRequestLog.entries()) {
      const active = timestamps.filter((ts) => now - ts < RESEARCH_RATE_WINDOW_MS);
      if (active.length === 0) researchRequestLog.delete(k);
      else researchRequestLog.set(k, active);
    }
  }
};

export const createResearchSession = async (req, res) => {
  try {
    const { question, pdfIds } = req.body || {};
    if (typeof question !== 'string' || !question.trim()) {
      return res.status(400).json({ message: 'Question is required' });
    }
    if (question.trim().length > 4000) {
      return res.status(400).json({ message: 'Question is too long (max 4,000 characters)' });
    }
    if (!Array.isArray(pdfIds) || pdfIds.some((id) => !mongoose.Types.ObjectId.isValid(String(id)))) {
      return res.status(400).json({ message: 'Invalid document ID in selection' });
    }

    checkResearchRateLimit(req.user._id);
    const pdfs = await validateResearchPdfAccess(req.user._id, pdfIds);

    const session = await ResearchSession.create({
      userId: req.user._id,
      question: question.trim(),
      pdfIds: pdfs.map((p) => p._id),
      status: 'queued',
      progressSteps: [],
    });

    setImmediate(() => {
      runResearchSession(session._id, req.user._id).catch((error) => {
        console.error('Research session failed:', error.message);
      });
    });

    res.status(202).json({ session });
  } catch (error) {
    const status = error.status || 500;
    res.status(status).json({ message: error.message || 'Failed to create research session' });
  }
};

export const listResearchSessions = async (req, res) => {
  try {
    const sessions = await ResearchSession.find({ userId: req.user._id })
      .sort({ createdAt: -1 })
      .limit(30);
    res.json({ sessions });
  } catch (error) {
    res.status(500).json({
      message: 'Failed to list research sessions',
      ...(isProd() ? {} : { error: error.message }),
    });
  }
};

export const getResearchSession = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid research session ID' });
    }
    const session = await ResearchSession.findOne({ _id: req.params.id, userId: req.user._id });
    if (!session) return res.status(404).json({ message: 'Research session not found' });
    res.json({ session });
  } catch (error) {
    res.status(500).json({
      message: 'Failed to fetch research session',
      ...(isProd() ? {} : { error: error.message }),
    });
  }
};

export const verifyResearchSession = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid research session ID' });
    }
    const session = await ResearchSession.findOne({ _id: req.params.id, userId: req.user._id });
    if (!session) {
      return res.status(404).json({ message: 'Research session not found' });
    }

    checkResearchRateLimit(req.user._id);

    setImmediate(() => {
      runVerificationForSession(req.params.id, req.user._id).catch((error) => {
        console.error('Verification failed:', error.message);
      });
    });

    res.status(202).json({ message: 'Verification started' });
  } catch (error) {
    const status = error.status || 500;
    res.status(status).json({ message: error.message || 'Failed to start verification' });
  }
};
