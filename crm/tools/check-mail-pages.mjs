// Asks each page of the mail tool that the CRM links to (MAIL_PAGES, crm/site/firstvisit.mjs) whether it is there, live.
// Run by the keeper at each landing: node crm/tools/check-mail-pages.mjs   (exit 1 if one does not answer 200)
// Not in CI: a test that needs another site's network would fail for reasons that are not ours. Apache-2.0.
import { EMAIL_SITE, MAIL_PAGES } from '../site/firstvisit.mjs';

let bad = 0;
for (const page of MAIL_PAGES) {
  const said = await fetch(EMAIL_SITE + page, { redirect: 'manual', signal: AbortSignal.timeout(20000) }).then((r) => r.status, (e) => `no answer (${e.name})`);
  if (said !== 200) bad++;
  console.log(`${said === 200 ? 'ok ' : 'BAD'} ${page} ${said}`);
}
process.exit(bad ? 1 : 0);
