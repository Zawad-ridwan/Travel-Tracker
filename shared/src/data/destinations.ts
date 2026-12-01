import type { TravelStyle } from '../constants';

/**
 * Hand-picked destinations for the Explore feed. Each has its own page at /places/<slug>.
 * `wiki` is the article title on Wikivoyage / Wikipedia used for the guide and photo.
 * Coordinates are the centre of the place; `timezone` is its IANA time zone.
 */
export interface CuratedDestination {
  slug: string;
  name: string;
  countryCode: string;
  region: string;
  lat: number;
  lng: number;
  timezone: string;
  styles: TravelStyle[];
  blurb: string;
  wiki: string;
}

export const DESTINATIONS: CuratedDestination[] = [
  // Bangladesh
  { slug: 'coxs-bazar', name: "Cox's Bazar", countryCode: 'BD', region: 'Chattogram', lat: 21.4272, lng: 92.0058, timezone: 'Asia/Dhaka', styles: ['relaxation', 'nature', 'budget'], blurb: 'One of the longest natural sea beaches in the world.', wiki: "Cox's Bazar" },
  { slug: 'sylhet', name: 'Sylhet', countryCode: 'BD', region: 'Sylhet Division', lat: 24.8949, lng: 91.8687, timezone: 'Asia/Dhaka', styles: ['nature', 'culture', 'road-trip'], blurb: 'Tea gardens, swamp forests and crystal-clear rivers.', wiki: 'Sylhet' },
  { slug: 'sreemangal', name: 'Sreemangal', countryCode: 'BD', region: 'Sylhet Division', lat: 24.3065, lng: 91.7296, timezone: 'Asia/Dhaka', styles: ['nature', 'relaxation', 'budget'], blurb: 'Rolling tea estates and the famous seven-layer tea.', wiki: 'Sreemangal' },
  { slug: 'bandarban', name: 'Bandarban', countryCode: 'BD', region: 'Chattogram', lat: 22.1953, lng: 92.2184, timezone: 'Asia/Dhaka', styles: ['adventure', 'nature', 'backpacking'], blurb: 'Hill tracts, waterfalls and the highest peaks in the country.', wiki: 'Bandarban' },
  { slug: 'sundarbans', name: 'Sundarbans', countryCode: 'BD', region: 'Khulna Division', lat: 21.9497, lng: 89.1833, timezone: 'Asia/Dhaka', styles: ['nature', 'adventure'], blurb: 'The largest mangrove forest on Earth, home of the Bengal tiger.', wiki: 'Sundarbans' },
  { slug: 'dhaka', name: 'Dhaka', countryCode: 'BD', region: 'Dhaka Division', lat: 23.8103, lng: 90.4125, timezone: 'Asia/Dhaka', styles: ['city', 'food', 'culture'], blurb: 'Rickshaws, Mughal forts and the best biryani you will ever have.', wiki: 'Dhaka' },

  // South Asia
  { slug: 'kathmandu', name: 'Kathmandu', countryCode: 'NP', region: 'Bagmati', lat: 27.7172, lng: 85.324, timezone: 'Asia/Kathmandu', styles: ['culture', 'adventure', 'backpacking'], blurb: 'Temples, stupas and the gateway to the Himalaya.', wiki: 'Kathmandu' },
  { slug: 'pokhara', name: 'Pokhara', countryCode: 'NP', region: 'Gandaki', lat: 28.2096, lng: 83.9856, timezone: 'Asia/Kathmandu', styles: ['nature', 'adventure', 'relaxation'], blurb: 'Lakeside calm with Annapurna views and paragliding.', wiki: 'Pokhara' },
  { slug: 'darjeeling', name: 'Darjeeling', countryCode: 'IN', region: 'West Bengal', lat: 27.041, lng: 88.2663, timezone: 'Asia/Kolkata', styles: ['nature', 'road-trip', 'relaxation'], blurb: 'Toy train, tea and sunrise over Kangchenjunga.', wiki: 'Darjeeling' },
  { slug: 'goa', name: 'Goa', countryCode: 'IN', region: 'Goa', lat: 15.4909, lng: 73.8278, timezone: 'Asia/Kolkata', styles: ['relaxation', 'food', 'budget'], blurb: 'Beaches, Portuguese churches and seafood curries.', wiki: 'Goa' },
  { slug: 'jaipur', name: 'Jaipur', countryCode: 'IN', region: 'Rajasthan', lat: 26.9124, lng: 75.7873, timezone: 'Asia/Kolkata', styles: ['culture', 'city', 'food'], blurb: 'The Pink City of palaces, forts and bazaars.', wiki: 'Jaipur' },
  { slug: 'male', name: 'Maldives', countryCode: 'MV', region: 'Malé', lat: 4.1755, lng: 73.5093, timezone: 'Indian/Maldives', styles: ['relaxation', 'luxury'], blurb: 'Turquoise lagoons and overwater villas.', wiki: 'Maldives' },
  { slug: 'kandy', name: 'Kandy', countryCode: 'LK', region: 'Central Province', lat: 7.2906, lng: 80.6337, timezone: 'Asia/Colombo', styles: ['culture', 'nature'], blurb: 'Temple of the Tooth and the start of the hill-country train.', wiki: 'Kandy' },

  // East and Southeast Asia
  { slug: 'kyoto', name: 'Kyoto', countryCode: 'JP', region: 'Kansai', lat: 35.0116, lng: 135.7681, timezone: 'Asia/Tokyo', styles: ['culture', 'food'], blurb: 'Shrines, gardens and a thousand years of history.', wiki: 'Kyoto' },
  { slug: 'tokyo', name: 'Tokyo', countryCode: 'JP', region: 'Kantō', lat: 35.6762, lng: 139.6503, timezone: 'Asia/Tokyo', styles: ['city', 'food', 'culture'], blurb: 'Neon nights, quiet shrines and the world’s best food scene.', wiki: 'Tokyo' },
  { slug: 'seoul', name: 'Seoul', countryCode: 'KR', region: 'Seoul', lat: 37.5665, lng: 126.978, timezone: 'Asia/Seoul', styles: ['city', 'food', 'culture'], blurb: 'Palaces, street food and K-culture.', wiki: 'Seoul' },
  { slug: 'bangkok', name: 'Bangkok', countryCode: 'TH', region: 'Bangkok', lat: 13.7563, lng: 100.5018, timezone: 'Asia/Bangkok', styles: ['city', 'food', 'budget'], blurb: 'Golden temples, floating markets and night food.', wiki: 'Bangkok' },
  { slug: 'chiang-mai', name: 'Chiang Mai', countryCode: 'TH', region: 'Northern Thailand', lat: 18.7883, lng: 98.9853, timezone: 'Asia/Bangkok', styles: ['culture', 'nature', 'backpacking'], blurb: 'Old-city temples, mountains and cooking classes.', wiki: 'Chiang Mai' },
  { slug: 'ubud', name: 'Ubud, Bali', countryCode: 'ID', region: 'Bali', lat: -8.5069, lng: 115.2625, timezone: 'Asia/Makassar', styles: ['relaxation', 'nature', 'culture'], blurb: 'Rice terraces, yoga and Balinese ceremonies.', wiki: 'Ubud' },
  { slug: 'hanoi', name: 'Hanoi', countryCode: 'VN', region: 'Red River Delta', lat: 21.0278, lng: 105.8342, timezone: 'Asia/Ho_Chi_Minh', styles: ['food', 'culture', 'budget'], blurb: 'Old Quarter lanes, pho and egg coffee.', wiki: 'Hanoi' },
  { slug: 'siem-reap', name: 'Siem Reap', countryCode: 'KH', region: 'Siem Reap', lat: 13.3633, lng: 103.8564, timezone: 'Asia/Phnom_Penh', styles: ['culture', 'adventure', 'backpacking'], blurb: 'Sunrise at Angkor Wat and jungle temples.', wiki: 'Siem Reap' },
  { slug: 'kuala-lumpur', name: 'Kuala Lumpur', countryCode: 'MY', region: 'Federal Territory', lat: 3.139, lng: 101.6869, timezone: 'Asia/Kuala_Lumpur', styles: ['city', 'food', 'budget'], blurb: 'Twin towers, hawker stalls and Batu Caves.', wiki: 'Kuala Lumpur' },
  { slug: 'singapore', name: 'Singapore', countryCode: 'SG', region: 'Singapore', lat: 1.3521, lng: 103.8198, timezone: 'Asia/Singapore', styles: ['city', 'food', 'luxury'], blurb: 'Garden city with legendary hawker centres.', wiki: 'Singapore' },

  // Middle East and Africa
  { slug: 'istanbul', name: 'Istanbul', countryCode: 'TR', region: 'Marmara', lat: 41.0082, lng: 28.9784, timezone: 'Europe/Istanbul', styles: ['culture', 'food', 'city'], blurb: 'Where Europe meets Asia across the Bosphorus.', wiki: 'Istanbul' },
  { slug: 'cappadocia', name: 'Cappadocia', countryCode: 'TR', region: 'Central Anatolia', lat: 38.6431, lng: 34.8289, timezone: 'Europe/Istanbul', styles: ['adventure', 'nature', 'luxury'], blurb: 'Fairy chimneys and hot-air balloons at dawn.', wiki: 'Cappadocia' },
  { slug: 'dubai', name: 'Dubai', countryCode: 'AE', region: 'Dubai', lat: 25.2048, lng: 55.2708, timezone: 'Asia/Dubai', styles: ['luxury', 'city'], blurb: 'Skyscrapers, desert safaris and gold souks.', wiki: 'Dubai' },
  { slug: 'marrakesh', name: 'Marrakesh', countryCode: 'MA', region: 'Marrakesh-Safi', lat: 31.6295, lng: -7.9811, timezone: 'Africa/Casablanca', styles: ['culture', 'food', 'adventure'], blurb: 'Souks, riads and the buzz of Jemaa el-Fnaa.', wiki: 'Marrakesh' },
  { slug: 'cairo', name: 'Cairo', countryCode: 'EG', region: 'Cairo', lat: 30.0444, lng: 31.2357, timezone: 'Africa/Cairo', styles: ['culture', 'city'], blurb: 'The pyramids of Giza and the river Nile.', wiki: 'Cairo' },
  { slug: 'cape-town', name: 'Cape Town', countryCode: 'ZA', region: 'Western Cape', lat: -33.9249, lng: 18.4241, timezone: 'Africa/Johannesburg', styles: ['nature', 'road-trip', 'food'], blurb: 'Table Mountain, penguins and winelands.', wiki: 'Cape Town' },
  { slug: 'zanzibar', name: 'Zanzibar', countryCode: 'TZ', region: 'Zanzibar', lat: -6.1659, lng: 39.2026, timezone: 'Africa/Dar_es_Salaam', styles: ['relaxation', 'culture'], blurb: 'Spice islands, Stone Town and white sand.', wiki: 'Zanzibar' },

  // Europe
  { slug: 'paris', name: 'Paris', countryCode: 'FR', region: 'Île-de-France', lat: 48.8566, lng: 2.3522, timezone: 'Europe/Paris', styles: ['city', 'culture', 'food'], blurb: 'Cafés, museums and evening walks along the Seine.', wiki: 'Paris' },
  { slug: 'rome', name: 'Rome', countryCode: 'IT', region: 'Lazio', lat: 41.9028, lng: 12.4964, timezone: 'Europe/Rome', styles: ['culture', 'food', 'city'], blurb: 'Ancient ruins, piazzas and perfect pasta.', wiki: 'Rome' },
  { slug: 'barcelona', name: 'Barcelona', countryCode: 'ES', region: 'Catalonia', lat: 41.3874, lng: 2.1686, timezone: 'Europe/Madrid', styles: ['city', 'food', 'relaxation'], blurb: 'Gaudí, tapas and the beach in one city.', wiki: 'Barcelona' },
  { slug: 'lisbon', name: 'Lisbon', countryCode: 'PT', region: 'Lisbon', lat: 38.7223, lng: -9.1393, timezone: 'Europe/Lisbon', styles: ['city', 'food', 'budget'], blurb: 'Trams, tiles and pastéis de nata.', wiki: 'Lisbon' },
  { slug: 'prague', name: 'Prague', countryCode: 'CZ', region: 'Bohemia', lat: 50.0755, lng: 14.4378, timezone: 'Europe/Prague', styles: ['culture', 'city', 'budget'], blurb: 'A fairy-tale old town and castle views.', wiki: 'Prague' },
  { slug: 'santorini', name: 'Santorini', countryCode: 'GR', region: 'South Aegean', lat: 36.3932, lng: 25.4615, timezone: 'Europe/Athens', styles: ['relaxation', 'luxury'], blurb: 'White villages above a volcanic caldera.', wiki: 'Santorini' },
  { slug: 'interlaken', name: 'Interlaken', countryCode: 'CH', region: 'Bern', lat: 46.6863, lng: 7.8632, timezone: 'Europe/Zurich', styles: ['adventure', 'nature', 'luxury'], blurb: 'Alpine lakes, glaciers and adventure sports.', wiki: 'Interlaken' },
  { slug: 'edinburgh', name: 'Edinburgh', countryCode: 'GB', region: 'Scotland', lat: 55.9533, lng: -3.1883, timezone: 'Europe/London', styles: ['culture', 'city'], blurb: 'A castle on a volcano and cosy old pubs.', wiki: 'Edinburgh' },
  { slug: 'reykjavik', name: 'Reykjavík', countryCode: 'IS', region: 'Capital Region', lat: 64.1466, lng: -21.9426, timezone: 'Atlantic/Reykjavik', styles: ['nature', 'road-trip', 'adventure'], blurb: 'Northern lights, geysers and the Ring Road.', wiki: 'Reykjavík' },

  // Americas and Oceania
  { slug: 'new-york', name: 'New York City', countryCode: 'US', region: 'New York', lat: 40.7128, lng: -74.006, timezone: 'America/New_York', styles: ['city', 'food', 'culture'], blurb: 'Broadway, bagels and the skyline.', wiki: 'New York City' },
  { slug: 'banff', name: 'Banff', countryCode: 'CA', region: 'Alberta', lat: 51.1784, lng: -115.5708, timezone: 'America/Edmonton', styles: ['nature', 'road-trip', 'adventure'], blurb: 'Turquoise lakes in the Canadian Rockies.', wiki: 'Banff, Alberta' },
  { slug: 'cusco', name: 'Cusco', countryCode: 'PE', region: 'Cusco', lat: -13.532, lng: -71.9675, timezone: 'America/Lima', styles: ['adventure', 'culture', 'backpacking'], blurb: 'Inca capital and the trail to Machu Picchu.', wiki: 'Cusco' },
  { slug: 'rio', name: 'Rio de Janeiro', countryCode: 'BR', region: 'Rio de Janeiro', lat: -22.9068, lng: -43.1729, timezone: 'America/Sao_Paulo', styles: ['city', 'relaxation', 'nature'], blurb: 'Beaches, samba and Sugarloaf Mountain.', wiki: 'Rio de Janeiro' },
  { slug: 'queenstown', name: 'Queenstown', countryCode: 'NZ', region: 'Otago', lat: -45.0312, lng: 168.6626, timezone: 'Pacific/Auckland', styles: ['adventure', 'nature', 'road-trip'], blurb: 'The adventure capital of the world.', wiki: 'Queenstown, New Zealand' },
  { slug: 'sydney', name: 'Sydney', countryCode: 'AU', region: 'New South Wales', lat: -33.8688, lng: 151.2093, timezone: 'Australia/Sydney', styles: ['city', 'relaxation', 'food'], blurb: 'Harbour views, Bondi and the Opera House.', wiki: 'Sydney' },
];

export function findDestination(slug: string) {
  return DESTINATIONS.find((d) => d.slug === slug);
}
