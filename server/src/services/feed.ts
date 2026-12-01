import {
  DESTINATIONS,
  TRAVEL_STYLES,
  type CuratedDestination,
  type FeedItem,
  type FeedResponse,
  type TravelStyle,
} from '@tt/shared';
import { placeImage } from './wiki';

/** What the feed knows about the person (nothing for visitors). */
export interface FeedProfile {
  travelStyles: TravelStyle[];
  homeCountry: string | null;
  dreamDestination: string;
  visitedCountries: string[];
}

/** A number that changes every day but is the same all day, so the feed mixes things up daily. */
function dailyShake(slug: string, day: string) {
  let hash = 0;
  for (const char of `${day}:${slug}`) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return (hash % 1000) / 1000;
}

const styleLabel = (id: TravelStyle) => TRAVEL_STYLES.find((s) => s.id === id)?.label.toLowerCase() ?? id;

/** Scores every curated destination for this person and explains the top picks. */
export function rankDestinations(profile: FeedProfile | null, day = new Date().toISOString().slice(0, 10)) {
  const dream = profile?.dreamDestination.trim().toLowerCase() ?? '';

  const scored = DESTINATIONS.map((d) => {
    const shared = profile ? d.styles.filter((s) => profile.travelStyles.includes(s)) : [];
    const isDream =
      dream.length >= 3 && (d.name.toLowerCase().includes(dream) || dream.includes(d.name.toLowerCase()));
    const visited = profile?.visitedCountries.includes(d.countryCode) ?? false;

    let score = shared.length * 3 + dailyShake(d.slug, day) * 2;
    if (isDream) score += 10;
    if (visited) score -= 2;

    const reason = isDream
      ? 'Your dream destination'
      : shared[0]
        ? `Because you like ${styleLabel(shared[0])}`
        : profile?.homeCountry === d.countryCode
          ? 'Close to home'
          : 'Loved by travellers';
    return { destination: d, score, reason };
  });

  return scored.sort((a, b) => b.score - a.score);
}

async function withImage(d: CuratedDestination, reason: string): Promise<FeedItem> {
  return {
    id: d.slug,
    name: d.name,
    countryCode: d.countryCode,
    region: d.region,
    blurb: d.blurb,
    image: await placeImage(d.wiki),
    reason,
  };
}

/** 12 destinations for the Explore page, personalised when we know the person's travel styles. */
export async function buildFeed(profile: FeedProfile | null): Promise<FeedResponse> {
  const personalised = Boolean(profile && profile.travelStyles.length > 0);
  const top = rankDestinations(personalised ? profile : null).slice(0, 12);
  const items = await Promise.all(top.map(({ destination, reason }) => withImage(destination, reason)));
  return { personalised, items };
}
