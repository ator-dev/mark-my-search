#!/bin/sh
set -eu

rm --force --recursive dist
printf "Compilation artefacts cleaned. Compiling with tsc…\n"

npx tsc --project tsconfig.json
printf "Compilation finished.\n"
