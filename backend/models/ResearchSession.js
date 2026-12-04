import mongoose from 'mongoose';

const progressStepSchema = new mongoose.Schema(
  {
    key: String,
    label: String,
    status: { type: String, enum: ['pending', 'active', 'done', 'error'], default: 'pending' },
    message: String,
    updatedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const researchSessionSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    question: { type: String, required: true },
    pdfIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Pdf' }],
    status: {
      type: String,
      enum: ['queued', 'running', 'completed', 'failed', 'verifying', 'verified'],
      default: 'queued',
    },
    progressSteps: [progressStepSchema],
    error: String,
    subQuestions: [String],
    evidence: [
      {
        chunkId: String,
        pdfId: String,
        pdfName: String,
        pageNumber: Number,
        chunkNumber: Number,
        text: String,
        sectionHeading: String,
      },
    ],
    report: {
      executiveSummary: String,
      keyFindings: [{ text: String, citationIds: [String] }],
      similarities: [{ text: String, citationIds: [String] }],
      differences: [{ text: String, citationIds: [String] }],
      methodologies: [{ text: String, citationIds: [String] }],
      limitations: [{ text: String, citationIds: [String] }],
      conclusions: [{ text: String, citationIds: [String] }],
      missingInformation: [String],
      disagreements: [{ text: String, citationIds: [String] }],
      claims: [
        {
          id: String,
          text: String,
          citationIds: [String],
        },
      ],
    },
    verification: {
      status: { type: String, enum: ['idle', 'running', 'completed', 'failed'], default: 'idle' },
      disclaimer: String,
      summary: {
        totalClaimsChecked: Number,
        supported: Number,
        contradicted: Number,
        insufficientEvidence: Number,
        unverified: Number,
        invalidCitationFlags: Number,
      },
      claims: [
        {
          id: String,
          text: String,
          citationIds: [String],
          status: String,
          reasoning: String,
          supportingExcerpts: [
            {
              chunkId: String,
              pdfName: String,
              pageNumber: Number,
              excerpt: String,
              valid: Boolean,
            },
          ],
          conflictingExcerpts: [
            {
              chunkId: String,
              pdfName: String,
              pageNumber: Number,
              excerpt: String,
              valid: Boolean,
            },
          ],
          flags: mongoose.Schema.Types.Mixed,
        },
      ],
      error: String,
    },
  },
  { timestamps: true }
);

export default mongoose.model('ResearchSession', researchSessionSchema);
