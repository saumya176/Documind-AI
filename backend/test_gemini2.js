import axios from 'axios';
import dotenv from 'dotenv';
dotenv.config();

const test = async () => {
  const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${process.env.GEMINI_API_KEY}`;
  try {
    const res = await axios.get(url);
    const models = res.data.models.map(m => m.name).filter(n => n.includes('text-embedding'));
    console.log('Text Embedding models:', models);
  } catch (err) {
    console.error('Error:', err.response?.status, err.response?.data);
  }
};
test();
