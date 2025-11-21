import { TerraformsClient, type TerraformsMetadata, type AnimationParameters } from './terraformsClient.js';
import { parseTerraformsTraits } from '../lib/traits.js';
import { buildParcelAudioProfile, type ParcelAudioProfile } from '../audio/mapping.js';

export interface ParcelProfileResult {
  tokenId: bigint;
  metadata: TerraformsMetadata;
  traits: ReturnType<typeof parseTerraformsTraits>;
  audio: ParcelAudioProfile;
  animationParams?: AnimationParameters | null;
}

const defaultClient = new TerraformsClient({ tokenUriVersion: 'core' });

export async function getParcelProfile(tokenId: bigint | number): Promise<ParcelProfileResult> {
  const id = BigInt(tokenId);
  const [metadata, animationParams] = await Promise.all([
    defaultClient.getMetadata(id),
    defaultClient.getAnimationParameters(id),
  ]);
  const traits = parseTerraformsTraits(metadata);
  const audio = buildParcelAudioProfile(traits);
  return { tokenId: id, metadata, traits, audio, animationParams };
}
