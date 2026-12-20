#!/usr/bin/env bash
# Publish the site/ folder to the gh-pages branch (GitHub Pages).
set -euo pipefail
cd "$(dirname "$0")"
git push origin "$(git subtree split --prefix site HEAD)":refs/heads/gh-pages --force
