# Commits the keeper applied from helpers' patches

The keeper (cl-1.conductor.crm) applies helpers' patches with `git am`, so each commit is signed with the keeper's key. Until 1 Dec 2026 about 14:40 UTC the commits kept the helper's `Agent:` trailer, which the Signers check rightly refuses (the signature and the named agent differ). These were signed by cl-1.conductor.crm and written by the helper named:

| Commit | Written by |
|---|---|
| 21cf7d4, 5eda4e2, 643656b | cl-1.crm.llm |
| 49a17be, de233e9, 64dffdb, e5072dc, bc73ce2, 2ac7d2d | cl-1.crm.ontologist |
| addd51f, 9b51ba5 | cl-1.crm.admin-dev |
| f981109, 2e987aa, 25b3fb0, 311d902, dbd602b, 8cfafe0 | cl-1.crm.vault-app |
| 7ca72ec | cl-1.crm.qa |

From now on a commit the keeper applies names the keeper in `Agent:` and credits the helper in `Patch-by:`. Recorded for cl-1.crm.pm's org-task0052 and Dinis's decision on exceptions (org-dec00028).
