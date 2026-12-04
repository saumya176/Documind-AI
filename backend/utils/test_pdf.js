import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { PDFParse } from 'pdf-parse';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const samplePath = path.join(__dirname, '..', 'sample.pdf');

const run = async () => {
  const dataBuffer = fs.readFileSync(samplePath);
  const parser = new PDFParse({ data: dataBuffer, verbosity: 0 });
  const data = await parser.getText();
  console.log('Keys:', Object.keys(data));
  console.log('Total pages:', data.total);
  // Let's see first 500 chars to see if there are page markers
  console.log(data.text.substring(0, 500));
};

run();
