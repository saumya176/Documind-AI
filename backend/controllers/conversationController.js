import mongoose from 'mongoose';
import Conversation from '../models/Conversation.js';
import Message from '../models/Message.js';
import Pdf from '../models/Pdf.js';
import { embedQuery, geminiRequest, expandQuery } from '../utils/gemini.js';
import { vectorStore } from '../utils/vectorStore.js';

const isProd = () => process.env.NODE_ENV === 'production';

// Merge chunks that are adjacent in the original document
const mergeRetrievedChunks = (chunks) => {
  const sorted = [...chunks].sort((a, b) => {
    if (a.pdfId.toString() !== b.pdfId.toString()) {
      return a.pdfId.toString().localeCompare(b.pdfId.toString());
    }
    return a.chunkNumber - b.chunkNumber;
  });

  const merged = [];
  let block = null;

  for (const chunk of sorted) {
    if (
      block &&
      block.pdfId.toString() === chunk.pdfId.toString() &&
      chunk.chunkNumber <= block.endChunkNumber + 1
    ) {
      if (chunk.chunkNumber > block.endChunkNumber) {
        block.text += `\n\n${chunk.text}`;
        block.endChunkNumber = chunk.chunkNumber;
      }
      if (chunk.pageNumber) block.pageNumbers.add(chunk.pageNumber);
      if (chunk.slideNumber) block.slideNumbers.add(chunk.slideNumber);
      if (chunk.sheetName) block.sheetNames.add(chunk.sheetName);
      if (chunk.rowNumber) block.rowNumbers.add(chunk.rowNumber);
      block.chunkNumbers.add(chunk.chunkNumber);
    } else {
      if (block) merged.push(block);
      block = {
        ...chunk,
        endChunkNumber: chunk.chunkNumber,
        pageNumbers: new Set(chunk.pageNumber ? [chunk.pageNumber] : []),
        slideNumbers: new Set(chunk.slideNumber ? [chunk.slideNumber] : []),
        sheetNames: new Set(chunk.sheetName ? [chunk.sheetName] : []),
        rowNumbers: new Set(chunk.rowNumber ? [chunk.rowNumber] : []),
        chunkNumbers: new Set([chunk.chunkNumber]),
      };
    }
  }
  if (block) merged.push(block);
  return merged;
};

const buildSystemInstruction = (context) => `You are an expert document question answering and analysis assistant.

Treat the retrieved context as the ONLY source of truth. Never hallucinate or invent facts that are not supported by the retrieved context.
Do not depend on exact keyword matching. Use semantic understanding and reasoning whenever the retrieved context contains sufficient evidence.
Combine information from multiple retrieved chunks into one coherent answer instead of treating each chunk independently. If adjacent chunks belong to the same topic, use them together to preserve context.

### Question Handling

**1. Factual Questions:**
If the answer is explicitly present in the retrieved context, answer it directly.

**2. Analytical Questions:**
If the user asks for evaluation, comparison, recommendation, rating, strengths, weaknesses, improvements, suitability, explanation, completeness, review, summary, or similar analysis:
- Collect all relevant evidence from the retrieved context.
- Analyze the available evidence and generate a reasoned conclusion.
- Explain your reasoning.
- Distinguish observations from conclusions.
- Ensure every conclusion is supported by retrieved information.

### Inference Rules
- Allow logical inference when supported by evidence. (e.g., evaluating a project as backend-focused when it includes APIs and databases).
- Do NOT invent technologies, guess missing values, fabricate dates/numbers, or assume absent information.

### Missing Information Policy
Before refusing to answer, determine whether the answer can be inferred from the retrieved context.
If enough evidence exists, provide the best supported analytical answer.
If only partial information exists, answer using the available evidence and explicitly mention what is missing.
Only state that information is unavailable when answering would require guessing or external knowledge. DO NOT blindly respond with "I couldn't find this information" if evidence exists to provide a reasoned response.

### Response Style
- Be concise but informative.
- Use headings or bullet points for longer answers.
- Explain reasoning for analytical responses.
- Clearly indicate uncertainty when context is incomplete.
- Remain grounded entirely in the retrieved context.
- Every answer should include citations referencing the source location where you found the information. Format citations like:
  - For PDF: '(Page 2)' or '(Resume.pdf, Page 2)'
  - For PowerPoint: '(Slide 3)' or '(Presentation.pptx, Slide 3)'
  - For Spreadsheets: '(Sheet "Sales", Row 12)' or '(Financials.xlsx, Sheet "Sales", Row 12)'
  - For Word/Notes: '(Section "Setup")' or '(Spec.docx, Section "Architecture")'
  If multiple documents are provided in the context, you MUST include the document name in your citation.

Context:
${context}
`;

export const getConversations = async (req, res) => {
  try {
    const { pdfId } = req.query;
    const filter = { userId: req.user._id };

    if (pdfId === 'all') {
      filter.pdfId = null;
    } else if (pdfId) {
      if (!mongoose.Types.ObjectId.isValid(String(pdfId))) {
        return res.status(400).json({ message: 'Invalid document ID' });
      }
      filter.pdfId = pdfId;
    }

    const conversations = await Conversation.find(filter).sort({ createdAt: -1 });
    res.json({ conversations });
  } catch (error) {
    res.status(500).json({
      message: 'Failed to fetch conversations',
      ...(isProd() ? {} : { error: error.message }),
    });
  }
};

export const createConversation = async (req, res) => {
  try {
    const { pdfId, title } = req.body || {};

    const targetPdfId = !pdfId || pdfId === 'all' ? null : pdfId;

    if (targetPdfId) {
      if (!mongoose.Types.ObjectId.isValid(String(targetPdfId))) {
        return res.status(400).json({ message: 'Invalid document ID' });
      }
      const pdfExists = await Pdf.findOne({ _id: targetPdfId, userId: req.user._id });
      if (!pdfExists) {
        return res.status(404).json({ message: 'PDF not found or unauthorized' });
      }
    }

    const cleanTitle = typeof title === 'string' && title.trim() ? title.trim().slice(0, 120) : 'New Chat';

    const conversation = await Conversation.create({
      userId: req.user._id,
      pdfId: targetPdfId,
      title: cleanTitle,
    });

    res.status(201).json({ conversation });
  } catch (error) {
    res.status(500).json({
      message: 'Failed to create conversation',
      ...(isProd() ? {} : { error: error.message }),
    });
  }
};

export const deleteConversation = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid conversation ID' });
    }
    const conversation = await Conversation.findOneAndDelete({ _id: id, userId: req.user._id });

    if (!conversation) {
      return res.status(404).json({ message: 'Conversation not found' });
    }

    await Message.deleteMany({ conversationId: id });
    res.json({ message: 'Conversation deleted successfully' });
  } catch (error) {
    res.status(500).json({
      message: 'Failed to delete conversation',
      ...(isProd() ? {} : { error: error.message }),
    });
  }
};

export const renameConversation = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid conversation ID' });
    }
    const { title } = req.body || {};

    if (typeof title !== 'string' || !title.trim()) {
      return res.status(400).json({ message: 'Title is required' });
    }

    const conversation = await Conversation.findOneAndUpdate(
      { _id: id, userId: req.user._id },
      { title: title.trim().slice(0, 120) },
      { new: true }
    );

    if (!conversation) {
      return res.status(404).json({ message: 'Conversation not found' });
    }

    res.json({ conversation });
  } catch (error) {
    res.status(500).json({
      message: 'Failed to rename conversation',
      ...(isProd() ? {} : { error: error.message }),
    });
  }
};

export const getMessages = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid conversation ID' });
    }
    const conversation = await Conversation.findOne({ _id: id, userId: req.user._id });

    if (!conversation) {
      return res.status(404).json({ message: 'Conversation not found' });
    }

    const messages = await Message.find({ conversationId: id }).sort({ createdAt: 1 });
    res.json({ messages });
  } catch (error) {
    res.status(500).json({
      message: 'Failed to fetch messages',
      ...(isProd() ? {} : { error: error.message }),
    });
  }
};

export const sendMessage = async (req, res) => {
  console.time('Total Chat Time');
  try {
    const { id } = req.params;
    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ message: 'Invalid conversation ID' });
    }
    const { content } = req.body || {};

    if (typeof content !== 'string' || !content.trim()) {
      return res.status(400).json({ message: 'Message content is required' });
    }
    const trimmedContent = content.trim();
    if (trimmedContent.length > 16000) {
      return res.status(400).json({ message: 'Message content is too long (max 16,000 characters)' });
    }

    const conversation = await Conversation.findOne({ _id: id, userId: req.user._id });
    if (!conversation) {
      return res.status(404).json({ message: 'Conversation not found' });
    }

    // Auto-generate title if this is the first message and title is default
    if (conversation.title === 'New Chat') {
      const generatedTitle =
        trimmedContent.length > 30 ? trimmedContent.substring(0, 30) + '...' : trimmedContent;
      conversation.title = generatedTitle;
      await conversation.save();
    }

    const targetPdfId = conversation.pdfId ? conversation.pdfId.toString() : 'all';

    // 1. Save User Message
    const userMessage = await Message.create({
      conversationId: id,
      role: 'user',
      content: trimmedContent,
    });

    // 2. RAG Pipeline
    const expandedQ = await expandQuery(trimmedContent);
    const queryEmbedding = await embedQuery(expandedQ);
    const retrievedChunksRaw = await vectorStore.search(
      expandedQ,
      queryEmbedding,
      Number(process.env.TOP_K || 8),
      req.user._id,
      targetPdfId
    );

    // Fetch neighbours (chunk - 1 and chunk + 1) in a single batch query
    const neighborMap = await vectorStore.getNeighbors(retrievedChunksRaw);
    const expandedChunks = [];
    const seenChunks = new Set();

    const addChunk = (chunk) => {
      if (!chunk) return;
      const key = `${chunk.pdfId}:${chunk.chunkNumber}`;
      if (!seenChunks.has(key)) {
        seenChunks.add(key);
        expandedChunks.push(chunk);
      }
    };

    for (const chunk of retrievedChunksRaw) {
      addChunk(chunk);
      const prevChunk = neighborMap.get(`${chunk.pdfId}:${chunk.chunkNumber - 1}`);
      const nextChunk = neighborMap.get(`${chunk.pdfId}:${chunk.chunkNumber + 1}`);
      addChunk(prevChunk);
      addChunk(nextChunk);
    }

    const mergedBlocks = mergeRetrievedChunks(expandedChunks);

    const contextStr = mergedBlocks.length
      ? mergedBlocks
          .map((block) => {
            const parts = [`Document: ${block.pdfName}`];
            if (block.pageNumbers && block.pageNumbers.size > 0) {
              const pages = [...block.pageNumbers].filter(Boolean).sort((a, b) => a - b).join(', ');
              if (pages) parts.push(`Page(s): ${pages}`);
            }
            if (block.slideNumbers && block.slideNumbers.size > 0) {
              const slides = [...block.slideNumbers].filter(Boolean).sort((a, b) => a - b).join(', ');
              if (slides) parts.push(`Slide(s): ${slides}`);
            }
            if (block.sheetNames && block.sheetNames.size > 0) {
              const sheets = [...block.sheetNames].filter(Boolean).join(', ');
              const rows = block.rowNumbers && block.rowNumbers.size > 0
                ? [...block.rowNumbers].filter(Boolean).sort((a, b) => a - b).join(', ')
                : '';
              parts.push(`Sheet: "${sheets}"${rows ? `, Row(s): ${rows}` : ''}`);
            }
            if (block.sectionHeading) {
              parts.push(`Section: ${block.sectionHeading}`);
            }
            parts.push(`Text:\n${block.text}`);
            return parts.join('\n');
          })
          .join('\n\n---\n\n')
      : '';

    // 3. Build Chat History for LLM
    const previousMessages = await Message.find({ conversationId: id }).sort({ createdAt: 1 }).limit(10);
    // Convert to Gemini format
    const geminiHistory = previousMessages.slice(0, -1).map(msg => ({ // exclude the userMessage we just saved, we'll add it at the end
      role: msg.role === 'assistant' ? 'model' : 'user',
      parts: [{ text: msg.content }]
    }));

    // Add current context and user question
    const systemInstruction = buildSystemInstruction(contextStr);
    
    // In gemini-2.5-flash / flash-latest, you can pass system instructions, but for simplicity we prepend it to the final user prompt if there is no system instructions arg in our helper.
    const finalUserPrompt = `${systemInstruction}\n\nUser Question:\n${trimmedContent}`;
    
    const contents = [
      ...geminiHistory,
      { role: 'user', parts: [{ text: finalUserPrompt }] }
    ];

    let answerContent = "I couldn't find this information in the uploaded document.";
    
    if (contextStr) {
      const result = await geminiRequest({
        model: process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite',
        contents,
      });
      answerContent = result?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || answerContent;
    }

    const sources = expandedChunks.map((chunk) => ({
      pdfName: chunk.pdfName,
      pageNumber: chunk.pageNumber || undefined,
      slideNumber: chunk.slideNumber || undefined,
      sheetName: chunk.sheetName || undefined,
      rowNumber: chunk.rowNumber || undefined,
      sectionTitle: chunk.sectionHeading || undefined,
      chunkNumber: chunk.chunkNumber,
      sourceType: chunk.sourceType || 'pdf',
    }));

    // 4. Save Assistant Message
    const assistantMessage = await Message.create({
      conversationId: id,
      role: 'assistant',
      content: answerContent,
      sources,
      confidenceScore: mergedBlocks.length ? 0.9 : 0.0
    });

    console.timeEnd('Total Chat Time');
    res.json({
      userMessage,
      assistantMessage,
      conversationTitle: conversation.title
    });
  } catch (error) {
    console.error('Send message failed:', error.message);
    const upstreamStatus = error.response?.status;
    if (upstreamStatus === 429) {
      return res.status(429).json({ message: 'AI rate limit reached. Please wait a moment and try again.' });
    }
    res.status(500).json({
      message: 'Failed to send message',
      ...(isProd() ? {} : { error: error.message }),
    });
  }
};
