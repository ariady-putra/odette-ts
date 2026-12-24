#!/bin/bash
set -e

VERSION=$(pnpm pkg get version)
pnpm unpublish @melissa-s11n/odette@$VERSION --force --registry https://npm.pkg.github.com
