import { TerraformsClient } from '../src/onchain/terraformsClient.js';

const tokenId = BigInt(process.argv[2] ?? '1');

const client = new TerraformsClient({ tokenUriVersion: 'core' });

client
  .getMetadata(tokenId)
  .then((metadata) => {
    console.log(JSON.stringify(metadata, null, 2));
  })
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });
