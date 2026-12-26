#!/bin/bash
set -e

pnpm version $1 --allow-same-version --no-git-checks --no-git-tag-version --sign-git-tag

pnpm test
pnpm build
pnpm pack

pnpm publish --access public --registry https://registry.npmjs.org/ --tag latest --no-git-checks
