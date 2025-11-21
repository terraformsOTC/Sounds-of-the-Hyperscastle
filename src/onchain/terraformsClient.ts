import { createPublicClient, http, type Address } from 'viem';
import { mainnet } from 'viem/chains';
import type { Abi } from 'abitype';

import {
  TerraformsAbi,
  TerraformsTokenURIV1Abi,
  TerraformsTokenURIV2Abi,
} from '../bindings/index.js';

export type AnimationParameters = {
  activation: number; // uint8 enum
  classesAnimated: bigint;
  duration: bigint;
  durationInc: bigint;
  delay: bigint;
  delayInc: bigint;
  bgDuration: bigint;
  bgDelay: bigint;
  easing: string;
  altColors: readonly [string, string];
};
import { mainnetContracts } from '../config/addresses.js';

const DEFAULT_RPC = resolveDefaultRpcUrl();

type TokenUriVersion = 'core' | 'v1' | 'v2';

export type TerraformsAttribute = {
  trait_type: string;
  value: string | number;
};

export type TerraformsMetadata = {
  name: string;
  description: string;
  image: string;
  animation_url?: string;
  attributes?: TerraformsAttribute[];
  [key: string]: unknown;
};

export interface TerraformsClientConfig {
  rpcUrl?: string;
  tokenUriVersion?: TokenUriVersion;
}

const tokenUriTargets: Record<TokenUriVersion, { address: Address; abi: Abi }> = {
  core: {
    address: mainnetContracts.terraforms as Address,
    abi: TerraformsAbi,
  },
  v1: {
    address: mainnetContracts.terraformsTokenUriV1 as Address,
    abi: TerraformsTokenURIV1Abi,
  },
  v2: {
    address: mainnetContracts.terraformsTokenUriV2 as Address,
    abi: TerraformsTokenURIV2Abi,
  },
};

export class TerraformsClient {
  private readonly client;
  private readonly config: TerraformsClientConfig;

  constructor(config: TerraformsClientConfig = {}) {
    this.config = config;
    this.client = createPublicClient({
      chain: mainnet,
      transport: http(this.config.rpcUrl ?? DEFAULT_RPC),
    });
  }

  async getTokenUri(tokenId: bigint | number): Promise<string> {
    const { address, abi } = tokenUriTargets[this.config.tokenUriVersion ?? 'core'];
    return this.client.readContract({
      address,
      abi,
      functionName: 'tokenURI',
      args: [BigInt(tokenId)],
    }) as Promise<string>;
  }

  async getMetadata(tokenId: bigint | number): Promise<TerraformsMetadata> {
    const tokenUri = await this.getTokenUri(tokenId);
    const json = decodeTokenUri(tokenUri);
    return json;
  }

  async getAttributes(tokenId: bigint | number): Promise<TerraformsAttribute[]> {
    const metadata = await this.getMetadata(tokenId);
    return metadata.attributes ?? [];
  }

  async getAnimationParameters(tokenId: bigint | number): Promise<AnimationParameters | null> {
    try {
      // Get placement from tokenId
      const placement = await this.client.readContract({
        address: mainnetContracts.terraforms as Address,
        abi: TerraformsAbi,
        functionName: 'tokenToPlacement',
        args: [BigInt(tokenId)],
      }) as bigint;

      // Get current seed
      const seed = await this.client.readContract({
        address: mainnetContracts.terraforms as Address,
        abi: TerraformsAbi,
        functionName: 'seed',
        args: [],
      }) as bigint;

      // Try v2 first, fall back to v1
      let animParams: AnimationParameters;
      try {
        const result = await this.client.readContract({
          address: mainnetContracts.terraformsTokenUriV2 as Address,
          abi: TerraformsTokenURIV2Abi,
          functionName: 'animationParameters',
          args: [placement, seed],
        }) as AnimationParameters;
        animParams = result;
      } catch {
        // Fall back to v1
        const result = await this.client.readContract({
          address: mainnetContracts.terraformsTokenUriV1 as Address,
          abi: TerraformsTokenURIV1Abi,
          functionName: 'animationParameters',
          args: [placement, seed],
        }) as AnimationParameters;
        animParams = result;
      }

      return animParams;
    } catch (error) {
      console.warn('Failed to fetch animation parameters:', error);
      return null;
    }
  }
}

export function decodeTokenUri(tokenUri: string): TerraformsMetadata {
  if (!tokenUri.startsWith('data:')) {
    throw new Error('Unexpected tokenURI format (missing data URI prefix)');
  }

  const [, payload = ''] = tokenUri.split(',');
  const json = decodeBase64(payload);
  return JSON.parse(json);
}

function decodeBase64(payload: string): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(payload, 'base64').toString('utf8');
  }

  if (typeof globalThis.atob === 'function') {
    const binary = globalThis.atob(payload);
    const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
    return new TextDecoder().decode(bytes);
  }

  throw new Error('No base64 decoder available in this environment');
}

function resolveDefaultRpcUrl(): string {
  const nodeEnv =
    typeof process !== 'undefined' && typeof process.env?.ETH_RPC_URL === 'string'
      ? process.env.ETH_RPC_URL
      : undefined;

  const viteEnv =
    typeof import.meta !== 'undefined' && (import.meta as any)?.env?.VITE_ETH_RPC_URL
      ? (import.meta as any).env.VITE_ETH_RPC_URL
      : undefined;

  const globalEnv =
    typeof globalThis !== 'undefined' &&
    typeof (globalThis as { ETH_RPC_URL?: string | undefined }).ETH_RPC_URL === 'string'
      ? (globalThis as { ETH_RPC_URL?: string }).ETH_RPC_URL
      : undefined;

  return nodeEnv ?? viteEnv ?? globalEnv ?? 'https://eth.llamarpc.com';
}
