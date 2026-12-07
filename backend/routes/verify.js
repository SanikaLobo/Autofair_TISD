// Sign a report (admins) and check a signed report (anyone, e.g. police, using the ID printed on the PDF).
const express = require('express');
const crypto = require('crypto');
const router = express.Router();
const { protect, restrictTo } = require('../middleware/auth');
const wrap = require('../utils/wrap');
const SignedDocument = require('../models/SignedDocument');
const signing = require('../utils/signing');

// POST /api/verify/sign  { kind, title, content }  → signature for the document's exact content
router.post('/sign', protect, restrictTo('admin'), wrap(async (req, res) => {
  const { kind, title, content } = req.body || {};
  if (!kind || !title || content == null) return res.status(400).json({ success: false, message: 'kind, title and content are required' });
  const hash = signing.sha256(signing.canonical(content));
  const doc = await SignedDocument.create({
    docId: `AF-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${crypto.randomBytes(3).toString('hex').toUpperCase()}`,
    kind, title, sha256: hash, signature: signing.sign(hash), keyFingerprint: signing.keyFingerprint(),
    rows: Array.isArray(content.rows) ? content.rows.length : 0, signedBy: req.user._id,
  });
  res.json({ success: true, data: { docId: doc.docId, sha256: doc.sha256, signature: doc.signature, keyFingerprint: doc.keyFingerprint, signedAt: doc.createdAt, algorithm: 'Ed25519' } });
}));

// GET /api/verify/:docId  → is this a genuine document? (no personal data is returned)
router.get('/:docId', wrap(async (req, res) => {
  const doc = await SignedDocument.findOne({ docId: String(req.params.docId).toUpperCase() }).lean();
  if (!doc) return res.status(404).json({ success: false, valid: false, message: 'No document with this ID was issued by this command center.' });
  res.json({ success: true, data: {
    valid: signing.verify(doc.sha256, doc.signature), docId: doc.docId, title: doc.title, kind: doc.kind, rows: doc.rows,
    sha256: doc.sha256, keyFingerprint: doc.keyFingerprint, signedAt: doc.createdAt, algorithm: 'Ed25519',
  } });
}));

module.exports = router;
