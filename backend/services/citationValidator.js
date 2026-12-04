export const VERIFICATION_STATUS = {
  SUPPORTED: 'SUPPORTED',
  CONTRADICTED: 'CONTRADICTED',
  INSUFFICIENT_EVIDENCE: 'INSUFFICIENT_EVIDENCE',
  UNVERIFIED: 'UNVERIFIED',
};

export const validateCitationId = (citationId, evidenceMap) => {
  if (!citationId || typeof citationId !== 'string') {
    return { valid: false, reason: 'missing_citation_id' };
  }
  const record = evidenceMap.get(citationId);
  if (!record) {
    return { valid: false, reason: 'unknown_citation_id' };
  }
  return { valid: true, record };
};

export const validateExcerpt = (excerpt, record) => {
  if (!excerpt || typeof excerpt !== 'string') {
    return { valid: false, reason: 'missing_excerpt' };
  }
  const normalizedExcerpt = excerpt.replace(/\s+/g, ' ').trim().toLowerCase();
  const normalizedText = (record.text || '').replace(/\s+/g, ' ').trim().toLowerCase();
  if (!normalizedExcerpt.length) {
    return { valid: false, reason: 'empty_excerpt' };
  }
  if (normalizedText.includes(normalizedExcerpt)) {
    return { valid: true };
  }
  const words = normalizedExcerpt.split(' ').filter(Boolean);
  if (words.length >= 4) {
    const partial = words.slice(0, Math.min(12, words.length)).join(' ');
    if (normalizedText.includes(partial)) {
      return { valid: true, partial: true };
    }
  }
  return { valid: false, reason: 'excerpt_not_in_source' };
};

export const validateClaimCitations = (claim, evidenceMap) => {
  const citationIds = Array.isArray(claim?.citationIds) ? claim.citationIds : [];
  const validated = [];
  const invalid = [];

  for (const citationId of citationIds) {
    const result = validateCitationId(citationId, evidenceMap);
    if (result.valid) validated.push({ citationId, record: result.record });
    else invalid.push({ citationId, reason: result.reason });
  }

  return { validated, invalid, hasValidCitation: validated.length > 0 };
};

export const computeVerificationSummary = (claims) => {
  const summary = {
    totalClaimsChecked: claims.length,
    supported: 0,
    contradicted: 0,
    insufficientEvidence: 0,
    unverified: 0,
    invalidCitationFlags: 0,
  };

  for (const claim of claims) {
    switch (claim.status) {
      case VERIFICATION_STATUS.SUPPORTED:
        summary.supported += 1;
        break;
      case VERIFICATION_STATUS.CONTRADICTED:
        summary.contradicted += 1;
        break;
      case VERIFICATION_STATUS.INSUFFICIENT_EVIDENCE:
        summary.insufficientEvidence += 1;
        break;
      default:
        summary.unverified += 1;
        break;
    }
    if (claim.flags?.invalidCitations?.length) {
      summary.invalidCitationFlags += 1;
    }
  }

  return summary;
};

export const resolveVerificationStatus = ({
  modelStatus,
  citationValidation,
  excerptValidation,
  modelMalformed,
  timedOut,
}) => {
  const safeCitationValidation = citationValidation || { hasValidCitation: false, invalid: [] };
  const safeExcerptValidation = excerptValidation || { valid: false };

  if (timedOut || modelMalformed) {
    return {
      status: VERIFICATION_STATUS.UNVERIFIED,
      flags: { unavailable: true },
    };
  }

  const invalidCitations = Array.isArray(safeCitationValidation.invalid)
    ? safeCitationValidation.invalid
    : [];

  if (!safeCitationValidation.hasValidCitation) {
    return {
      status: VERIFICATION_STATUS.INSUFFICIENT_EVIDENCE,
      flags: {
        invalidCitations,
        missingEvidence: true,
      },
    };
  }

  const normalized = String(modelStatus || '').toUpperCase();
  if (normalized === 'CONTRADICTED') {
    if (safeExcerptValidation?.valid) {
      return {
        status: VERIFICATION_STATUS.CONTRADICTED,
        flags: {},
      };
    }
    return {
      status: VERIFICATION_STATUS.INSUFFICIENT_EVIDENCE,
      flags: { contradictoryClaimWithoutValidExcerpt: true },
    };
  }

  if (normalized === 'SUPPORTED') {
    return {
      status: VERIFICATION_STATUS.SUPPORTED,
      flags: {},
    };
  }

  if (normalized === 'INSUFFICIENT_EVIDENCE' || normalized === 'INSUFFICIENT') {
    return {
      status: VERIFICATION_STATUS.INSUFFICIENT_EVIDENCE,
      flags: { missingEvidence: true },
    };
  }

  return {
    status: VERIFICATION_STATUS.UNVERIFIED,
    flags: { unavailable: true },
  };
};
