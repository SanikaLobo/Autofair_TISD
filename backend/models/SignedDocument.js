const mongoose = require('mongoose');

// A record of every document the command center signed, so it can be verified later.
const signedDocumentSchema = new mongoose.Schema({
  docId: { type: String, required: true, unique: true, index: true },
  kind: { type: String, required: true },        // e.g. 'offenders', 'auto-dossier', 'complaint'
  title: { type: String, required: true },
  sha256: { type: String, required: true },
  signature: { type: String, required: true },
  keyFingerprint: { type: String, required: true },
  rows: { type: Number, default: 0 },
  signedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { timestamps: true });

module.exports = mongoose.model('SignedDocument', signedDocumentSchema);
