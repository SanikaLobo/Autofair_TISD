// Phone number + SMS OTP sign-in.
// On the phone: Firebase phone auth sends the SMS (Android can even read it automatically);
// the backend checks the resulting Firebase ID token. In Chrome during development there is no SMS:
// the OTP is always 123456 and the backend accepts it only when Firebase is not configured.
import { FirebaseAuthentication } from '@capacitor-firebase/authentication';
import { isNative } from './native';

let verificationId = '';

/** Sends the OTP. Resolves with a proof right away when Android verified the number on its own. */
export async function sendOtp(phone: string): Promise<string | null> {
  if (!isNative()) return null;
  return new Promise((resolve, reject) => {
    const subs = [
      FirebaseAuthentication.addListener('phoneCodeSent', (e) => { verificationId = e.verificationId; done(null); }),
      FirebaseAuthentication.addListener('phoneVerificationCompleted', async () => done(await idToken())),
      FirebaseAuthentication.addListener('phoneVerificationFailed', (e) => fail(new Error(e.message))),
    ];
    const done = (proof: string | null) => { subs.forEach((s) => s.then((h) => h.remove())); resolve(proof); };
    const fail = (err: Error) => { subs.forEach((s) => s.then((h) => h.remove())); reject(err); };
    FirebaseAuthentication.signInWithPhoneNumber({ phoneNumber: `+91${phone}` }).catch(fail);
  });
}

/** Checks the OTP the passenger typed and returns the proof for POST /auth/phone. */
export async function confirmOtp(phone: string, code: string): Promise<string> {
  if (!isNative()) return `dev:${phone}:${code}`;
  await FirebaseAuthentication.confirmVerificationCode({ verificationId, verificationCode: code });
  return idToken();
}

const idToken = async () => (await FirebaseAuthentication.getIdToken()).token;
