// Digital signatures for documents the RTO exports (PDF reports for the police).
// An Ed25519 key pair is made once and kept in backend/data/signing-key.json (never committed).
// The PDF carries the document's SHA-256 fingerprint and signature; anyone can check it at /api/verify/:docId.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const KEY_FILE = path.join(__dirname, '..', 'data', 'signing-key.json');
let keys;

const loadKeys = () => {
  if (keys) return keys;
  try {
    const k = JSON.parse(fs.readFileSync(KEY_FILE, 'utf8'));
    keys = { privateKey: crypto.createPrivateKey(k.privateKey), publicKey: crypto.createPublicKey(k.publicKey) };
  } catch {
    const { privateKey, publicKey } = crypto.generateKeyPairSync('ed25519');
    fs.mkdirSync(path.dirname(KEY_FILE), { recursive: true });
    fs.writeFileSync(KEY_FILE, JSON.stringify({
      privateKey: privateKey.export({ type: 'pkcs8', format: 'pem' }),
      publicKey: publicKey.export({ type: 'spki', format: 'pem' }),
    }), { mode: 0o600 });
    keys = { privateKey, publicKey };
  }
  return keys;
};

const publicKeyPem = () => loadKeys().publicKey.export({ type: 'spki', format: 'pem' });
/** Short fingerprint of the public key, printed on every document */
const keyFingerprint = () => crypto.createHash('sha256').update(publicKeyPem()).digest('hex').slice(0, 16).toUpperCase().match(/.{4}/g).join('-');

/** Same JSON for the same content, whatever the key order */
const canonical = (v) => Array.isArray(v) ? `[${v.map(canonical).join(',')}]`
  : v && typeof v === 'object' ? `{${Object.keys(v).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(',')}}`
  : JSON.stringify(v ?? null);

const sha256 = (s) => crypto.createHash('sha256').update(s).digest('hex');
const sign = (hashHex) => crypto.sign(null, Buffer.from(hashHex, 'hex'), loadKeys().privateKey).toString('base64');
const verify = (hashHex, sigB64) => {
  try { return crypto.verify(null, Buffer.from(hashHex, 'hex'), loadKeys().publicKey, Buffer.from(sigB64, 'base64')); } catch { return false; }
};

module.exports = { canonical, sha256, sign, verify, keyFingerprint, publicKeyPem };
