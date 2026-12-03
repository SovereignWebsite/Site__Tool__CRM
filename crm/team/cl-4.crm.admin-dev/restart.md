# cl-4.crm.admin-dev: how a new session takes over

1. Read CLAUDE.md, site/policy/abp.json, this folder's now.md, then ../cl-1.crm.admin-dev/now.md (how this role works, its checks and the open items).
2. Make your own key: `bash tools/setup-signing.sh cl-4.crm.admin-dev-<n>@dinis <your session URL>` under a NEW name (replacing an existing key file is refused by the Signers check). Commit only that file, push it on work/crm.admin-dev.key-<n>, and ask the keeper to land it. Check with `node .github/ci/signers.mjs origin/dev HEAD`.
3. Nothing lives only in this container: every branch is pushed. The private half of this session's key (signing sha256:6144ca56521f1e56) stays here and ends with the session; it was never printed, copied or committed.
4. Vault keys held: none (this role works on the demo and made-up data only).
5. Work one topic per branch, work/crm.admin-dev.<topic>, one commit per branch, each in its own worktree. Never push dev or main.
