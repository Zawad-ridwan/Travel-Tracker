import { describe, expect, it } from 'vitest';
import { pickVoice, platformOf, translateLink, voiceHelp } from './voices';

const VOICES = [
  { name: 'Microsoft Ravi - English (India)', lang: 'en-IN' },
  { name: 'Microsoft Tanishaa Online (Natural) - Bengali (India)', lang: 'bn-IN' },
  { name: 'Microsoft Nabanita Online (Natural) - Bangla (Bangladesh)', lang: 'bn-BD' },
  { name: 'Hindi basic', lang: 'hi_IN' },
];

describe('voices', () => {
  it('picks the same country first, then the same language', () => {
    expect(pickVoice(VOICES, 'bn-BD')?.name).toContain('Nabanita');
    expect(pickVoice(VOICES.slice(0, 2), 'bn-BD')?.name).toContain('Tanishaa');
    expect(pickVoice(VOICES, 'hi-IN')?.name).toBe('Hindi basic');
    expect(pickVoice(VOICES, 'ne-NP')).toBeNull();
  });

  it('links to Google Translate with the right language', () => {
    expect(translateLink('ধন্যবাদ', 'bn-BD')).toContain('sl=bn');
    expect(translateLink('谢谢', 'zh-CN')).toContain('sl=zh-CN');
  });

  it('suggests fixes that fit the device', () => {
    const android = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/129 Mobile Safari/537.36';
    const chromeWindows = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/129 Safari/537.36';
    const edge = `${chromeWindows} Edg/129.0`;
    expect(platformOf(android)).toBe('android');
    expect(voiceHelp(android, 'Bengali')[0]).toMatch(/Install voice data → Bengali/);
    expect(voiceHelp(chromeWindows, 'Bengali')[0]).toMatch(/Microsoft Edge/);
    expect(voiceHelp(edge, 'Bengali').join(' ')).not.toMatch(/Microsoft Edge/);
    expect(voiceHelp(edge, 'Bengali').at(-1)).toMatch(/Google Translate/);
  });
});
