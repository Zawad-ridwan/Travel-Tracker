import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Moon,
  Sun,
  type LucideIcon,
} from 'lucide-react';

/** WMO weather codes (used by Open-Meteo) in plain words, with an icon. */
export function describeWeather(code: number, isDay = true): { label: string; icon: LucideIcon } {
  if (code === 0) return { label: 'Clear sky', icon: isDay ? Sun : Moon };
  if (code === 1) return { label: 'Mostly clear', icon: isDay ? Sun : Moon };
  if (code === 2) return { label: 'Partly cloudy', icon: isDay ? CloudSun : CloudMoon };
  if (code === 3) return { label: 'Overcast', icon: Cloud };
  if (code === 45 || code === 48) return { label: 'Fog', icon: CloudFog };
  if (code >= 51 && code <= 57) return { label: 'Drizzle', icon: CloudDrizzle };
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) {
    return { label: code === 65 || code === 82 ? 'Heavy rain' : 'Rain', icon: CloudRain };
  }
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return { label: 'Snow', icon: CloudSnow };
  if (code >= 95) return { label: 'Thunderstorm', icon: CloudLightning };
  return { label: 'Changeable', icon: Cloud };
}

/** A friendly packing hint from the next few days of weather. */
export function weatherTip(days: { max: number; min: number; rainChance: number | null; code: number }[]) {
  const next = days.slice(0, 3);
  if (next.length === 0) return '';
  if (next.some((d) => (d.rainChance ?? 0) >= 60 || d.code >= 61)) return 'Rain is likely: pack an umbrella.';
  if (next.some((d) => d.max >= 32)) return 'Hot days ahead: stay hydrated and use sunscreen.';
  if (next.some((d) => d.min <= 5)) return 'Cold nights: bring a warm layer.';
  return 'Pleasant weather ahead.';
}
