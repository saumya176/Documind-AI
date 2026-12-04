import mongoose from 'mongoose';

const pdfSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    filename: { type: String, required: true },
    originalName: { type: String, required: true },
    path: { type: String, required: true },
    size: { type: Number, required: true },
    pageCount: { type: Number, default: 0 },
    slideCount: { type: Number, default: 0 },
    sheetCount: { type: Number, default: 0 },
    rowCount: { type: Number, default: 0 },
    chunkCount: { type: Number, default: 0 },
    fileType: { type: String, default: 'pdf' },
    contentHash: { type: String, index: true },
    status: { type: String, enum: ['processing', 'completed', 'failed'], default: 'completed' },
    errorMessage: { type: String },
    processingStats: {
      extractionMs: { type: Number, default: 0 },
      chunkingMs: { type: Number, default: 0 },
      embeddingMs: { type: Number, default: 0 },
      indexingMs: { type: Number, default: 0 },
      totalMs: { type: Number, default: 0 },
    },
    uploadedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Compound index for fast deduplication check by user and content hash
pdfSchema.index({ userId: 1, contentHash: 1 });

export default mongoose.model('Pdf', pdfSchema);
