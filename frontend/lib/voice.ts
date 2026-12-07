// Speak instead of typing (Hindi, Marathi or English), and an English copy for the RTO.
// Phone: Android's speech recognizer + Google ML Kit translation, which runs on the phone
// (each language model downloads once, ~30 MB, then works offline). Website: Chrome's speech API, no translation.
import { SpeechRecognition } from '@capacitor-community/speech-recognition';
import { Translation, Language } from '@capacitor-mlkit/translation';
import { isNative } from './native';

const LOCALE: Record<string, string> = { en: 'en-IN', hi: 'hi-IN', mr: 'mr-IN' };

export const voiceSupported = () =>
  isNative() || (typeof window !== 'undefined' && ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window));

/** Listens once and returns what was said ('' if nothing). */
export async function listen(lang: string): Promise<string> {
  const language = LOCALE[lang] || 'en-IN';
  if (isNative()) {
    const perm = await SpeechRecognition.requestPermissions();
    if (perm.speechRecognition !== 'granted') throw new Error('Microphone permission denied');
    const { matches } = await SpeechRecognition.start({ language, maxResults: 1, partialResults: false, popup: true });
    return matches?.[0] || '';
  }
  const Rec = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
  return new Promise((resolve, reject) => {
    const rec = new Rec();
    rec.lang = language;
    rec.onresult = (e: any) => resolve(e.results[0][0].transcript || '');
    rec.onerror = (e: any) => reject(new Error(e.error));
    rec.onend = () => resolve('');
    rec.start();
  });
}

/** English copy of a Hindi/Marathi text, or undefined (English already, website, or translation failed). */
export async function toEnglish(text: string, lang: string): Promise<string | undefined> {
  if (!text.trim() || lang === 'en' || !isNative()) return undefined;
  const source = lang === 'hi' ? Language.Hindi : lang === 'mr' ? Language.Marathi : null;
  if (!source) return undefined;
  try {
    return (await Translation.translate({ text, sourceLanguage: source, targetLanguage: Language.English })).text;
  } catch {
    return undefined; // the original is still sent; admins can read it
  }
}
