import type { TerraformsAttribute, TerraformsMetadata } from '../onchain/terraformsClient.js';

const traitAliases: Record<string, Array<string>> = {
  zone: ['zone', 'color scheme', 'color-scheme'],
  biome: ['biome', 'characterset', 'character set', 'character-set'],
  chroma: ['chroma'],
  resourceName: ['???', 'resource', 'resource name', 'resource-name', 'resourcename'],
};

export interface TerraformsTraitSnapshot {
  zone?: string;
  biome?: string;
  chroma?: string;
  resourceName?: string;
  attributes: TerraformsAttribute[];
}

export function parseTerraformsTraits(metadata: TerraformsMetadata): TerraformsTraitSnapshot {
  const attributes = metadata.attributes ?? [];
  const lookup = createAttributeLookup(attributes);

  return {
    zone: lookup('zone'),
    biome: lookup('biome'),
    chroma: lookup('chroma'),
    resourceName: lookup('resourceName'),
    attributes,
  };
}

function createAttributeLookup(attributes: TerraformsAttribute[]) {
  const normalised = attributes.map(({ trait_type, value }) => ({
    trait: trait_type?.toLowerCase().trim(),
    value: typeof value === 'string' ? value : String(value),
  }));

  return (key: keyof typeof traitAliases): string | undefined => {
    const candidates = traitAliases[key];
    for (const candidate of candidates) {
      const hit = normalised.find((attr) => attr.trait === candidate);
      if (hit) return hit.value;
    }
    return undefined;
  };
}
