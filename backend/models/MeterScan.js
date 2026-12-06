const mongoose = require('mongoose');

const meterScanSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  image: { type: String, required: true },
  ocrValue: { type: Number },
  ocrRawText: { type: String },
  confidence: { type: Number, min: 0, max: 100 },
  isManuallyVerified: { type: Boolean, default: false },
  manualValue: { type: Number },
  processingTime: { type: Number },
  frameCount: { type: Number, default: 1 },
  bestFrameIndex: { type: Number, default: 0 },
}, {
  timestamps: true,
});

meterScanSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('MeterScan', meterScanSchema);
