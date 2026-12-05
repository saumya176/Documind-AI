import Pdf from '../models/Pdf.js';
import Conversation from '../models/Conversation.js';
import User from '../models/User.js';

export const getDashboard = async (req, res) => {
  try {
    const [totalPdfs, totalChats, totalUsers, recentPdfs, recentChats] = await Promise.all([
      Pdf.countDocuments({ userId: req.user._id }),
      Conversation.countDocuments({ userId: req.user._id }),
      User.countDocuments(),
      Pdf.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(5),
      Conversation.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(5),
    ]);

    res.json({
      totalPdfs,
      totalChats,
      totalUsers,
      recentPdfs,
      recentChats,
    });
  } catch (error) {
    res.status(500).json({
      message: 'Dashboard failed',
      ...(process.env.NODE_ENV === 'production' ? {} : { error: error.message }),
    });
  }
};
