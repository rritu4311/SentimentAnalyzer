import express from 'express';
import Feedback from '../models/Feedback.js';
import { adminAuth } from '../middleware/auth.js';

const router = express.Router();

// Get sentiment distribution (Admin only)
router.get('/sentiment-distribution', adminAuth, async (req, res) => {
  try {
    const { startDate, endDate } = req.query;
    const matchQuery = {};

    if (startDate || endDate) {
      matchQuery.createdAt = {};
      if (startDate) matchQuery.createdAt.$gte = new Date(startDate);
      if (endDate) matchQuery.createdAt.$lte = new Date(endDate);
    }

    const distribution = await Feedback.aggregate([
      { $match: matchQuery },
      {
        $group: {
          _id: '$sentiment',
          count: { $sum: 1 },
          avgConfidence: { $avg: '$confidence' }
        }
      },
      { $sort: { _id: 1 } }
    ]);

    res.json(distribution);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get sentiment trends over time (Admin only)
router.get('/sentiment-trends', adminAuth, async (req, res) => {
  try {
    const { days = 30 } = req.query;
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - parseInt(days));

    const trends = await Feedback.aggregate([
      {
        $match: {
          createdAt: { $gte: startDate }
        }
      },
      {
        $group: {
          _id: {
            date: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            sentiment: '$sentiment'
          },
          count: { $sum: 1 }
        }
      },
      {
        $sort: { '_id.date': 1 }
      }
    ]);

    res.json(trends);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get top keywords/topics (Admin only)
router.get('/keywords', adminAuth, async (req, res) => {
  try {
    const { limit = 20 } = req.query;

    const keywords = await Feedback.aggregate([
      { $unwind: '$keywords' },
      {
        $group: {
          _id: '$keywords',
          count: { $sum: 1 }
        }
      },
      { $sort: { count: -1 } },
      { $limit: parseInt(limit) }
    ]);

    res.json(keywords);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get user statistics (Admin only)
router.get('/user-stats', adminAuth, async (req, res) => {
  try {
    const stats = await Feedback.aggregate([
      {
        $group: {
          _id: '$userId',
          totalFeedback: { $sum: 1 },
          positiveCount: {
            $sum: { $cond: [{ $eq: ['$sentiment', 'positive'] }, 1, 0] }
          },
          negativeCount: {
            $sum: { $cond: [{ $eq: ['$sentiment', 'negative'] }, 1, 0] }
          },
          neutralCount: {
            $sum: { $cond: [{ $eq: ['$sentiment', 'neutral'] }, 1, 0] }
          }
        }
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'user'
        }
      },
      { $unwind: '$user' },
      {
        $project: {
          userName: '$user.name',
          userEmail: '$user.email',
          totalFeedback: 1,
          positiveCount: 1,
          negativeCount: 1,
          neutralCount: 1
        }
      },
      { $sort: { totalFeedback: -1 } }
    ]);

    res.json(stats);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get overall statistics (Admin only)
router.get('/overview', adminAuth, async (req, res) => {
  try {
    const totalFeedback = await Feedback.countDocuments();
    const positiveCount = await Feedback.countDocuments({ sentiment: 'positive' });
    const negativeCount = await Feedback.countDocuments({ sentiment: 'negative' });
    const neutralCount = await Feedback.countDocuments({ sentiment: 'neutral' });
    const avgConfidence = await Feedback.aggregate([
      { $group: { _id: null, avgConfidence: { $avg: '$confidence' } } }
    ]);

    const last7Days = new Date();
    last7Days.setDate(last7Days.getDate() - 7);
    const recentFeedback = await Feedback.countDocuments({
      createdAt: { $gte: last7Days }
    });

    res.json({
      totalFeedback,
      positiveCount,
      negativeCount,
      neutralCount,
      avgConfidence: avgConfidence[0]?.avgConfidence || 0,
      recentFeedback
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Export feedback data as CSV (Admin only)
router.get('/export', adminAuth, async (req, res) => {
  try {
    const { startDate, endDate, sentiment } = req.query;
    const query = {};

    if (sentiment) query.sentiment = sentiment;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const feedback = await Feedback.find(query)
      .populate('userId', 'name email')
      .sort({ createdAt: -1 });

    // Convert to CSV
    const headers = ['Date', 'User', 'Email', 'Text', 'Sentiment', 'Confidence', 'Emotion'];
    const rows = feedback.map(f => [
      f.createdAt.toISOString(),
      f.userId?.name || 'N/A',
      f.userId?.email || 'N/A',
      `"${f.text.replace(/"/g, '""')}"`,
      f.sentiment,
      f.confidence.toFixed(2),
      f.emotion || 'N/A'
    ]);

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename=feedback-export.csv');
    res.send(csv);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
