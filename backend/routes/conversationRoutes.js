import express from 'express';
import {
  getConversations,
  createConversation,
  deleteConversation,
  renameConversation,
  getMessages,
  sendMessage,
} from '../controllers/conversationController.js';
import { protect } from '../middleware/authMiddleware.js';

const router = express.Router();

router.route('/')
  .get(protect, getConversations)
  .post(protect, createConversation);

router.route('/:id')
  .delete(protect, deleteConversation)
  .patch(protect, renameConversation);

router.route('/:id/messages')
  .get(protect, getMessages)
  .post(protect, sendMessage);

export default router;
