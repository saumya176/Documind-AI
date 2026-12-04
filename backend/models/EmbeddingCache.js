import mongoose from 'mongoose';

const embeddingCacheSchema = new mongoose.Schema(
  {
    contentHash: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    model: {
      type: String,
      required: true,
    },
    dimensions: {
      type: Number,
      required: true,
    },
    embedding: {
      type: [Number],
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// TTL index to automatically prune cache entries older than 90 days if desired
embeddingCacheSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });
const EmbeddingCache = mongoose.models.EmbeddingCache || mongoose.model('EmbeddingCache', embeddingCacheSchema);

export { EmbeddingCache };
export default EmbeddingCache;
