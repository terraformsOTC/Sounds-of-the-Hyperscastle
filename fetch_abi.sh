#!/bin/bash
set -euo pipefail
api="https://api.etherscan.io/v2/api"
key="XD6U1YNG31N6UNIFVZQIJS6BTAQ5UMQN6J"
chainid=1
while read -r name address; do
  [ -z "$name" ] && continue
  [ -z "$address" ] && continue
  echo "Fetching $name ($address)"
  resp=$(curl -s "$api?chain=ethereum&chainid=$chainid&module=contract&action=getabi&address=$address&apikey=$key")
  status=$(echo "$resp" | jq -r '.status // .result.status')
  if [ "$status" != "1" ]; then
    echo "Failed to fetch $name: $resp"
    continue
  fi
  abi=$(echo "$resp" | jq -r '.result')
  echo "$abi" | jq '.' > contracts/abis/${name}.json
  echo "Saved contracts/abis/${name}.json"
done <<'ADDRESSES'
Terraforms 0x4E1f41613c9084FdB9E34E11fAE9412427480e56
TerraformsAdmin 0xA5aFC9fE76a28fB12C60954Ed6e2e5f8ceF64Ff2
TerraformsDreaming 0x49957Ca2F1E314c2cf70701816bf6283b7215811
TerraformsPlacements 0xC9e417B7e67E387026161E50875D512f29630D7B
TerraformsSVG 0x49957Ca2F1E314c2cf70701816bf6283b7215811
TerraformsCharacters 0xC9e417B7e67E387026161E50875D512f29630D7B
TerraformsZones 0x1BAa1a790De69893b48932a151ef9bdB914bFBAe
TerraformsAugmentations 0x2521bEb44D433A5B916Ad9d5aB51B98378870072
PerlinNoise 0x53B811757fC725aB3556Bc00237D9bBcF2c0DfDE
TerraformsData_v1 0xEF274e6b0cdE493D411E96A79451b7dd80b8c748
TerraformsTokenURI_v1 0xc62811036aBcb606E8cb21bd61865c4C22F1A8aF
TerraformsSVG_v1 0xb23EefD968A796285C1F7208d244ecc3d6490DE1
TerraformsHelpers_v1 0xc993Aa5C7f66b679981517ab6DcD0BF68dCF8675
TerraformsData_v2 0xEFf6c0A4E8FFD74bb53a8ca65C68a30BA85E6c2D
TerraformsTokenURI_v2 0x0CE833EE4d97CEDc22bBf3B85c04b1fd9Ac5AbDd
TerraformsBeacon_v2 0x08C57779C239409e8244916eF1471241556444b8
TerraformsSVG_v2 0x14863e732017e030a6e4E1667941d09a7553F632
TerraformsHelpers_v2 0x95dbffA83B523512e1AF1a127b2388D302130F9e
ADDRESSES
