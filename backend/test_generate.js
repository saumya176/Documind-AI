import axios from 'axios';
import dotenv from 'dotenv';
dotenv.config();

const test = async () => {
  const model = 'gemini-embedding-2';
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:embedContent?key=${process.env.GEMINI_API_KEY}`;
  try {
    const res = await axios.post(url, {
      content: { parts: [{ text: 'hello' }] }
    });
    console.log('Success:', res.data.embedding?.values?.length);
  } catch (err) {
    console.error('Error:', err.response?.status, err.response?.data);
  }
};
test();
