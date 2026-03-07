#!/bin/sh
# Remove node_modules and other ignored dirs from git tracking, then re-add.
# Run from repo root: sh scripts/clean-git-for-push.sh

set -e
cd "$(dirname "$0")/.."

echo "Removing node_modules, .next, dist from git index (files stay on disk)..."
git rm -r --cached ai-slop/node_modules 2>/dev/null || true
git rm -r --cached ai-slop/.next 2>/dev/null || true
git rm -r --cached ai-slop-extension/node_modules 2>/dev/null || true
git rm -r --cached ai-slop-extension/dist 2>/dev/null || true
git rm -r --cached ai-slop-detector/node_modules 2>/dev/null || true
git rm -r --cached ai-slop-detector/dist 2>/dev/null || true

echo "Re-adding only tracked files (respecting .gitignore)..."
git add .

echo "Done. Run git status to confirm, then:"
echo "  git commit -m \"Initial commit: detector, web app, Chrome extension\""
echo "  git branch -M main"
echo "  git remote add origin https://github.com/YOUR_USERNAME/ai-slop.git"
echo "  git push -u origin main"
