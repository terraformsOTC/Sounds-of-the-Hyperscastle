import zoneMappingsJson from './zoneMappings.json';

export interface ZoneMapping {
  inspiration?: string;
  keyFamily?: string;
  tempoModifier?: number;
  mood?: 'bright' | 'neutral' | 'dark' | 'mystic';
  voicePreference?: string;
  notes?: string;
}

export const zoneMappings: Record<string, ZoneMapping> = zoneMappingsJson as Record<string, ZoneMapping>;

export function getZoneMapping(zoneName?: string): ZoneMapping | null {
  if (!zoneName) return null;
  const normalized = zoneName.toLowerCase().trim();
  return zoneMappings[normalized] ?? null;
}

