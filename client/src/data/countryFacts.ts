/**
 * Plugs, power, emergency numbers and tipping for popular destinations.
 * General guidance gathered for travellers: rules change, so check locally too.
 *
 * Plug types use the international letters (A, B, C…). Emergency numbers list the
 * general number first when a country has one.
 */

export interface Emergency {
  /** One number for everything, e.g. 112 or 999. */
  general?: string;
  police?: string;
  ambulance?: string;
  fire?: string;
  /** Extra numbers worth knowing, e.g. tourist police. */
  extra?: { label: string; number: string }[];
}

export interface CountryFacts {
  plugs: string[];
  /** e.g. "230 V, 50 Hz" */
  power: string;
  emergency: Emergency;
  tipping: string;
}

const EU112 = (extra?: Partial<Emergency>): Emergency => ({ general: '112', ...extra });

export const COUNTRY_FACTS: Record<string, CountryFacts> = {
  // South Asia
  BD: { plugs: ['C', 'D', 'G', 'K'], power: '220 V, 50 Hz', emergency: { general: '999' }, tipping: 'Not expected, but 5–10% in restaurants is appreciated. Round up for rickshaws and CNGs.' },
  IN: { plugs: ['C', 'D', 'M'], power: '230 V, 50 Hz', emergency: { general: '112', police: '100', ambulance: '102', fire: '101' }, tipping: 'About 10% in restaurants if no service charge is added; small tips for drivers and porters.' },
  NP: { plugs: ['C', 'D', 'M'], power: '230 V, 50 Hz', emergency: { police: '100', ambulance: '102', fire: '101', extra: [{ label: 'Tourist police', number: '1144' }] }, tipping: 'Restaurants often add 10% service. Tip trekking guides and porters at the end of a trek.' },
  LK: { plugs: ['D', 'G', 'M'], power: '230 V, 50 Hz', emergency: { police: '119', ambulance: '1990', fire: '110' }, tipping: 'A 10% service charge is common; a little extra for good service is welcome.' },
  MV: { plugs: ['C', 'D', 'G', 'J', 'K', 'L'], power: '230 V, 50 Hz', emergency: { police: '119', ambulance: '102', fire: '118' }, tipping: 'Resorts usually add a 10% service charge; tipping staff on top is optional.' },
  PK: { plugs: ['C', 'D'], power: '230 V, 50 Hz', emergency: { police: '15', ambulance: '1122', fire: '16' }, tipping: '5–10% in restaurants is appreciated.' },

  // East and Southeast Asia
  JP: { plugs: ['A', 'B'], power: '100 V, 50/60 Hz', emergency: { police: '110', ambulance: '119', fire: '119' }, tipping: 'Not customary, and a tip can cause confusion. Great service is simply expected.' },
  KR: { plugs: ['C', 'F'], power: '220 V, 60 Hz', emergency: { police: '112', ambulance: '119', fire: '119' }, tipping: 'Not expected.' },
  CN: { plugs: ['A', 'C', 'I'], power: '220 V, 50 Hz', emergency: { police: '110', ambulance: '120', fire: '119' }, tipping: 'Not customary, except for hotel porters and tour guides.' },
  HK: { plugs: ['G'], power: '220 V, 50 Hz', emergency: { general: '999' }, tipping: 'Restaurants usually add 10%; round up taxi fares.' },
  TW: { plugs: ['A', 'B'], power: '110 V, 60 Hz', emergency: { police: '110', ambulance: '119', fire: '119' }, tipping: 'Not expected; many restaurants add 10% service.' },
  TH: { plugs: ['A', 'B', 'C', 'O'], power: '230 V, 50 Hz', emergency: { police: '191', ambulance: '1669', fire: '199', extra: [{ label: 'Tourist police', number: '1155' }] }, tipping: 'Not required. Leaving small change or rounding up is common.' },
  VN: { plugs: ['A', 'C'], power: '220 V, 50 Hz', emergency: { police: '113', ambulance: '115', fire: '114' }, tipping: 'Not expected, but appreciated in tourist areas (5–10%).' },
  KH: { plugs: ['A', 'C', 'G'], power: '230 V, 50 Hz', emergency: { police: '117', ambulance: '119', fire: '118' }, tipping: 'Small tips are appreciated, especially for guides and tuk-tuk drivers.' },
  ID: { plugs: ['C', 'F'], power: '230 V, 50 Hz', emergency: { general: '112', police: '110', ambulance: '118', fire: '113' }, tipping: '5–10% if no service charge is added (check the bill for "service").' },
  MY: { plugs: ['G'], power: '240 V, 50 Hz', emergency: { general: '999' }, tipping: 'Not expected; a 10% service charge is often included.' },
  SG: { plugs: ['G'], power: '230 V, 50 Hz', emergency: { police: '999', ambulance: '995', fire: '995' }, tipping: 'Not expected; bills usually include a 10% service charge.' },
  PH: { plugs: ['A', 'B', 'C'], power: '220 V, 60 Hz', emergency: { general: '911' }, tipping: 'About 10% if service is not included.' },

  // Middle East and Africa
  AE: { plugs: ['C', 'D', 'G'], power: '230 V, 50 Hz', emergency: { police: '999', ambulance: '998', fire: '997' }, tipping: '10–15% in restaurants if no service charge is added.' },
  SA: { plugs: ['A', 'B', 'F', 'G'], power: '220 V, 60 Hz', emergency: { general: '911' }, tipping: 'About 10% in restaurants is appreciated.' },
  QA: { plugs: ['D', 'G'], power: '240 V, 50 Hz', emergency: { general: '999' }, tipping: 'About 10% if service is not included.' },
  TR: { plugs: ['C', 'F'], power: '230 V, 50 Hz', emergency: { general: '112' }, tipping: '5–10% in restaurants; round up taxi fares.' },
  EG: { plugs: ['C', 'F'], power: '220 V, 50 Hz', emergency: { police: '122', ambulance: '123', fire: '180', extra: [{ label: 'Tourist police', number: '126' }] }, tipping: 'Tipping ("baksheesh") is part of daily life: 10–15% in restaurants and small tips for help.' },
  MA: { plugs: ['C', 'E'], power: '220 V, 50 Hz', emergency: { police: '19', ambulance: '15', fire: '15' }, tipping: 'About 10% in restaurants; small tips for guides and porters.' },
  ZA: { plugs: ['C', 'D', 'M', 'N'], power: '230 V, 50 Hz', emergency: { general: '112', police: '10111', ambulance: '10177' }, tipping: '10–15% in restaurants; tip car guards and petrol attendants a few rand.' },
  KE: { plugs: ['G'], power: '240 V, 50 Hz', emergency: { general: '999' }, tipping: 'About 10% in restaurants; tip safari guides per day.' },
  TZ: { plugs: ['D', 'G'], power: '230 V, 50 Hz', emergency: { general: '112' }, tipping: 'About 10% in restaurants; tip safari guides and porters.' },

  // Europe
  GB: { plugs: ['G'], power: '230 V, 50 Hz', emergency: { general: '999', extra: [{ label: 'Also works', number: '112' }] }, tipping: '10–12.5% in restaurants if service is not already added.' },
  IE: { plugs: ['G'], power: '230 V, 50 Hz', emergency: { general: '112', extra: [{ label: 'Also works', number: '999' }] }, tipping: '10–15% in restaurants.' },
  FR: { plugs: ['C', 'E'], power: '230 V, 50 Hz', emergency: EU112({ police: '17', ambulance: '15', fire: '18' }), tipping: 'Service is included by law; leave small change for good service.' },
  DE: { plugs: ['C', 'F'], power: '230 V, 50 Hz', emergency: EU112({ police: '110' }), tipping: 'Round up or add 5–10%, saying the total when you pay.' },
  IT: { plugs: ['C', 'F', 'L'], power: '230 V, 50 Hz', emergency: EU112(), tipping: 'A cover charge ("coperto") is common; tipping is optional, rounding up is enough.' },
  ES: { plugs: ['C', 'F'], power: '230 V, 50 Hz', emergency: EU112(), tipping: 'Optional; 5–10% for good service.' },
  PT: { plugs: ['C', 'F'], power: '230 V, 50 Hz', emergency: EU112(), tipping: 'Optional; 5–10% in restaurants.' },
  NL: { plugs: ['C', 'F'], power: '230 V, 50 Hz', emergency: EU112(), tipping: 'Round up or 5–10% for good service.' },
  BE: { plugs: ['C', 'E'], power: '230 V, 50 Hz', emergency: EU112(), tipping: 'Service is usually included; round up.' },
  CH: { plugs: ['C', 'J'], power: '230 V, 50 Hz', emergency: { general: '112', police: '117', ambulance: '144', fire: '118' }, tipping: 'Service is included; round up for good service.' },
  AT: { plugs: ['C', 'F'], power: '230 V, 50 Hz', emergency: EU112({ police: '133', ambulance: '144', fire: '122' }), tipping: 'Round up or add 5–10%.' },
  CZ: { plugs: ['C', 'E'], power: '230 V, 50 Hz', emergency: EU112({ police: '158', ambulance: '155', fire: '150' }), tipping: 'About 10% in restaurants.' },
  GR: { plugs: ['C', 'F'], power: '230 V, 50 Hz', emergency: EU112({ police: '100', ambulance: '166', fire: '199' }), tipping: '5–10%, or round up.' },
  IS: { plugs: ['C', 'F'], power: '230 V, 50 Hz', emergency: { general: '112' }, tipping: 'Not expected; service is included.' },
  NO: { plugs: ['C', 'F'], power: '230 V, 50 Hz', emergency: { police: '112', ambulance: '113', fire: '110' }, tipping: 'Not expected; round up for great service.' },
  SE: { plugs: ['C', 'F'], power: '230 V, 50 Hz', emergency: EU112(), tipping: 'Not expected; round up for great service.' },
  DK: { plugs: ['C', 'E', 'F', 'K'], power: '230 V, 50 Hz', emergency: EU112(), tipping: 'Service is included; tipping is optional.' },
  PL: { plugs: ['C', 'E'], power: '230 V, 50 Hz', emergency: EU112(), tipping: 'About 10% in restaurants.' },
  HU: { plugs: ['C', 'F'], power: '230 V, 50 Hz', emergency: EU112(), tipping: '10–15% unless service is on the bill.' },
  HR: { plugs: ['C', 'F'], power: '230 V, 50 Hz', emergency: EU112(), tipping: 'About 10% for good service.' },

  // Americas and Oceania
  US: { plugs: ['A', 'B'], power: '120 V, 60 Hz', emergency: { general: '911' }, tipping: '18–20% in restaurants; also tip bartenders, taxi drivers and hotel staff.' },
  CA: { plugs: ['A', 'B'], power: '120 V, 60 Hz', emergency: { general: '911' }, tipping: '15–20% in restaurants.' },
  MX: { plugs: ['A', 'B'], power: '127 V, 60 Hz', emergency: { general: '911' }, tipping: '10–15% in restaurants.' },
  BR: { plugs: ['C', 'N'], power: '127 or 220 V (varies by city), 60 Hz', emergency: { police: '190', ambulance: '192', fire: '193' }, tipping: 'A 10% service charge is usually on the bill.' },
  AR: { plugs: ['C', 'I'], power: '220 V, 50 Hz', emergency: { general: '911', ambulance: '107', fire: '100' }, tipping: 'About 10% in restaurants.' },
  PE: { plugs: ['A', 'C'], power: '220 V, 60 Hz', emergency: { police: '105', ambulance: '106', fire: '116' }, tipping: 'About 10% in restaurants.' },
  CL: { plugs: ['C', 'L'], power: '220 V, 50 Hz', emergency: { police: '133', ambulance: '131', fire: '132' }, tipping: 'A 10% tip is usually suggested on the bill.' },
  CO: { plugs: ['A', 'B'], power: '110 V, 60 Hz', emergency: { general: '123' }, tipping: 'A 10% tip is usually suggested on the bill.' },
  AU: { plugs: ['I'], power: '230 V, 50 Hz', emergency: { general: '000', extra: [{ label: 'From mobiles', number: '112' }] }, tipping: 'Not expected; around 10% for great service.' },
  NZ: { plugs: ['I'], power: '230 V, 50 Hz', emergency: { general: '111' }, tipping: 'Not expected.' },
  FJ: { plugs: ['I'], power: '240 V, 50 Hz', emergency: { police: '917', ambulance: '911', fire: '910' }, tipping: 'Not expected.' },
};

/** What each plug type looks like, in a few words. */
export const PLUG_DESCRIPTIONS: Record<string, string> = {
  A: '2 flat pins',
  B: '2 flat pins + round earth pin',
  C: '2 round pins (Europlug)',
  D: '3 large round pins in a triangle',
  E: '2 round pins + earth hole',
  F: '2 round pins + side earth clips (Schuko)',
  G: '3 rectangular pins',
  I: '2 angled flat pins (+ earth)',
  J: '3 round pins',
  K: '2 round pins + half-round earth',
  L: '3 round pins in a line',
  M: '3 large round pins',
  N: '3 round pins (Brazil)',
  O: '3 round pins (Thailand)',
};
