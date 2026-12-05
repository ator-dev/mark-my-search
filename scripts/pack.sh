#!/bin/sh
set -eu

platform="$1"

scripts/install-manifest.sh "$platform"

mkdir --parents pack
rm --force "pack/mark_my_search-$platform.zip"
printf "Pack artefacts for %s platform cleaned. Packing with zip…\n" "$platform"

zip --recurse-paths "pack/mark_my_search-$platform.zip" dist/ icons/ pages/ lib/ manifest.json
printf "Packed for %s platform.\n" "$platform"
