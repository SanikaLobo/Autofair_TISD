const mongoose = require('mongoose');

// A passenger's rating of an auto, by its number plate. One review per passenger per plate (re-rating updates it).
const driverReviewSchema = new mongoose.Schema({
  plate: { type: String, required: true, index: true },
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  stars: { type: Number, required: true, min: 1, max: 5 },
  tags: [{ type: String, enum: ['used_meter', 'polite', 'safe_driving', 'clean', 'refused_meter', 'rude', 'rash_driving', 'long_route'] }],
  comment: { type: String, trim: true, maxlength: 500 },
  // Voice or typed comments in Hindi/Marathi keep the original and an English copy for admins
  commentLang: { type: String, enum: ['en', 'hi', 'mr'], default: 'en' },
  commentEn: { type: String, trim: true, maxlength: 1000 },
}, { timestamps: true });

driverReviewSchema.index({ plate: 1, userId: 1 }, { unique: true });

module.exports = mongoose.model('DriverReview', driverReviewSchema);
