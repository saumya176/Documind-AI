import mongoose from 'mongoose';

const messageSchema = new mongoose.Schema(
  {
    conversationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Conversation', required: true },
    role: { type: String, enum: ['user', 'assistant'], required: true },
    content: { type: String, required: true },
    sources: [
      {
        pdfName: String,
        pageNumber: Number,
        chunkNumber: Number,
        sourceType: String,
        slideNumber: Number,
        sheetName: String,
        rowNumber: Number,
        sectionTitle: String,
      },
    ],
    confidenceScore: { type: Number, default: 0 },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

export default mongoose.model('Message', messageSchema);
