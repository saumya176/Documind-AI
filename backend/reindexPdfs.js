import mongoose from 'mongoose';
import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';
import Pdf from './models/Pdf.js';
import { vectorStore } from './utils/vectorStore.js';
import { extractTextFromPdf, chunkPages, buildEmbeddingChunks } from './services/pdfService.js';
import { fileURLToPath } from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/pdf-chatbot";

const reindex = async () => {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to DB');

    const pdfs = await Pdf.find({});
    console.log(`Found ${pdfs.length} PDFs in database.`);

    for (const pdf of pdfs) {
      console.log(`Processing: ${pdf.originalName} (${pdf._id})`);
      
      const filePath = path.join(__dirname, pdf.path);
      if (!fs.existsSync(filePath)) {
        console.log(`File not found on disk: ${filePath}, skipping...`);
        continue;
      }

      const { pages } = await extractTextFromPdf(filePath);
      if (!pages || pages.length === 0) {
        console.log(`No text extracted for ${pdf.originalName}`);
        continue;
      }

      // Remove existing entries for this PDF
      await vectorStore.removeByPdfId(pdf._id);

      const chunks = chunkPages(pages, pdf.originalName);
      console.log(`Split into ${chunks.length} semantic chunks.`);

      const vectors = await buildEmbeddingChunks(chunks, pdf._id, pdf.userId, pdf.originalName);
      await vectorStore.addMany(vectors);
      
      console.log(`Successfully indexed ${vectors.length} chunks for ${pdf.originalName}\n`);
    }

    console.log('Reindexing complete!');
    process.exit(0);
  } catch (error) {
    console.error('Reindexing failed:', error);
    process.exit(1);
  }
};

reindex();
