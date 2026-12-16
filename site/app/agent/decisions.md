# Decisions

1 decision waits for you; next: Offer Example Security (demo) a four-week pilot?

Question this page answers: What is waiting for me to decide, and what was decided for me?

Page: #/decisions

Menu: Decisions (#/decisions), Today (#/today), Lead board (#/board), Hot list (#/hot), Follow-ups (#/follow-ups), Contacts (#/contacts), People (#/people), Outbox (#/outbox), You (#/me), More: Import (#/import), Unlinked threads (#/threads), Tasks board (#/tasks), Vault (#/vault), Admin (#/admin)

## Next

1. Offer Example Security (demo) a four-week pilot?: They asked twice, the right person is now known, and a pilot costs us little. Needed by 25 Nov. Open: https://crm.tool.sovereignweb.site/app/#/company/o03

## What an agent may do here

- Answer a decision: its decider may; writes crm/decisions/<id>.json (answer) (via answerFiles)
- Close a decision without an answer: its asker or the keeper may; writes crm/decisions/<id>.json (closed) (via closeDecisionFiles)
- Challenge this: anyone may; writes crm/comments/<id>.json (kind challenge) (via commentFile)
- Comment: anyone may; writes crm/comments/<id>.json (via commentFile)

## Data

Vault (none), at 2026-11-23T12:00:00Z. Human view: #/decisions

### decisions (1)

| id | about | name | d | tier | blocked | priority | challenges |
|---|---|---|---|---|---|---|---|
| o03 | company | Example Security (demo) | schema: crm.decision/1; synthetic: true; org: o03; question: Offer Example Security (demo) a four-week pilot?; options: id: yes; label: Yes, offer the pilot; th | now | 2 | false | 0 |

## Record

crm/admin/page-workflows/decisions.json, UX level 2.
