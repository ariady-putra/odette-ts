#!/bin/bash
set -e

pnpm version $1 --allow-same-version --recursive --registry https://registry.npmjs.org/
pnpm test
pnpm build
pnpm pack
pnpm publish --access public
