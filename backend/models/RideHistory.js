const mongoose = require('mongoose');

const rideHistorySchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  estimateId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'FareEstimate',
    default: null,
  },
  scanId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'MeterScan',
    default: null,
  },
  complaintId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Complaint',
    default: null,
  },
  sosId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'SosAlert',
    default: null,
  },
  verdict: {
    type: String,
    enum: ['fair', 'slightly_high', 'suspicious', 'likely_overcharged', null],
    default: null,
  },
  route: {
    pickup: String,
    dropoff: String,
  },
  totalFare: Number,
  meterReading: Number,
}, {
  timestamps: true,
});

rideHistorySchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('RideHistory', rideHistorySchema);
