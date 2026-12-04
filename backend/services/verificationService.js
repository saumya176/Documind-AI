import ResearchSession from '../models/ResearchSession.js';
import { geminiJsonRequest } from '../utils/gemini.js';
import {
  VERIFICATION_STATUS,
  validateClaimCitations,
  validateExcerpt,
  computeVerificationSummary,
  resolveVerificationStatus,
} from './citationValidator.js';

const VERIFICATION_DISCLAIMER =
  'Verification uses retrieved passages and model-assisted checks. It does not guarantee factual truth.';

const withTimeout = (promise, ms) =>
  Promise.race([
    promise,
    new Promise((_, reject) => {
      setTimeout(() => reject(new Error('Verification timed out')), ms);
    }),
  ]);

const buildEvidenceMapFromSession = (session) => {
  const map = new Map();
  for (const item of session.evidence || []) {
    map.set(item.chunkId, item);
  }
  return map;
};

const extractClaimsFromReport = (report) => {
  if (Array.isArray(report?.claims) && report.claims.length) {
    return report.claims.map((claim, index) => ({
      id: claim.id || `claim_${index + 1}`,
      text: claim.text || '',
      citationIds: claim.citationIds || [],
    }));
  }

  const fallback = [];
  const sections = ['keyFindings', 'similarities', 'differences', 'conclusions'];
  let counter = 1;
  for (const section of sections) {
    for (const item of report?.[section] || []) {
      if (!item?.text) continue;
      fallback.push({
        id: `claim_${counter}`,
        text: item.text,
        citationIds: item.citationIds || [],
      });
      counter += 1;
    }
  }
  return fallback;
};

const verifySingleClaim = async (claim, evidenceMap) => {
  const citationValidation = validateClaimCitations(claim, evidenceMap);
  const passages = citationValidation.validated.map(({ record }) => ({
    chunkId: record.chunkId,
    pdfName: record.pdfName,
    pageNumber: record.pageNumber,
    text: record.text,
  }));

  const prompt = `You verify whether a claim is supported by provided passages.
Do NOT use outside knowledge.

Claim:
${claim.text}

Passages:
${passages
  .map(
    (p) =>
      `[${p.chunkId}] ${p.pdfName}, page ${p.pageNumber}\n${p.text}`
  )
  .join('\n\n---\n\n')}

Return JSON:
{
  "status": "SUPPORTED" | "CONTRADICTED" | "INSUFFICIENT_EVIDENCE",
  "reasoning": "short explanation",
  "supportingExcerpts": [{"chunkId":"", "excerpt":""}],
  "conflictingExcerpts": [{"chunkId":"", "excerpt":""}]
}`;

  let modelResult = null;
  let modelMalformed = false;
  let timedOut = false;

  try {
    modelResult = await withTimeout(
      geminiJsonRequest({ prompt }),
      Number(process.env.RESEARCH_VERIFY_TIMEOUT_MS || 45000)
    );
  } catch (error) {
    if (error.message === 'Verification timed out') timedOut = true;
    else modelMalformed = true;
  }

  const supportingItems = Array.isArray(modelResult?.supportingExcerpts) ? modelResult.supportingExcerpts : [];
  const supportingExcerpts = [];
  for (const item of supportingItems) {
    if (!item || typeof item !== 'object') continue;
    const record = evidenceMap.get(item.chunkId);
    const validRecord = Boolean(record);
    const excerptValidation = validRecord ? validateExcerpt(item.excerpt, record) : { valid: false };
    supportingExcerpts.push({
      chunkId: item.chunkId,
      pdfName: record?.pdfName,
      pageNumber: record?.pageNumber,
      excerpt: item.excerpt || '',
      valid: validRecord && excerptValidation.valid,
    });
  }

  const conflictingItems = Array.isArray(modelResult?.conflictingExcerpts) ? modelResult.conflictingExcerpts : [];
  const conflictingExcerpts = [];
  for (const item of conflictingItems) {
    if (!item || typeof item !== 'object') continue;
    const record = evidenceMap.get(item.chunkId);
    const validRecord = Boolean(record);
    const excerptValidation = validRecord ? validateExcerpt(item.excerpt, record) : { valid: false };
    conflictingExcerpts.push({
      chunkId: item.chunkId,
      pdfName: record?.pdfName,
      pageNumber: record?.pageNumber,
      excerpt: item.excerpt || '',
      valid: validRecord && excerptValidation.valid,
    });
  }

  const primaryConflict = conflictingExcerpts.find((e) => e.valid);
  const resolved = resolveVerificationStatus({
    modelStatus: modelResult?.status,
    citationValidation,
    excerptValidation: primaryConflict ? { valid: true } : { valid: false },
    modelMalformed,
    timedOut,
  });

  return {
    id: claim.id,
    text: claim.text,
    citationIds: claim.citationIds,
    status: resolved.status,
    reasoning:
      modelMalformed || timedOut
        ? 'Verification unavailable for this claim.'
        : modelResult?.reasoning || '',
    supportingExcerpts,
    conflictingExcerpts,
    flags: resolved.flags,
  };
};

export const runVerificationForSession = async (sessionId, userId) => {
  const session = await ResearchSession.findOne({ _id: sessionId, userId });
  if (!session) throw new Error('Research session not found');
  if (session.status !== 'completed' && session.status !== 'verified') {
    throw new Error('Research report must be completed before verification.');
  }
  if (!session.report) {
    throw new Error('No research report available for verification.');
  }

  session.status = 'verifying';
  session.verification = {
    ...(session.verification?.toObject?.() || session.verification || {}),
    status: 'running',
    disclaimer: VERIFICATION_DISCLAIMER,
    error: undefined,
  };
  await session.save();

  try {
    const evidenceMap = buildEvidenceMapFromSession(session);
    const claims = extractClaimsFromReport(session.report);
    const verifiedClaims = [];

    for (const claim of claims) {
      const verified = await verifySingleClaim(claim, evidenceMap);
      verifiedClaims.push(verified);
    }

    const summary = computeVerificationSummary(verifiedClaims);
    session.verification = {
      status: 'completed',
      disclaimer: VERIFICATION_DISCLAIMER,
      summary,
      claims: verifiedClaims,
    };
    session.status = 'verified';
    await session.save();
    return session;
  } catch (error) {
    session.verification = {
      ...(session.verification?.toObject?.() || session.verification || {}),
      status: 'failed',
      disclaimer: VERIFICATION_DISCLAIMER,
      error: error.message,
    };
    session.status = 'completed';
    await session.save();
    throw error;
  }
};

export { VERIFICATION_STATUS, VERIFICATION_DISCLAIMER };
