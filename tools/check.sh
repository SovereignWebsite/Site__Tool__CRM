#!/usr/bin/env bash
# Run every check the deploy runs (.github/workflows/pages.yml), here, before you push:
# build, link previews (share-check), quality, HTML validity and accessibility (axe-core).
#   bash tools/check.sh          all checks
#   bash tools/check.sh --fast   skip accessibility (no browser)
# Every new page needs its 14 Open Graph and Twitter tags (copy the <head> of an existing page), or share-check fails.
# Seeded by SovereignWebsite__IaC. Uses the Playwright Chromium already in the container when there is one.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
wf=.github/workflows/pages.yml
grep -q "SWS_GATE: '1'" "$wf" && export SWS_GATE=1
grep -q "SWS_OWN_SITE: '1'" "$wf" && export SWS_OWN_SITE=1
step() { printf '\n== %s\n' "$1"; }
# The generated pages (/admin/, /join/, /articles/, /team/ and site/data/*.json) are built the way pages.yml builds them,
# with crm/scripts/build-admin.mjs over site/, but in a temporary copy (offline: no API calls, no clones), so nothing
# generated is committed and check.sh checks what deploys.
g=$(mktemp -d); t=''; trap 'rm -rf "$g" ${t:+"$t"}' EXIT
step "generated pages"; cp -r site "$g/site"; node crm/scripts/build-admin.mjs --offline --out "$g/out" >/dev/null; cp -r "$g/out/." "$g/site/"
step "the CRM app";     node crm/scripts/publish-app.mjs --app "$g/site/app"   # /app/ is built from crm/, as Pages does
step build;            (cd "$g" && node "$OLDPWD/.github/ci/build.mjs") && rm -rf _site && mv "$g/_site" _site
step "link previews";  node .github/ci/share-check.mjs _site
step quality;          node .github/ci/quality.mjs _site
step "html validity";  npx --yes html-validate@8.24.0 --config .github/ci/htmlvalidate.json "_site/**/*.html"
if [ "${1:-}" = --fast ]; then printf '\nAll checks passed except accessibility (skipped).\n'; exit 0; fi
step accessibility
t=$(mktemp -d)
pw=$(node -p 'require("path").dirname(require.resolve("playwright/package.json"))' 2>/dev/null || true)
(cd "$t" && npm init -y >/dev/null && npm install --no-save --no-audit --no-fund --loglevel=error @axe-core/playwright@4.10.1 $([ -n "$pw" ] || echo playwright@1.49.1))
if [ -n "$pw" ]; then rm -rf "$t/node_modules/playwright"; ln -s "$pw" "$t/node_modules/playwright"; fi
cp .github/ci/axe.mjs "$t/axe.mjs"; node "$t/axe.mjs" "$PWD/_site"
printf '\nAll checks passed. Safe to push.\n'
