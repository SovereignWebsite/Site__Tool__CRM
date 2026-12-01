// The agent view of every admin page (org-task0046; Dinis Cruz, 1 Dec 2026: "every page on the CRM should have both a
// human and an agent view ... the agent view probably should be JSON ... or even Markdown"). Beside each index.html the
// build writes index.json, a crm.view/1 (cl-1.crm.ontologist's shape, crm/model/schemas/crm.view-1.json), and index.md.
// - Pages drawn from data (admin, admin/team, admin/map, admin/repos): data is the same object the page renders from, as
//   build-admin.mjs read it, so the two views cannot drift; index.md is viewMarkdown of that view.
// - Pages of text (admin/how, join, articles): data is { text }, the page's own words as Markdown, made from its HTML.
// Public sources only, like the pages: no vault (vault: null), nothing confidential.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026. Apache-2.0.

import { viewMarkdown, adminView, isAdminViewPage } from '../model/crm.mjs';

const SITE = 'https://crm.tool.sovereignweb.site';
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", nbsp: ' ' };
const decode = (s) => s.replace(/&(amp|lt|gt|quot|#39|nbsp);/g, (_, e) => ENT[e]).replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n));
const abs = (href) => (href.startsWith('/') ? SITE + href : href);

// HTML to Markdown, for the pages this build writes only: headings, paragraphs, lists, definition lists, links, code,
// bold, quotes and preformatted blocks. Anything else keeps its text.
export function htmlToMd(html) {
  let s = String(html);
  const pres = [];
  s = s.replace(/<pre[^>]*>(?:<code[^>]*>)?([\s\S]*?)(?:<\/code>)?<\/pre>/g, (_, t) => { pres.push(decode(t.replace(/<[^>]+>/g, ''))); return `\n\n@@PRE${pres.length - 1}@@\n\n`; });
  s = s.replace(/<(script|style)[\s\S]*?<\/\1>/g, '');
  s = s.replace(/<a [^>]*href="([^"]*)"[^>]*>([\s\S]*?)<\/a>/g, (_, h, t) => `[${t.replace(/<[^>]+>/g, '').trim()}](${abs(decode(h))})`);
  s = s.replace(/<code[^>]*>([\s\S]*?)<\/code>/g, (_, t) => '`' + t.replace(/<[^>]+>/g, '') + '`');
  s = s.replace(/<(strong|b)>([\s\S]*?)<\/\1>/g, '**$2**');
  s = s.replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/g, (_, n, t) => `\n\n${'#'.repeat(Math.max(2, +n))} ${t.replace(/<[^>]+>/g, '').trim()}\n\n`);
  s = s.replace(/<li[^>]*>/g, '\n- ').replace(/<\/li>/g, '');
  s = s.replace(/<dt[^>]*>([\s\S]*?)<\/dt>\s*<dd[^>]*>([\s\S]*?)<\/dd>/g, '\n- **$1**: $2');
  s = s.replace(/<blockquote[^>]*>([\s\S]*?)<\/blockquote>/g, (_, t) => '\n\n' + t.replace(/<\/?p[^>]*>/g, '\n').split('\n').map((l) => l.trim()).filter(Boolean).map((l) => '> ' + l).join('\n') + '\n\n');
  s = s.replace(/<br\s*\/?>/g, '\n').replace(/<\/?(p|div|section|ul|ol|dl|table|tr|details|summary|header|footer|article|nav)[^>]*>/g, '\n\n');
  s = decode(s.replace(/<[^>]+>/g, ''));
  s = s.split('\n').map((l) => l.replace(/[ \t]+/g, ' ').replace(/^ (?=\S)/, '').trimEnd()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
  let prev; do { prev = s; s = s.replace(/(\n- [^\n]*)\n\n(?=- )/g, '$1\n'); } while (s !== prev);
  return s.replace(/@@PRE(\d+)@@/g, (_, i) => '```\n' + pres[+i].trim() + '\n```') + '\n';
}

// The page's main text, without the mark and the h1 (the view carries the title).
// Markdown a renderer will not turn back into HTML: < outside code spans and blocks is escaped as \<.
export function mdSafe(md) {
  return String(md).split(/(```[\s\S]*?```|`[^`\n]*`)/g).map((part, i) => (i % 2 ? part : part.replace(/</g, '\\<'))).join('');
}

const mainOf = (html) => (html.match(/<main[^>]*>([\s\S]*?)<\/main>/) || [, ''])[1].replace(/<div class="mark">[\s\S]*?<\/div>/, '').replace(/<h1>[\s\S]*?<\/h1>/, '');
const titleOf = (html) => decode((html.match(/<h1>([\s\S]*?)<\/h1>/) || [, ''])[1].replace(/<[^>]+>/g, '').trim());

// views({ 'admin/team/index.html': html, ... }, { 'admin/team': data, ... }, at) -> { 'admin/team/index.json': ..., 'admin/team/index.md': ... }
export function views(pages, dataFor, at) {
  const out = {};
  for (const [path, html] of Object.entries(pages)) {
    if (!path.endsWith('/index.html')) continue;
    const page = path.replace(/\/index\.html$/, '');
    const human = `/${page}/`;
    const title = titleOf(html);
    const text = htmlToMd(mainOf(html));
    const data = dataFor[page] ?? { text };
    // The model's adminView (cl-1.crm.ontologist, df5321e) for every page on its list; a page not on it yet (the guide)
    // gets the same shape here.
    const view = isAdminViewPage(page) ? adminView(page, data, { at, title })
      : { schema: 'crm.view/1', page, title, vault: null, confidential: false, at, filters: {}, data, flows: [], links: { human } };
    view.links = { ...view.links, json: `${human}index.json`, md: `${human}index.md` };
    out[`${page}/index.json`] = JSON.stringify(view, null, 1) + '\n';
    out[`${page}/index.md`] = mdSafe(page in dataFor
      ? viewMarkdown(view) + `\n---\n\nThe page's own words:\n\n${text}`
      : `## ${title}\n\nAt ${at}. Human view: ${SITE}${human}. JSON: ${SITE}${human}index.json\n\n${text}`);
  }
  return out;
}

// The guide's agent views are cl-1.crm.librarian's own: a structured site/guide/index.json (crm.view/1) and index.md (its
// commit 2738237). The build reads them and carries them into its output unchanged; it never writes a view scraped from
// the guide's HTML over them. Only when the site has neither does it make one from the page, by the model's adminView.
//   guideViews(read, at): read(path under site/) -> its text or null. Returns { files, kept, warn }.
export const GUIDE_VIEWS = ['guide/index.json', 'guide/index.md'];
export function guideViews(read, at) {
  const own = Object.fromEntries(GUIDE_VIEWS.map((p) => [p, read(p)]).filter(([, t]) => t != null));
  if (Object.keys(own).length) {
    const warn = [];
    if (own['guide/index.json'] != null) {
      let j = null; try { j = JSON.parse(own['guide/index.json']); } catch {}
      if (!j) warn.push('site/guide/index.json is not JSON; kept as it is');
      else if (j.schema !== 'crm.view/1' || j.page !== 'guide') warn.push('site/guide/index.json is not a crm.view/1 for page guide; kept as it is');
    }
    return { files: own, kept: true, warn };
  }
  const html = read('guide/index.html');
  return { files: html == null ? {} : views({ 'guide/index.html': html }, {}, at), kept: false, warn: [] };
}
