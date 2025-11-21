# Zone Audio Mappings

This directory contains custom mappings that associate Terraforms zones with musical characteristics inspired by pop culture references.

## Adding Zone Mappings

Edit `zoneMappings.json` to add or modify zone associations. Each zone can specify:

- **`inspiration`**: A description of the pop culture reference (e.g., "Radiohead - Kid A")
- **`keyFamily`**: Override the key/scale (options: `ionian`, `lydian`, `dorian`, `mixolydian`, `aeolian`, `phrygian`, `whole-tone`)
- **`tempoModifier`**: Adjust BPM relative to the chroma-based tempo (e.g., `-15` to slow down, `+20` to speed up)
- **`mood`**: Overall mood (`bright`, `neutral`, `dark`, `mystic`)
- **`voicePreference`**: Preferred instrument preset (options: `glyph-xylophone`, `ascii-marimba`, `perlin-pad`, `dream-drum-machine`, `signal-polysynth`)
- **`notes`**: Any additional notes about the musical style

## Example

```json
{
  "hypermage": {
    "inspiration": "Radiohead - Kid A",
    "keyFamily": "aeolian",
    "tempoModifier": -15,
    "mood": "dark",
    "voicePreference": "perlin-pad",
    "notes": "Ambient, textural, experimental electronic"
  },
  "anotherzone": {
    "inspiration": "Your reference here",
    "keyFamily": "phrygian",
    "tempoModifier": 10,
    "voicePreference": "signal-polysynth"
  }
}
```

## How It Works

1. When a parcel's zone matches a key in this file, the custom mapping takes precedence
2. If a field is not specified, the system falls back to deterministic hash-based selection
3. `tempoModifier` adjusts the base tempo (from chroma) by the specified BPM amount
4. `voicePreference` overrides the biome-based voice selection if the specified preset exists

Zone names are matched case-insensitively after normalization.

