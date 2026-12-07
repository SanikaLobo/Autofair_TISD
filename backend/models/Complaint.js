const mongoose = require('mongoose');
const { rankOf } = require('../utils/priority');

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
  // English copy of a Hindi/Marathi description, translated on the passenger's phone
  descriptionEn: { type: String, maxlength: 2000, trim: true },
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
    // Stored without spaces ("MH02AB1234") so a plate's complaints can be looked up
    set: (v) => (v ? String(v).toUpperCase().replace(/[^A-Z0-9]/g, '') : v),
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
  priorityRank: { type: Number, default: 1 }, // numeric copy of priority, for sorting (utils/priority.js)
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

complaintSchema.pre('save', function (next) {
  this.priorityRank = rankOf(this.priority);
  next();
});

complaintSchema.index({ userId: 1, createdAt: -1 });
complaintSchema.index({ status: 1, priorityRank: -1 });
complaintSchema.index({ type: 1 });
complaintSchema.index({ autoPlate: 1 });
complaintSchema.index({ 'location.lat': 1, 'location.lng': 1 });
complaintSchema.index({ createdAt: -1 });

module.exports = mongoose.model('Complaint', complaintSchema);
