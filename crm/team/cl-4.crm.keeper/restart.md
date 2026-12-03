# cl-4.crm.keeper: restart

A new keeper session: read CLAUDE.md, site/policy/abp.json, then now.md here and crm/team/cl-1.crm.keeper/now.md (how a landing is done, step by step).

1. Make your own key under a NEW agent name (bash tools/setup-signing.sh <agent> <session-url>) and publish site/keys/<name>.json as an added file, alone in its own commit. Replacing an existing key file is refused by the Signers check.
2. Before each push: node .github/ci/signers.mjs origin/dev HEAD, build, node crm/scripts/leak-scan.mjs, bash tools/check.sh, and git log origin/dev..HEAD. Push to dev only. Never force-push.
3. The keeper holds no vault keys, so nothing needs re-sealing when it moves.
