#!/bin/bash
set -e

pnpm version $1 --allow-same-version --recursive

pnpm test
pnpm build
pnpm pack

# pnpm publish --access public
pnpm publish --registry https://npm.pkg.github.com
