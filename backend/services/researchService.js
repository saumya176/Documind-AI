import Pdf from '../models/Pdf.js';
import ResearchSession from '../models/ResearchSession.js';
import { embedQuery, expandQuery, geminiJsonRequest } from '../utils/gemini.js';
import { vectorStore } from '../utils/vectorStore.js';
import { makeChunkId } from '../utils/chunkId.js';
import {
  buildEvidenceRegistry,
  trimEvidenceForContext,
  formatEvidenceForPrompt,
} from '../utils/evidenceRegistry.js';
import { validateCitationId } from './citationValidator.js';

export const RESEARCH_MIN_PDFS = 2;
export const RESEARCH_MAX_PDFS = 20;

export const assertResearchPdfSelection = (pdfIds) => {
  if (!Array.isArray(pdfIds) || pdfIds.length < RESEARCH_MIN_PDFS || pdfIds.length > RESEARCH_MAX_PDFS) {
    throw new Error(`Select between ${RESEARCH_MIN_PDFS} and ${RESEARCH_MAX_PDFS} PDFs for research mode.`);
  }
  if (new Set(pdfIds.map(String)).size !== pdfIds.length) {
    throw new Error('Duplicate PDFs are not allowed in research mode.');
  }
};

const defaultSteps = () => [
  { key: 'validate', label: 'Validating document access', status: 'pending' },
  { key: 'decompose', label: 'Breaking question into subquestions', status: 'pending' },
  { key: 'retrieve', label: 'Retrieving evidence across documents', status: 'pending' },
  { key: 'synthesize', label: 'Generating structured research report', status: 'pending' },
  { key: 'finalize', label: 'Finalizing citations and metadata', status: 'pending' },
];

const setStep = async (sessionId, key, status, message) => {
  const session = await ResearchSession.findById(sessionId);
  if (!session) return;
  session.progressSteps = session.progressSteps.map((step) => {
    const plain = typeof step.toObject === 'function' ? step.toObject() : step;
    return plain.key === key ? { ...plain, status, message, updatedAt: new Date() } : plain;
  });
  await session.save();
};

export const validateResearchPdfAccess = async (userId, pdfIds) => {
  assertResearchPdfSelection(pdfIds);
  const uniqueIds = [...new Set(pdfIds.map(String))];
  const pdfs = await Pdf.find({ _id: { $in: uniqueIds }, userId });
  if (pdfs.length !== uniqueIds.length) {
    throw new Error('One or more selected PDFs were not found or are not accessible.');
  }

  return pdfs;
};

const decomposeQuestion = async (question, pdfNames) => {
  const prompt = `You are a research planning assistant.
Break the user's complex multi-document question into 3-7 focused subquestions for retrieval.
Each subquestion must be answerable from PDF excerpts and useful for cross-document comparison.

Documents:
${pdfNames.map((name) => `- ${name}`).join('\n')}

Main question:
${question}

Return JSON:
{
  "subQuestions": ["...", "..."]
}`;

  const parsed = await geminiJsonRequest({ prompt });
  const subQuestions = Array.isArray(parsed?.subQuestions)
    ? parsed.subQuestions.map(String).filter(Boolean).slice(0, 7)
    : [];
  if (!subQuestions.length) {
    return [question];
  }
  return subQuestions;
};

const retrieveEvidenceForSubquestions = async (subQuestions, userId, pdfIds) => {
  const topKPerSub = Number(process.env.RESEARCH_TOP_K_PER_SUB || 5);
  const maxChunks = Number(process.env.RESEARCH_MAX_CHUNKS || 40);
  const evidenceById = new Map();

  for (const subQuestion of subQuestions) {
    const expanded = await expandQuery(subQuestion);
    const embedding = await embedQuery(expanded);
    const chunks = await vectorStore.search(expanded, embedding, topKPerSub, userId, null, pdfIds);

    for (const chunk of chunks) {
      const chunkId = chunk.chunkId || makeChunkId(chunk.pdfId, chunk.chunkNumber);
      if (!evidenceById.has(chunkId)) {
        evidenceById.set(chunkId, { ...chunk, chunkId });
      }
    }
  }

  return [...evidenceById.values()].slice(0, maxChunks);
};

const sanitizeReportCitations = (report, evidenceMap) => {
  const sections = [
    'keyFindings',
    'similarities',
    'differences',
    'methodologies',
    'limitations',
    'conclusions',
    'disagreements',
  ];

  for (const section of sections) {
    if (!Array.isArray(report[section])) continue;
    report[section] = report[section].map((item) => {
      const citationIds = (item.citationIds || []).filter((id) => validateCitationId(id, evidenceMap).valid);
      return { ...item, citationIds };
    });
  }

  if (Array.isArray(report.claims)) {
    report.claims = report.claims.map((claim, index) => {
      const citationIds = (claim.citationIds || []).filter((id) => validateCitationId(id, evidenceMap).valid);
      return {
        id: claim.id || `claim_${index + 1}`,
        text: claim.text || '',
        citationIds,
      };
    });
  }

  return report;
};

const generateStructuredReport = async (question, subQuestions, evidenceList) => {
  const evidencePrompt = formatEvidenceForPrompt(evidenceList);
  const prompt = `You are an AI research analyst producing a grounded multi-document report.

Rules:
- Use ONLY the provided evidence blocks.
- Every factual statement must include citationIds that reference EVIDENCE_ID values exactly.
- Never invent page numbers, document names, or evidence IDs.
- If evidence is missing, add the gap to missingInformation.
- If sources conflict, add an entry to disagreements.
- Extract meaningful factual claims into claims[] with unique ids (claim_1, claim_2, ...).

Subquestions analyzed:
${subQuestions.map((q, i) => `${i + 1}. ${q}`).join('\n')}

Main question:
${question}

Evidence:
${evidencePrompt}

Return JSON with this shape:
{
  "executiveSummary": "string",
  "keyFindings": [{"text":"", "citationIds":["pdfId:chunkNumber"]}],
  "similarities": [{"text":"", "citationIds":[]}],
  "differences": [{"text":"", "citationIds":[]}],
  "methodologies": [{"text":"", "citationIds":[]}],
  "limitations": [{"text":"", "citationIds":[]}],
  "conclusions": [{"text":"", "citationIds":[]}],
  "missingInformation": ["string"],
  "disagreements": [{"text":"", "citationIds":[]}],
  "claims": [{"id":"claim_1", "text":"", "citationIds":[]}]
}`;

  return geminiJsonRequest({ prompt });
};

export const runResearchSession = async (sessionId, userId) => {
  const session = await ResearchSession.findOne({ _id: sessionId, userId });
  if (!session) throw new Error('Research session not found');

  session.status = 'running';
  session.progressSteps = defaultSteps();
  session.error = undefined;
  await session.save();

  try {
    await setStep(sessionId, 'validate', 'active');
    const pdfs = await validateResearchPdfAccess(userId, session.pdfIds);
    await setStep(sessionId, 'validate', 'done', `Validated ${pdfs.length} documents`);

    await setStep(sessionId, 'decompose', 'active');
    const subQuestions = await decomposeQuestion(
      session.question,
      pdfs.map((p) => p.originalName)
    );
    session.subQuestions = subQuestions;
    await session.save();
    await setStep(sessionId, 'decompose', 'done', `Created ${subQuestions.length} subquestions`);

    await setStep(sessionId, 'retrieve', 'active');
    const rawEvidence = await retrieveEvidenceForSubquestions(
      subQuestions,
      userId,
      pdfs.map((p) => p._id.toString())
    );
    const pdfMetaById = new Map(pdfs.map((p) => [String(p._id), p]));
    const { evidenceMap, evidenceList } = buildEvidenceRegistry(rawEvidence, pdfMetaById);
    const trimmedEvidence = trimEvidenceForContext(
      evidenceList,
      Number(process.env.RESEARCH_MAX_CONTEXT_CHARS || 80000)
    );
    session.evidence = trimmedEvidence;
    await session.save();
    await setStep(sessionId, 'retrieve', 'done', `Retrieved ${trimmedEvidence.length} evidence chunks`);

    await setStep(sessionId, 'synthesize', 'active');
    const report = await generateStructuredReport(session.question, subQuestions, trimmedEvidence);
    await setStep(sessionId, 'synthesize', 'done', 'Report generated');

    await setStep(sessionId, 'finalize', 'active');
    const sanitizedReport = sanitizeReportCitations(report, evidenceMap);
    session.report = sanitizedReport;
    session.status = 'completed';
    await setStep(sessionId, 'finalize', 'done', 'Research completed');
    await session.save();

    return session;
  } catch (error) {
    session.status = 'failed';
    session.error = error.message;
    const activeStep = session.progressSteps.find((s) => s.status === 'active');
    if (activeStep) {
      await setStep(sessionId, activeStep.key, 'error', error.message);
    }
    await session.save();
    throw error;
  }
};
