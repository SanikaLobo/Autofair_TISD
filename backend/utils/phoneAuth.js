// Turns a phone sign-in proof into a verified 10-digit Indian mobile number.
// Real builds: the app signs in with Firebase phone auth (SMS OTP) and sends its Firebase ID token.
// Development and tests (no FIREBASE_PROJECT_ID, not production): the proof is "dev:<phone>:123456".
let admin;

const firebaseOn = () => !!process.env.FIREBASE_PROJECT_ID;

const verifyPhoneProof = async (proof) => {
  if (firebaseOn()) {
    if (!admin) {
      admin = require('firebase-admin');
      // Verifying ID tokens only needs the project id (Google's public keys), no service account
      admin.initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID });
    }
    const decoded = await admin.auth().verifyIdToken(proof);
    const phone = (decoded.phone_number || '').replace(/^\+91/, '');
    if (!/^[6-9]\d{9}$/.test(phone)) throw new Error('Only Indian mobile numbers are supported.');
    return phone;
  }
  if (process.env.NODE_ENV === 'production') throw new Error('Phone login is not configured.');
  const m = /^dev:([6-9]\d{9}):123456$/.exec(proof);
  if (!m) throw new Error('Wrong OTP.');
  return m[1];
};

module.exports = { verifyPhoneProof, firebaseOn };
