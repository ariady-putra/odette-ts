#!/bin/bash
set -e

pnpm version $1 --allow-same-version --recursive

pnpm test
pnpm build
pnpm pack

pnpm logout
pnpm login

pnpm publish --access public --registry https://registry.npmjs.org/
