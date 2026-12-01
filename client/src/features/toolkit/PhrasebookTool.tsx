import { useEffect, useRef, useState } from 'react';
import { Check, Volume2 } from 'lucide-react';
import { Select } from '@/components/forms/Field';
import { Button } from '@/components/ui';
import { LANGUAGES, languageForCountry, PHRASE_KEYS, PHRASE_LABELS } from '@/data/phrasebook';
import { useAuth } from '@/features/auth/useAuth';
import { usePractice } from '@/features/journeys/useJourneys';
import { useDefaultCountry } from './useDefaultCountry';

const canSpeak = () => typeof window !== 'undefined' && 'speechSynthesis' in window;

/** Key phrases in 16 languages, read aloud by the browser's built-in (free) speech. */
export function PhrasebookTool() {
  const country = useDefaultCountry();
  const [id, setId] = useState(() => languageForCountry(country)?.id ?? 'ja');
  const language = LANGUAGES.find((l) => l.id === id) ?? LANGUAGES[0]!;
  const [hasVoice, setHasVoice] = useState(true);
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
    if (!canSpeak()) return setHasVoice(false);
    const check = () => {
      const voices = window.speechSynthesis.getVoices();
      const prefix = language.voice.split('-')[0]!;
      setHasVoice(voices.length === 0 || voices.some((v) => v.lang.toLowerCase().startsWith(prefix)));
    };
    check();
    window.speechSynthesis.addEventListener('voiceschanged', check);
    return () => window.speechSynthesis.removeEventListener('voiceschanged', check);
  }, [language.voice]);

  const speak = (text: string) => {
    if (!canSpeak()) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language.voice;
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
        <p className="text-sm text-muted">
          This device has no {language.name} voice, so it may read the phrases with an accent (or not at all).
        </p>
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
              {canSpeak() && (
                <Button size="icon-sm" variant="soft" aria-label={`Say "${PHRASE_LABELS[key]}"`} onClick={() => speak(phrase.text)}>
                  <Volume2 />
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
