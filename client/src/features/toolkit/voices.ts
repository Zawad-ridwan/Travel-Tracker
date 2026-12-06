/** Choosing a speech voice, and what to do when a device has none for a language. */

export interface VoiceLike {
  name: string;
  lang: string;
  localService?: boolean;
}

/** Natural-sounding voices (Edge's online voices, Google's, Apple's enhanced ones) sound far better. */
const GOOD_VOICE = /natural|online|neural|google|premium|enhanced/i;

const norm = (tag: string) => tag.replace('_', '-').toLowerCase();

/** The best voice for a language tag like "bn-BD": same country first, then same language. */
export function pickVoice<V extends VoiceLike>(voices: readonly V[], tag: string): V | null {
  const want = norm(tag);
  const prefix = want.split('-')[0]!;
  const sameLanguage = voices.filter((v) => norm(v.lang) === want || norm(v.lang).split('-')[0] === prefix);
  if (sameLanguage.length === 0) return null;
  const score = (v: V) => (norm(v.lang) === want ? 2 : 0) + (GOOD_VOICE.test(v.name) ? 1 : 0);
  return [...sameLanguage].sort((a, b) => score(b) - score(a))[0]!;
}

/** Google Translate reads phrases aloud in many more languages than devices do. */
export function translateLink(text: string, tag: string) {
  const lang = tag.startsWith('zh') ? 'zh-CN' : tag.split('-')[0]!;
  return `https://translate.google.com/?${new URLSearchParams({ sl: lang, tl: 'en', text, op: 'translate' })}`;
}

export type Platform = 'android' | 'ios' | 'windows' | 'mac' | 'other';

export function platformOf(userAgent: string): Platform {
  if (/android/i.test(userAgent)) return 'android';
  if (/iphone|ipad|ipod/i.test(userAgent)) return 'ios';
  if (/windows/i.test(userAgent)) return 'windows';
  if (/mac os x|macintosh/i.test(userAgent)) return 'mac';
  return 'other';
}

/** Steps that add a voice on this kind of device, best first. */
export function voiceHelp(userAgent: string, language: string): string[] {
  const platform = platformOf(userAgent);
  const isEdge = /edg\//i.test(userAgent);
  const steps: string[] = [];

  if (platform === 'android') {
    steps.push(
      `Settings → System → Languages → Text-to-speech output → Speech Services by Google → ⚙ → Install voice data → ${language}. Then reopen the browser.`,
    );
  }
  if ((platform === 'windows' || platform === 'mac' || platform === 'other') && !isEdge) {
    steps.push(`Open Travel Tracker in Microsoft Edge: it has free natural voices for many languages, including ${language}.`);
  }
  if (platform === 'windows') {
    steps.push(`Windows Settings → Time & language → Speech → Add voices, and add ${language} if it is listed. Then restart the browser.`);
  }
  if (platform === 'ios') {
    steps.push(`Settings → Accessibility → Spoken Content → Voices → ${language} (if listed), and download a voice.`);
  }
  if (platform === 'mac') {
    steps.push(`System Settings → Accessibility → Spoken Content → System voice → Manage Voices → ${language} (if listed).`);
  }
  steps.push('Or tap the translate icon next to a phrase to hear it on Google Translate.');
  return steps;
}
