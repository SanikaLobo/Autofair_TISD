// One-off: fills priorityRank on complaints and SOS alerts saved before it existed.
// Safe to run more than once. Usage: node scripts/backfill-priority-rank.js
require('dotenv').config();
const mongoose = require('mongoose');
const Complaint = require('../models/Complaint');
const SosAlert = require('../models/SosAlert');
const { PRIORITY_RANK } = require('../utils/priority');

(async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  for (const Model of [Complaint, SosAlert]) {
    for (const [priority, rank] of Object.entries(PRIORITY_RANK)) {
      // Only records still missing the right rank; keep updatedAt as it was
      const r = await Model.updateMany(
        { priority, priorityRank: { $ne: rank } },
        { $set: { priorityRank: rank } },
        { timestamps: false },
      );
      if (r.modifiedCount) console.log(`${Model.modelName}: ${r.modifiedCount} × ${priority} → ${rank}`);
    }
  }
  await mongoose.disconnect();
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
