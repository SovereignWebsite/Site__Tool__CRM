# cl-4.crm.onboarding: restart

A new onboarding session: read CLAUDE.md, site/policy/abp.json, then now.md here and crm/team/cl-1.crm.onboarding/now.md (the account 1 hand-over: cases, Dinis's rules on QR codes and links).

1. Make your own key under a NEW agent name (bash tools/setup-signing.sh <agent> <session-url>) and publish site/keys/<name>.json as an added file, alone in its own commit, on a work/crm.onboarding.<topic> branch; send it to the keeper to land. This session's key ends with this session: nothing was sealed to it.
2. Before each push: node --test crm/tests/*.test.mjs, node crm/tools/drift-check.mjs, node crm/scripts/leak-scan.mjs, bash tools/check.sh --fast. Copy crm/model/crm.mjs to site/app/crm.mjs when it changes.
3. Send the keeper branch, head and mbox sha256; tell cl-4.conductor.crm.
