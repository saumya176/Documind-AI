import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Conversation from './models/Conversation.js';
import Message from './models/Message.js';

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/pdf-chatbot";

// Temporary legacy schema definition to read from the 'chats' collection
const chatSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  question: String,
  answer: String,
  pdfId: { type: mongoose.Schema.Types.ObjectId, ref: 'Pdf' },
  sources: Array,
  confidenceScore: Number,
  createdAt: Date
});
const LegacyChat = mongoose.model('Chat', chatSchema, 'chats');

const migrate = async () => {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to DB');

    // Group chats by userId and pdfId
    const oldChats = await LegacyChat.find({}).sort({ createdAt: 1 });
    console.log(`Found ${oldChats.length} legacy chats.`);

    if (oldChats.length === 0) {
      console.log('No legacy chats to migrate.');
      process.exit(0);
    }

    const grouped = {};
    for (const chat of oldChats) {
      const uId = chat.userId?.toString();
      const pId = chat.pdfId ? chat.pdfId.toString() : 'all';
      if (!uId) continue;
      
      const key = `${uId}_${pId}`;
      if (!grouped[key]) {
        grouped[key] = {
          userId: chat.userId,
          pdfId: chat.pdfId || null,
          chats: []
        };
      }
      grouped[key].chats.push(chat);
    }

    console.log(`Grouped into ${Object.keys(grouped).length} legacy conversations.`);

    for (const key in grouped) {
      const group = grouped[key];
      
      // Create a single "Legacy Chat" conversation for this group
      const conversation = await Conversation.create({
        userId: group.userId,
        pdfId: group.pdfId,
        title: 'Legacy Chat',
        createdAt: group.chats[0]?.createdAt || Date.now()
      });

      console.log(`Created conversation ${conversation._id} for PDF ${group.pdfId || 'all'}`);

      // Insert all question/answer pairs as messages
      for (const chat of group.chats) {
        // User question message
        await Message.create({
          conversationId: conversation._id,
          role: 'user',
          content: chat.question,
          createdAt: chat.createdAt
        });

        // Assistant answer message
        await Message.create({
          conversationId: conversation._id,
          role: 'assistant',
          content: chat.answer,
          sources: chat.sources || [],
          confidenceScore: chat.confidenceScore || 0,
          // Give answer a slightly later timestamp to maintain order
          createdAt: new Date(new Date(chat.createdAt).getTime() + 1000) 
        });
      }
    }

    console.log('Migration complete!');
    process.exit(0);
  } catch (error) {
    console.error('Migration failed:', error);
    process.exit(1);
  }
};

migrate();
