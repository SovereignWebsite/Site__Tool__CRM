// Issues__CRM 2: the CRM links only to known pages of the mail tool, and a link carries nothing about a person.
// Offline; crm/tools/check-mail-pages.mjs asks the same list live. Apache-2.0.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { EMAIL_SITE, MAIL_PAGES, MAILBOX_URL, emailLink } from '../site/firstvisit.mjs';

const SITE = join(dirname(fileURLToPath(import.meta.url)), '..', 'site');
const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((x) => x.isDirectory() ? walk(join(d, x.name)) : /\.(m?js|html)$/.test(x.name) ? [join(d, x.name)] : []);
// Every address of the mail tool in a source text: the part after the host, up to the end of the string or attribute.
export const mailLinks = (text) => [...text.matchAll(/https:\/\/gmail\.google\.tool\.sovereignweb\.site([^'"`\s<>)]*)/g)].map((m) => m[1]);
const known = (rest) => rest === '' || MAIL_PAGES.includes(rest);

test('every address of the mail tool in the CRM\'s pages is a known page, with no query and nothing after #', () => {
  let seen = 0;
  for (const f of walk(SITE)) for (const rest of mailLinks(readFileSync(f, 'utf8'))) { seen++; assert.ok(known(rest), `${f}: ${rest}`); }
  assert.ok(seen >= 3, `found only ${seen}: has the host changed?`);
});

test('no page builds a mail address from the bare host: they use MAILBOX_URL or emailLink', () => {
  for (const f of walk(SITE)) if (!f.endsWith('firstvisit.mjs')) assert.ok(!/EMAIL_SITE/.test(readFileSync(f, 'utf8')), f);
});

test('the mailbox and the Email link are on the list', () => {
  assert.equal(MAILBOX_URL, EMAIL_SITE + '/app/mailbox/');
  assert.ok(MAIL_PAGES.includes('/app/mailbox/'));
  assert.deepEqual(mailLinks(emailLink()), ['/app/mailbox/']);
});

test('the check catches the old link, a query and an address after #', () => {
  for (const bad of ['/app/draft/#to=ana@example.com', '/app/mailbox/?to=ana@example.com', '/app/mailbox/#to=ana']) assert.ok(!known(mailLinks(`<a href="${EMAIL_SITE}${bad}">`)[0]), bad);
});
