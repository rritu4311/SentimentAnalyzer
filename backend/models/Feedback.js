import mongoose from 'mongoose';

const feedbackSchema = new mongoose.Schema({
  text: {
    type: String,
    required: true,
    trim: true
  },
  sentiment: {
    type: String,
    enum: ['positive', 'negative', 'neutral'],
    required: true
  },
  confidence: {
    type: Number,
    required: true
  },
  emotion: {
    type: String,
    enum: ['happy', 'angry', 'satisfied', 'frustrated', 'excited', 'disappointed', 'neutral'],
    default: 'neutral'
  },
  summary: {
    type: String
  },
  keywords: [{
    type: String
  }],
  category: {
    type: String
  },
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  }
});

// Index for faster queries
feedbackSchema.index({ userId: 1, createdAt: -1 });
feedbackSchema.index({ sentiment: 1 });
feedbackSchema.index({ createdAt: -1 });

export default mongoose.model('Feedback', feedbackSchema);
