const mongoose = require('mongoose');

// A ride the passenger is on. Family can follow it through a secret link (/t/<shareToken>)
// until shortly after it ends. Only recent points are kept.
const tripSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  plate: { type: String },
  shareToken: { type: String, required: true, unique: true },
  status: { type: String, enum: ['active', 'ended'], default: 'active' },
  // how the ride started: tapped, scanned plate, detected in a vehicle, or SOS
  startedBy: { type: String, enum: ['manual', 'plate', 'detected', 'sos'], default: 'manual' },
  endedAt: { type: Date },
  distanceKm: { type: Number, default: 0 },
  points: [{ _id: false, lat: Number, lng: Number, t: Date }],
  sos: { type: Boolean, default: false },
}, { timestamps: true });

tripSchema.index({ userId: 1, status: 1 });

module.exports = mongoose.model('Trip', tripSchema);
