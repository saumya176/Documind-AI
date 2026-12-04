import axios from 'axios';
import dotenv from 'dotenv';
dotenv.config();

const API_KEY = process.env.GEMINI_API_KEY;

const models = [
  'gemini-1.5-flash',
  'gemini-1.5-flash-8b',
  'gemini-2.5-flash',
  'gemini-2.0-flash',
  'gemini-2.0-flash-exp',
  'gemini-1.5-pro'
];

async function test() {
  for (const model of models) {
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${API_KEY}`;
      const res = await axios.post(url, { contents: [{ role: 'user', parts: [{ text: 'Hi' }] }] });
      console.log(`[SUCCESS] ${model}`);
    } catch (err) {
      console.error(`[ERROR] ${model}:`, err.response?.status, err.response?.data?.error?.message || err.message);
    }
  }
}
test();
