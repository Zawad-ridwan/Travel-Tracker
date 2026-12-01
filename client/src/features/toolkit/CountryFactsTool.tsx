import { useState } from 'react';
import { Ambulance, Flame, Phone, Shield } from 'lucide-react';
import { countryName } from '@tt/shared';
import { Select } from '@/components/forms/Field';
import { COUNTRY_FACTS, PLUG_DESCRIPTIONS } from '@/data/countryFacts';
import { countryFlag } from '@/lib/format';
import { useDefaultCountry } from './useDefaultCountry';

export type FactsSection = 'plugs' | 'emergency' | 'tipping';

const CODES = Object.keys(COUNTRY_FACTS).sort((a, b) => (countryName(a) ?? a).localeCompare(countryName(b) ?? b));

/** Plug types, emergency numbers or tipping customs for a country. */
export function CountryFactsTool({ section }: { section: FactsSection }) {
  const fallback = useDefaultCountry();
  const [code, setCode] = useState(() => (fallback && COUNTRY_FACTS[fallback] ? fallback : 'BD'));
  const facts = COUNTRY_FACTS[code];

  return (
    <div className="flex flex-col gap-4">
      <Select label="Country" value={code} onChange={(e) => setCode(e.target.value)}>
        {CODES.map((c) => (
          <option key={c} value={c}>
            {countryFlag(c)} {countryName(c) ?? c}
          </option>
        ))}
      </Select>

      {facts && section === 'plugs' && (
        <div className="flex flex-col gap-3">
          <p className="rounded-2xl bg-sun-soft/60 p-3 font-semibold">⚡ {facts.power}</p>
          <ul className="grid grid-cols-2 gap-2">
            {facts.plugs.map((plug) => (
              <li key={plug} className="flex items-center gap-3 rounded-2xl border border-line p-3">
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-accent-soft font-display text-xl font-bold text-accent">
                  {plug}
                </span>
                <span className="text-sm text-muted">{PLUG_DESCRIPTIONS[plug] ?? `Type ${plug}`}</span>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">
            Check your charger's label: most phone and laptop chargers accept 100–240 V and only need a plug adapter.
          </p>
        </div>
      )}

      {facts && section === 'emergency' && (
        <ul className="flex flex-col gap-2">
          {[
            { label: 'Emergency (all services)', number: facts.emergency.general, icon: Phone },
            { label: 'Police', number: facts.emergency.police, icon: Shield },
            { label: 'Ambulance', number: facts.emergency.ambulance, icon: Ambulance },
            { label: 'Fire', number: facts.emergency.fire, icon: Flame },
            ...(facts.emergency.extra ?? []).map((e) => ({ ...e, icon: Phone })),
          ]
            .filter((row): row is { label: string; number: string; icon: typeof Phone } => Boolean(row.number))
            .map(({ label, number, icon: Icon }) => (
              <li key={label}>
                <a
                  href={`tel:${number}`}
                  className="flex items-center gap-3 rounded-2xl border border-line p-3 hover:border-primary/50"
                >
                  <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary">
                    <Icon className="size-5" />
                  </span>
                  <span className="flex-1 font-semibold">{label}</span>
                  <span className="font-display text-2xl font-bold">{number}</span>
                </a>
              </li>
            ))}
          <li className="text-sm text-muted">Tap a number to call. In the EU, 112 works from any phone.</li>
        </ul>
      )}

      {facts && section === 'tipping' && (
        <p className="rounded-2xl border border-line p-4 text-lg leading-relaxed">{facts.tipping}</p>
      )}

      <p className="text-xs text-muted">General guidance for travellers. Customs and numbers can change, so check locally.</p>
    </div>
  );
}
