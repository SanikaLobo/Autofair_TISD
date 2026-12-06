const mongoose = require('mongoose');

const fareEstimateSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null,
  },
  pickup: {
    address: { type: String, required: true },
    lat: { type: Number },
    lng: { type: Number },
  },
  dropoff: {
    address: { type: String, required: true },
    lat: { type: Number },
    lng: { type: Number },
  },
  distance: { type: Number, required: true },
  duration: { type: Number },
  waitingMinutes: { type: Number, default: 0 },
  departureTime: { type: Date },
  isNightSurcharge: { type: Boolean, default: false },
  hasToll: { type: Boolean, default: false },
  tollAmount: { type: Number, default: 0 },
  breakdown: {
    baseFare: { type: Number },
    distanceCharge: { type: Number },
    waitingCharge: { type: Number },
    nightSurcharge: { type: Number, default: 0 },
    tollCharge: { type: Number, default: 0 },
    subtotal: { type: Number },
    total: { type: Number },
  },
  totalFare: { type: Number, required: true },
  fareRangeMin: { type: Number },
  fareRangeMax: { type: Number },
}, {
  timestamps: true,
});

fareEstimateSchema.index({ userId: 1, createdAt: -1 });

module.exports = mongoose.model('FareEstimate', fareEstimateSchema);
