import ResearchSession from '../models/ResearchSession.js';
import {
  validateResearchPdfAccess,
  runResearchSession,
} from '../services/researchService.js';
import { runVerificationForSession } from '../services/verificationService.js';

const RESEARCH_RATE_WINDOW_MS = 60 * 60 * 1000;
const RESEARCH_RATE_MAX = Number(process.env.RESEARCH_MAX_REQUESTS_PER_HOUR || 10);
const researchRequestLog = new Map();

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
};

export const createResearchSession = async (req, res) => {
  try {
    const { question, pdfIds } = req.body;
    if (!question?.trim()) {
      return res.status(400).json({ message: 'Question is required' });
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
    res.status(500).json({ message: 'Failed to list research sessions', error: error.message });
  }
};

export const getResearchSession = async (req, res) => {
  try {
    const session = await ResearchSession.findOne({ _id: req.params.id, userId: req.user._id });
    if (!session) return res.status(404).json({ message: 'Research session not found' });
    res.json({ session });
  } catch (error) {
    res.status(500).json({ message: 'Failed to fetch research session', error: error.message });
  }
};

export const verifyResearchSession = async (req, res) => {
  try {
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
