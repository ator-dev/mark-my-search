#!/bin/sh
set -eu

platform="$1"

cp --remove-destination "platform/$platform/manifest.json" .
printf "Installed manifest for platform '%s'.\n" "$platform"
