const mongoose = require('mongoose');

const complaintSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  type: {
    type: String,
    enum: ['fare', 'misconduct', 'sos'],
    required: true,
  },
  categories: [{
    type: String,
    enum: [
      'overcharging',
      'rude_behavior',
      'verbal_abuse',
      'harassment',
      'refusal_to_go',
      'unsafe_driving',
      'route_manipulation',
      'physical_threat',
      'bad_attitude',
      'other',
    ],
  }],
  description: {
    type: String,
    maxlength: [1000, 'Description cannot exceed 1000 characters'],
    trim: true,
  },
  images: [{ type: String }],
  meterImage: { type: String },
  ocrValue: { type: Number },
  ocrConfidence: { type: Number },
  isManuallyVerified: { type: Boolean, default: false },
  expectedFare: { type: Number },
  actualFare: { type: Number },
  difference: { type: Number },
  differencePercent: { type: Number },
  waitingMinutes: { type: Number },
  verdict: {
    type: String,
    enum: ['fair', 'slightly_high', 'suspicious', 'likely_overcharged', null],
    default: null,
  },
  location: {
    lat: { type: Number },
    lng: { type: Number },
    address: { type: String },
  },
  route: {
    pickup: { type: String },
    dropoff: { type: String },
    distance: { type: Number },
    duration: { type: Number },
  },
  autoPlate: {
    type: String,
    trim: true,
    uppercase: true,
  },
  status: {
    type: String,
    enum: ['pending', 'in_progress', 'resolved', 'cleared'],
    default: 'pending',
  },
  priority: {
    type: String,
    enum: ['low', 'normal', 'high', 'critical'],
    default: 'normal',
  },
  assignedAdmin: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  adminNotes: { type: String, trim: true },
  resolvedAt: { type: Date },
  whatsappShared: { type: Boolean, default: false },
}, {
  timestamps: true,
});

complaintSchema.index({ userId: 1, createdAt: -1 });
complaintSchema.index({ status: 1, priority: -1 });
complaintSchema.index({ type: 1 });
complaintSchema.index({ 'location.lat': 1, 'location.lng': 1 });
complaintSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Complaint', complaintSchema);
