import { useEffect, useRef, useState } from 'react';
import { Check, Languages, Volume2 } from 'lucide-react';
import { Select } from '@/components/forms/Field';
import { Button } from '@/components/ui';
import { LANGUAGES, languageForCountry, PHRASE_KEYS, PHRASE_LABELS } from '@/data/phrasebook';
import { useAuth } from '@/features/auth/useAuth';
import { usePractice } from '@/features/journeys/useJourneys';
import { useDefaultCountry } from './useDefaultCountry';
import { pickVoice, translateLink, voiceHelp } from './voices';

const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Key phrases in 16 languages, read aloud by the browser's built-in (free) speech. */
export function PhrasebookTool() {
  const country = useDefaultCountry();
  const [id, setId] = useState(() => languageForCountry(country)?.id ?? 'ja');
  const language = LANGUAGES.find((l) => l.id === id) ?? LANGUAGES[0]!;
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  // Until the browser has listed its voices, assume it can speak
  const voice = pickVoice(voices, language.voice);
  const hasVoice = canSpeak() && (voices.length === 0 || voice !== null);
  const { isLoggedIn } = useAuth();
  const practice = usePractice();
  const spoken = useRef(0);

  /** Listening to 3 phrases counts as today's practice (for the streak). */
  const countPractice = () => {
    spoken.current += 1;
    if (spoken.current === 3 && isLoggedIn) practice.mutate();
  };

  // Voices load in the background in some browsers
  useEffect(() => {
    if (!canSpeak()) return;
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.addEventListener('voiceschanged', load);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', load);
  }, []);

  const speak = (text: string) => {
    if (!canSpeak()) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language.voice;
    // Pick the voice ourselves: browsers often fall back to a default (English) voice
    if (voice) utterance.voice = voice;
    utterance.rate = 0.85;
    window.speechSynthesis.speak(utterance);
    countPractice();
  };

  return (
    <div className="flex flex-col gap-4">
      <Select label="Language" value={id} onChange={(e) => setId(e.target.value)}>
        {LANGUAGES.map((l) => (
          <option key={l.id} value={l.id}>
            {l.name}
          </option>
        ))}
      </Select>
      {language.tip && <p className="rounded-2xl bg-sun-soft/60 p-3 text-sm">💡 {language.tip}</p>}
      {!hasVoice && (
        <div className="rounded-2xl border border-line bg-surface-2/50 p-3 text-sm">
          <p className="font-semibold">This device has no {language.name} voice yet.</p>
          <p className="mt-1 text-muted">The pronunciation under each phrase still helps. To hear them:</p>
          <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-muted">
            {voiceHelp(navigator.userAgent, language.name).map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ul>
        </div>
      )}
      {isLoggedIn && (
        <Button
          variant={practice.isSuccess ? 'soft' : 'secondary'}
          size="sm"
          className="self-start"
          loading={practice.isPending}
          disabled={practice.isSuccess}
          onClick={() => practice.mutate()}
        >
          <Check /> {practice.isSuccess ? 'Practised today' : 'I practised today'}
        </Button>
      )}
      <ul className="flex flex-col divide-y divide-line">
        {PHRASE_KEYS.map((key) => {
          const phrase = language.phrases[key];
          return (
            <li key={key} className="flex items-center gap-3 py-3">
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold uppercase tracking-wider text-muted">{PHRASE_LABELS[key]}</p>
                <p className="text-lg font-semibold" lang={language.voice}>
                  {phrase.text}
                </p>
                {phrase.say && <p className="text-sm italic text-muted">{phrase.say}</p>}
              </div>
              {hasVoice ? (
                <Button size="icon-sm" variant="soft" aria-label={`Say "${PHRASE_LABELS[key]}"`} onClick={() => speak(phrase.text)}>
                  <Volume2 />
                </Button>
              ) : (
                // No voice here: Google Translate reads it aloud instead (opens in a new tab)
                <a
                  href={translateLink(phrase.text, language.voice)}
                  target="_blank"
                  rel="noreferrer"
                  onClick={countPractice}
                  aria-label={`Hear "${PHRASE_LABELS[key]}" on Google Translate`}
                  title="Hear it on Google Translate"
                  className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary hover:bg-primary hover:text-primary-fg"
                >
                  <Languages className="size-4" />
                </a>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
