const mongoose = require('mongoose');
const { rankOf } = require('../utils/priority');

const sosAlertSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  location: {
    lat: { type: Number, required: true },
    lng: { type: Number, required: true },
    address: { type: String },
    accuracy: { type: Number },
  },
  batteryPercent: {
    type: Number,
    min: 0,
    max: 100,
  },
  reason: {
    type: String,
    enum: ['unsafe', 'harassment', 'overcharging', 'rash_driving', 'other', null],
    default: null,
  },
  reasonText: { type: String, maxlength: 200 },
  status: {
    type: String,
    enum: ['active', 'acknowledged', 'resolved'],
    default: 'active',
  },
  priority: {
    type: String,
    enum: ['normal', 'high', 'critical'],
    default: 'normal',
  },
  assignedAdmin: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  resolvedAt: { type: Date },
  whatsappShared: { type: Boolean, default: false },
  clientId: { type: String }, // idempotency key from the app's offline queue
  priorityRank: { type: Number, default: 1 }, // numeric copy of priority, for sorting (utils/priority.js)
}, {
  timestamps: true,
});

sosAlertSchema.pre('save', function (next) {
  if (this.batteryPercent !== undefined && this.batteryPercent !== null) {
    if (this.batteryPercent < 15) this.priority = 'critical';
    else if (this.batteryPercent < 30) this.priority = 'high';
    else this.priority = 'normal';
  }
  this.priorityRank = rankOf(this.priority);
  next();
});

sosAlertSchema.index({ userId: 1, createdAt: -1 });
sosAlertSchema.index({ status: 1, priorityRank: -1 });
sosAlertSchema.index({ createdAt: -1 });
sosAlertSchema.index({ clientId: 1 }, { unique: true, sparse: true });

module.exports = mongoose.model('SosAlert', sosAlertSchema);
