import express from 'express';
import axios from 'axios';
import Feedback from '../models/Feedback.js';
import { auth } from '../middleware/auth.js';
import { adminAuth } from '../middleware/auth.js';

const router = express.Router();

// Flask API configuration - Update with your actual Flask server URL
const FLASK_API_URL = process.env.FLASK_API_URL || 'http://127.0.0.1:5000';

// Analyze single feedback
router.post('/analyze', auth, async (req, res) => {
  try {
    const { text, analyzedText, sentiment, confidence } = req.body;

    if (!text || text.trim().length === 0) {
      return res.status(400).json({ message: 'Feedback text is required' });
    }

    // If sentiment and confidence are provided (from Hugging Face), use them
    // Otherwise, fall back to Flask API
    let finalSentiment, finalConfidence;
    
    if (sentiment && confidence !== undefined) {
      finalSentiment = sentiment;
      finalConfidence = confidence;
    } else {
      // Call Flask API for sentiment analysis (fallback)
      const textToAnalyze = analyzedText || text;
      const flaskResponse = await axios.post(`${FLASK_API_URL}/api/predict`, { text: textToAnalyze });
      const flaskData = flaskResponse.data;
      finalSentiment = flaskData.sentiment;
      finalConfidence = flaskData.confidence;
    }

    // Create feedback record
    const feedback = new Feedback({
      text,
      analyzedText: analyzedText || text,
      sentiment: finalSentiment,
      confidence: finalConfidence,
      userId: req.user.userId
    });

    await feedback.save();

    res.status(201).json(feedback);
  } catch (error) {
    console.error('Error analyzing feedback:', error.message);
    res.status(500).json({ 
      message: 'Error analyzing feedback',
      error: error.response?.data || error.message 
    });
  }
});

// Bulk analyze feedback
router.post('/analyze/bulk', auth, async (req, res) => {
  try {
    const { texts, results } = req.body;

    // If results are provided (from Hugging Face), use them
    // Otherwise, fall back to Flask API
    let finalResults;
    
    if (results && Array.isArray(results)) {
      finalResults = results;
    } else if (texts && Array.isArray(texts)) {
      // Call Flask API for bulk analysis (fallback)
      const flaskResponse = await axios.post(`${FLASK_API_URL}/api/batch_predict`, { texts });
      finalResults = flaskResponse.data.results;
    } else {
      return res.status(400).json({ message: 'Texts array or results array is required' });
    }

    if (finalResults.length === 0) {
      return res.status(400).json({ message: 'No results to process' });
    }

    // Create feedback records
    const feedbackPromises = finalResults.map(result => {
      return new Feedback({
        text: result.text,
        sentiment: result.sentiment,
        confidence: result.confidence,
        userId: req.user.userId
      }).save();
    });

    const savedFeedback = await Promise.all(feedbackPromises);

    res.status(201).json(savedFeedback);
  } catch (error) {
    console.error('Error analyzing bulk feedback:', error.message);
    res.status(500).json({ 
      message: 'Error analyzing bulk feedback',
      error: error.response?.data || error.message 
    });
  }
});

// Get all feedback for current user
router.get('/my-feedback', auth, async (req, res) => {
  try {
    const { page = 1, limit = 10, sentiment } = req.query;
    const query = { userId: req.user.userId };

    if (sentiment) {
      query.sentiment = sentiment;
    }

    const feedback = await Feedback.find(query)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    const total = await Feedback.countDocuments(query);

    res.json({
      feedback,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get all feedback (Admin only)
router.get('/all', adminAuth, async (req, res) => {
  try {
    const { page = 1, limit = 20, sentiment, userId, startDate, endDate } = req.query;
    const query = {};

    if (sentiment) query.sentiment = sentiment;
    if (userId) query.userId = userId;
    if (startDate || endDate) {
      query.createdAt = {};
      if (startDate) query.createdAt.$gte = new Date(startDate);
      if (endDate) query.createdAt.$lte = new Date(endDate);
    }

    const feedback = await Feedback.find(query)
      .populate('userId', 'name email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    const total = await Feedback.countDocuments(query);

    res.json({
      feedback,
      pagination: {
        page: parseInt(page),
        limit: parseInt(limit),
        total,
        pages: Math.ceil(total / limit)
      }
    });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Get feedback by ID
router.get('/:id', auth, async (req, res) => {
  try {
    const feedback = await Feedback.findById(req.params.id).populate('userId', 'name email');
    
    if (!feedback) {
      return res.status(404).json({ message: 'Feedback not found' });
    }

    // Check if user is admin or owner
    if (req.user.role !== 'admin' && feedback.userId._id.toString() !== req.user.userId) {
      return res.status(403).json({ message: 'Access denied' });
    }

    res.json(feedback);
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

// Delete feedback (Admin only)
router.delete('/:id', adminAuth, async (req, res) => {
  try {
    const feedback = await Feedback.findByIdAndDelete(req.params.id);
    
    if (!feedback) {
      return res.status(404).json({ message: 'Feedback not found' });
    }

    res.json({ message: 'Feedback deleted successfully' });
  } catch (error) {
    res.status(500).json({ message: error.message });
  }
});

export default router;
