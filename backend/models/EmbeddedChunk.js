import mongoose from 'mongoose';

const embeddedChunkSchema = new mongoose.Schema(
  {
    pdfId: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
      index: true,
    },
    chunkId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    pdfName: {
      type: String,
      required: true,
    },
    chunkNumber: {
      type: Number,
      required: true,
    },
    sourceType: {
      type: String,
      default: 'pdf',
    },
    pageNumber: {
      type: Number,
      default: null,
    },
    slideNumber: {
      type: Number,
      default: null,
    },
    sheetName: {
      type: String,
      default: null,
    },
    rowNumber: {
      type: Number,
      default: null,
    },
    paragraphNumber: {
      type: Number,
      default: null,
    },
    sectionHeading: {
      type: String,
      default: null,
    },
    isHeadingChunk: {
      type: Boolean,
      default: false,
    },
    text: {
      type: String,
      required: true,
    },
    tokenCount: {
      type: Number,
      default: 0,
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

// Compound indexes for rapid lookups and neighbor retrieval
embeddedChunkSchema.index({ userId: 1, pdfId: 1 });
embeddedChunkSchema.index({ pdfId: 1, chunkNumber: 1 });
embeddedChunkSchema.index({ userId: 1, chunkNumber: 1 });

/**
 * Helper to ensure the Atlas Vector Search index is defined on the collection.
 */
export const ensureAtlasVectorIndex = async (indexName = process.env.ATLAS_VECTOR_INDEX || 'vector_index') => {
  const collection = mongoose.connection.collection('embeddedchunks');
  if (!collection || typeof collection.listSearchIndexes !== 'function') {
    return { created: false, message: 'Search indexes not supported by current driver or environment.' };
  }

  try {
    const existing = await collection.listSearchIndexes().toArray();
    const found = existing.find((idx) => idx.name === indexName);
    if (found) {
      return { created: false, status: found.status || 'EXISTS', message: `Index "${indexName}" already exists.` };
    }

    await collection.createSearchIndex({
      name: indexName,
      type: 'vectorSearch',
      definition: {
        fields: [
          {
            type: 'vector',
            path: 'embedding',
            numDimensions: 3072,
            similarity: 'cosine',
          },
          {
            type: 'filter',
            path: 'userId',
          },
          {
            type: 'filter',
            path: 'pdfId',
          },
        ],
      },
    });

    return { created: true, status: 'BUILDING', message: `Index "${indexName}" created successfully.` };
  } catch (error) {
    return { created: false, error: error.message };
  }
};

const EmbeddedChunk = mongoose.models.EmbeddedChunk || mongoose.model('EmbeddedChunk', embeddedChunkSchema);

export default EmbeddedChunk;
