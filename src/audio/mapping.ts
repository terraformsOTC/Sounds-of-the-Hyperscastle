import type { TerraformsTraitSnapshot } from '../lib/traits.js';
import { getZoneMapping } from './config/zoneMappings.js';

export type OscillatorKind = 'sine' | 'triangle' | 'square' | 'sawtooth' | 'fm' | 'noise';

export interface VoicePreset {
  id: string;
  label: string;
  oscillator: OscillatorKind;
  harmonics: 'pure' | 'odd' | 'rich' | 'noise';
  envelope: {
    attack: number;
    decay: number;
    sustain: number;
    release: number;
  };
  arpeggio: number[];
}

export interface KeyFamily {
  id: string;
  name: string;
  scale: number[];
  mood: 'bright' | 'neutral' | 'dark' | 'mystic';
}

export interface TempoProfile {
  id: string;
  label: string;
  bpm: number;
  swing: number;
  density: 'sparse' | 'medium' | 'dense' | 'hectic' | 'chaotic';
}

export interface ParcelAudioProfile {
  voice: VoicePreset;
  key: KeyFamily;
  tempo: TempoProfile;
  zoneMapping?: {
    inspiration?: string;
    notes?: string;
  };
}

const VOICE_PRESETS: VoicePreset[] = [
  {
    id: 'glyph-xylophone',
    label: 'Glyph Xylophone',
    oscillator: 'triangle',
    harmonics: 'odd',
    envelope: { attack: 0.02, decay: 0.35, sustain: 0.2, release: 0.7 },
    arpeggio: [0, 5, 7, 12],
  },
  {
    id: 'ascii-marimba',
    label: 'ASCII Marimba',
    oscillator: 'sine',
    harmonics: 'pure',
    envelope: { attack: 0.01, decay: 0.55, sustain: 0.35, release: 1.0 },
    arpeggio: [0, 3, 7, 10],
  },
  {
    id: 'perlin-pad',
    label: 'Perlin Pad',
    oscillator: 'fm',
    harmonics: 'rich',
    envelope: { attack: 0.6, decay: 1.5, sustain: 0.8, release: 3.5 },
    arpeggio: [0, 2, 5, 9],
  },
  {
    id: 'dream-drum-machine',
    label: 'Dream Drum Machine',
    oscillator: 'noise',
    harmonics: 'noise',
    envelope: { attack: 0.005, decay: 0.25, sustain: 0.15, release: 0.4 },
    arpeggio: [0],
  },
  {
    id: 'signal-polysynth',
    label: 'Signal Polysynth',
    oscillator: 'sawtooth',
    harmonics: 'rich',
    envelope: { attack: 0.04, decay: 0.4, sustain: 0.5, release: 1.1 },
    arpeggio: [0, 7, 12, 19],
  },
];

const KEY_FAMILIES: KeyFamily[] = [
  { id: 'ionian', name: 'Ionian', scale: [0, 2, 4, 5, 7, 9, 11], mood: 'bright' },
  { id: 'lydian', name: 'Lydian', scale: [0, 2, 4, 6, 7, 9, 11], mood: 'bright' },
  { id: 'dorian', name: 'Dorian', scale: [0, 2, 3, 5, 7, 9, 10], mood: 'neutral' },
  { id: 'mixolydian', name: 'Mixolydian', scale: [0, 2, 4, 5, 7, 9, 10], mood: 'neutral' },
  { id: 'aeolian', name: 'Aeolian', scale: [0, 2, 3, 5, 7, 8, 10], mood: 'dark' },
  { id: 'phrygian', name: 'Phrygian', scale: [0, 1, 3, 5, 7, 8, 10], mood: 'dark' },
  { id: 'whole-tone', name: 'Whole Tone', scale: [0, 2, 4, 6, 8, 10], mood: 'mystic' },
];

const TEMPO_PROFILES: TempoProfile[] = [
  { id: 'flow', label: 'Flow Ambient', bpm: 58, swing: 0.02, density: 'medium' },
  { id: 'drift', label: 'Drift Pulse', bpm: 82, swing: 0.05, density: 'medium' },
  { id: 'stride', label: 'Stride Groove', bpm: 108, swing: 0.08, density: 'medium' },
  { id: 'surge', label: 'Surge Drive', bpm: 138, swing: 0.12, density: 'dense' },
  { id: 'hyper', label: 'Hyper Burst', bpm: 184, swing: 0.16, density: 'dense' },
  { id: 'plague', label: 'Plague Chaos', bpm: 120, swing: 0.5, density: 'chaotic' },
];

const CHROMA_OVERRIDES: Record<string, TempoProfile> = {
  flow: TEMPO_PROFILES[0],
  ambient: TEMPO_PROFILES[0],
  calm: TEMPO_PROFILES[1],
  river: TEMPO_PROFILES[1],
  default: TEMPO_PROFILES[2],
  quick: TEMPO_PROFILES[3],
  rapid: TEMPO_PROFILES[3],
  hyper: TEMPO_PROFILES[4],
  ultrahyper: TEMPO_PROFILES[4],
  plague: TEMPO_PROFILES[5],
};

const BIOME_OVERRIDES: Record<string, VoicePreset> = {
  glyphic: VOICE_PRESETS[0],
  ascii: VOICE_PRESETS[1],
  perlin: VOICE_PRESETS[2],
  dream: VOICE_PRESETS[3],
  signal: VOICE_PRESETS[4],
};

const ZONE_KEY_OVERRIDES: Record<string, KeyFamily> = {
  desert: KEY_FAMILIES[3],
  ocean: KEY_FAMILIES[0],
  tundra: KEY_FAMILIES[4],
  magma: KEY_FAMILIES[6],
  aurora: KEY_FAMILIES[1],
};

export function buildParcelAudioProfile(traits: TerraformsTraitSnapshot): ParcelAudioProfile {
  const zoneMapping = getZoneMapping(traits.zone);
  const baseTempo = mapChromaToTempo(traits.chroma);
  const baseVoice = mapBiomeToVoice(traits.biome);
  const baseKey = mapZoneToKey(traits.zone, zoneMapping);

  // Apply custom zone mappings
  let finalVoice = baseVoice;
  if (zoneMapping?.voicePreference) {
    const preferred = VOICE_PRESETS.find((v) => v.id === zoneMapping.voicePreference);
    if (preferred) finalVoice = preferred;
  }

  let finalTempo = baseTempo;
  if (zoneMapping?.tempoModifier !== undefined) {
    finalTempo = {
      ...baseTempo,
      bpm: Math.max(40, Math.min(200, baseTempo.bpm + zoneMapping.tempoModifier)),
    };
  }

  return {
    voice: finalVoice,
    key: baseKey,
    tempo: finalTempo,
    zoneMapping: zoneMapping
      ? {
          inspiration: zoneMapping.inspiration,
          notes: zoneMapping.notes,
        }
      : undefined,
  };
}

export function mapBiomeToVoice(biome?: string): VoicePreset {
  const preset = pickFromLookup(biome, BIOME_OVERRIDES, VOICE_PRESETS);
  return preset;
}

export function mapZoneToKey(zone?: string, customMapping?: { keyFamily?: string } | null): KeyFamily {
  // Check custom mapping first
  if (customMapping?.keyFamily) {
    const customKey = KEY_FAMILIES.find((k) => k.id === customMapping.keyFamily);
    if (customKey) return customKey;
  }

  // Fall back to deterministic mapping
  const keyFamily = pickFromLookup(zone, ZONE_KEY_OVERRIDES, KEY_FAMILIES);
  return keyFamily;
}

export function mapChromaToTempo(chroma?: string): TempoProfile {
  const profile = pickFromLookup(chroma, CHROMA_OVERRIDES, TEMPO_PROFILES);
  return profile;
}

function pickFromLookup<T>(
  value: string | undefined,
  overrides: Record<string, T>,
  collection: T[],
): T {
  if (!value) return collection[0];
  const normalised = value.toLowerCase().trim();
  const exact = overrides[normalised];
  if (exact) return exact;
  const index = mod(hash(normalised), collection.length);
  return collection[index];
}

function hash(value: string): number {
  let h = 0;
  for (let i = 0; i < value.length; i += 1) {
    h = Math.imul(31, h) + value.charCodeAt(i);
    h |= 0; // keep 32-bit
  }
  return h;
}

function mod(value: number, modulus: number): number {
  const result = value % modulus;
  return result < 0 ? result + modulus : result;
}
