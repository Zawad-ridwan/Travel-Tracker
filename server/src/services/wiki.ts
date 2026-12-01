import { z } from 'zod';
import { distanceMeters, type PlaceResult, type PlaceSummary, type Sight } from '@tt/shared';
import { DAY, TtlCache } from '../lib/cache';
import { fetchJson } from '../lib/fetchJson';

/**
 * Guides from Wikivoyage and Wikipedia (free, no key). Their text is CC BY-SA:
 * the app always links back to the article it came from.
 */

const SERVICE = 'The travel guide service';

const summarySchema = z.object({
  type: z.string().optional(),
  title: z.string(),
  extract: z.string().default(''),
  coordinates: z.object({ lat: z.number(), lon: z.number() }).optional(),
  thumbnail: z.object({ source: z.string() }).optional(),
  content_urls: z.object({ desktop: z.object({ page: z.string() }) }).optional(),
});
type RawSummary = z.infer<typeof summarySchema> & { source: PlaceSummary['source'] };

const summaryCache = new TtlCache<RawSummary | null>(2000);

/** Asks Wikimedia for a bigger thumbnail than the 320px default ("…/320px-x.jpg" → "…/800px-x.jpg"). */
export function largerImage(url: string | undefined, width = 800) {
  if (!url) return null;
  return url.replace(/\/\d+px-/, `/${width}px-`);
}

async function fetchSummary(source: PlaceSummary['source'], title: string) {
  const key = `${source}:${title}`;
  return summaryCache.getOrLoad(key, DAY, async () => {
    const url = `https://en.${source}.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}`;
    const json = await fetchJson(url, { service: SERVICE, allow404: true });
    const parsed = summarySchema.safeParse(json);
    return parsed.success ? { ...parsed.data, source } : null;
  });
}

/** Is this article really about the place (not a namesake on another continent)? */
function fits(summary: RawSummary | null, place?: PlaceResult) {
  if (!summary || summary.type === 'disambiguation' || !summary.extract) return false;
  if (!place || !summary.coordinates) return true;
  const away = distanceMeters(place, { lat: summary.coordinates.lat, lng: summary.coordinates.lon });
  return away < 60_000;
}

/** The first article that fits, trying each title in turn. Failures of one title don't stop the rest. */
async function findArticle(source: PlaceSummary['source'], titles: string[], place?: PlaceResult) {
  for (const title of titles) {
    try {
      const summary = await fetchSummary(source, title);
      if (fits(summary, place)) return summary;
    } catch {
      // Try the next title
    }
  }
  return null;
}

/**
 * The introduction to a place. Text from Wikivoyage when it has a proper intro,
 * otherwise Wikipedia; the photo from Wikipedia (Wikivoyage banners are often missing).
 */
export async function placeSummary(place: PlaceResult, wikiTitle?: string): Promise<PlaceSummary | null> {
  const titles = [
    ...(wikiTitle ? [wikiTitle] : []),
    place.name,
    ...(place.region ? [`${place.name}, ${place.region}`] : []),
    ...(place.country ? [`${place.name}, ${place.country}`] : []),
  ];
  const unique = [...new Set(titles)];

  const [voyage, pedia] = await Promise.all([
    findArticle('wikivoyage', unique, place),
    findArticle('wikipedia', unique, place),
  ]);

  const text = voyage && voyage.extract.length >= 120 ? voyage : (pedia ?? voyage);
  if (!text) return null;
  return {
    title: text.title,
    extract: text.extract,
    url: text.content_urls?.desktop.page ?? `https://en.${text.source}.org/wiki/${encodeURIComponent(text.title)}`,
    source: text.source,
    image: largerImage(pedia?.thumbnail?.source ?? voyage?.thumbnail?.source),
  };
}

/** Just a photo for a place (for Explore cards). Never throws. */
export async function placeImage(title: string): Promise<string | null> {
  try {
    const summary = await fetchSummary('wikipedia', title);
    return largerImage(summary?.thumbnail?.source, 640);
  } catch {
    return null;
  }
}

/* ---------------- Sights ---------------- */

const geoPageSchema = z.object({
  pageid: z.number(),
  title: z.string(),
  description: z.string().optional(),
  extract: z.string().optional(),
  fullurl: z.string().optional(),
  coordinates: z.array(z.object({ lat: z.number(), lon: z.number() })).optional(),
  thumbnail: z.object({ source: z.string() }).optional(),
});

const geoSearchSchema = z.object({
  query: z.object({ pages: z.array(z.unknown()) }).optional(),
});

/**
 * Articles about areas, transport and institutions rather than things to see.
 * Matched near the start of the description ("Railway station in…", "Ward of Tokyo",
 * "Public university in…") so "Temple in the city of…" still counts as a sight.
 */
export const NOT_A_SIGHT =
  /^(?:[\w-]+\s){0,2}(?:railway station|metro station|bus station|subway station|train station|airport|district|neighbourhood|neighborhood|ward|suburb|village|town|city|municipality|constituency|union|upazila|county|province|prefecture|school|college|university|hospital|company|hotel|street|road|highway|human settlement)\b/i;

const sightsCache = new TtlCache<Sight[]>(1000);

/** Notable places within 10 km, from Wikipedia articles with coordinates. Photos first. */
export function nearbySights(place: PlaceResult): Promise<Sight[]> {
  const key = `${place.lat.toFixed(3)},${place.lng.toFixed(3)}`;
  return sightsCache.getOrLoad(key, DAY, async () => {
    const params = new URLSearchParams({
      action: 'query',
      format: 'json',
      formatversion: '2',
      generator: 'geosearch',
      ggscoord: `${place.lat}|${place.lng}`,
      ggsradius: '10000',
      ggslimit: '50',
      prop: 'coordinates|pageimages|description|extracts|info',
      inprop: 'url',
      exintro: '1',
      explaintext: '1',
      exsentences: '2',
      exlimit: '20',
      piprop: 'thumbnail',
      pithumbsize: '480',
      pilimit: '50',
    });
    const json = geoSearchSchema.safeParse(
      await fetchJson(`https://en.wikipedia.org/w/api.php?${params}`, { service: SERVICE }),
    );
    const pages = json.success ? (json.data.query?.pages ?? []) : [];

    const sights = pages.flatMap((raw): Sight[] => {
      const page = geoPageSchema.safeParse(raw);
      if (!page.success) return [];
      const p = page.data;
      const coords = p.coordinates?.[0];
      if (!coords) return [];
      if (p.title === place.name || NOT_A_SIGHT.test(p.description ?? '')) return [];
      return [
        {
          id: `wp:${p.pageid}`,
          title: p.title,
          description: p.description ?? '',
          extract: p.extract ?? '',
          lat: coords.lat,
          lng: coords.lon,
          image: p.thumbnail?.source ?? null,
          url: p.fullurl ?? `https://en.wikipedia.org/?curid=${p.pageid}`,
          distance: Math.round(distanceMeters(place, { lat: coords.lat, lng: coords.lon })),
        },
      ];
    });

    // Photos and nearer places first
    return sights
      .sort((a, b) => Number(Boolean(b.image)) - Number(Boolean(a.image)) || a.distance - b.distance)
      .slice(0, 18);
  });
}
