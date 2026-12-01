// Mirror account C's CRM explainers (c.crm.studio, Site__Agent__CRM) onto Site__Tool__CRM /learn/videos/.
//   node crm/tools/mirror-videos.mjs <c.crm.studio videos folder> <Site__Tool__CRM clone> [--source <commit>]
// - The explainers e01..e11 replace account A's at the addresses /learn/ already links to (/learn/videos/NN-<name>/);
//   the short videos keep their own names. Left out: a video with no index.html (e10 waits for its sealed fixture,
//   so account A's 10 stays), and the ones c.crm.studio marks as a draft or as not live (EXCLUDE).
// - The pages are c.crm.studio's, unchanged but for their own address (canonical, og:url, og:image), links to the
//   CRM made same-site, links to the studio's state made absolute, and the "Learn the CRM" bar each page already
//   carries on the site (taken from the page it replaces; the index's bar for new videos).
// - Only index.html, scenes.json, script.json, manifest.json, *.webp, share.jpg and the player files are copied.
// - Writes site/learn/videos/mirror.json: the source, its commit, and what came from where.
// By cl-1.crm.admin-dev@SovereignWebsite.dinis, 1 Dec 2026 (org-task0005). Apache-2.0.
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, basename } from 'node:path';

const SITE = 'https://crm.tool.sovereignweb.site';
const STUDIO = 'https://crm.agents.sovereignweb.site/factory/dinis-cruz/account-c/c.crm.studio/';
const EXCLUDE = new Set(['f1-the-crm-draft', 'v6-digital-twins']); // a draft for review; a preview of a branch that is not live
const SHARED = ['player.js', 'player.css', 'brand.css', 'mark.svg', 'share.jpg'];
const KEEP_FILE = (f) => /^(index\.html|scenes\.json|script\.json|manifest\.json|share\.jpg|s-[0-9a-f]+\.webp)$/.test(f);
const NAVCSS_RE = /<style>:root\{--accent:#1f5446;[^\n]*?\.learn-nav[^\n]*?<\/style>/;
const BAR_RE = /<nav class="learn-nav" aria-label="Learn the CRM[^"]*">[\s\S]*?<\/nav>/;

export function targetName(slug, existing) {
  const m = slug.match(/^e(\d\d)-/);
  if (!m) return slug;
  return existing.find((d) => d.startsWith(`${m[1]}-`)) || slug.slice(1);
}

// Rewrite one of c.crm.studio's pages for the CRM site. map: its folder names to the site's.
export function rewrite(html, { slug, target, map, bar, navcss }) {
  const here = target ? `${SITE}/learn/videos/${target}/` : `${SITE}/learn/videos/`;
  let h = html.split(`${STUDIO}videos/${slug ? slug + '/' : ''}`).join(here).split(`${STUDIO}videos/`).join(`${SITE}/learn/videos/`);
  h = h.replace(/(href|src)="(\.\.\/)?(e\d\d-[a-z0-9-]+|v\d-[a-z0-9-]+|f\d-[a-z0-9-]+)\//g, (all, attr, up, s) => `${attr}="${up || ''}${map[s] ?? s}/`);
  h = h.replace(/href="(\.\.\/)+agent\.json"/g, `href="${STUDIO}agent.json"`).replace(/href="(\.\.\/)+now\.md"/g, `href="${STUDIO}now.md"`);
  h = h.replace(/(href|data-next-href)="https:\/\/crm\.tool\.sovereignweb\.site\/(app|learn|how-to)\//g, '$1="/$2/').replace(/href="https:\/\/crm\.tool\.sovereignweb\.site\/"/g, 'href="/"');
  h = h.replace(/<link rel="canonical" href="\/learn\//, `<link rel="canonical" href="${SITE}/learn/`); // canonical stays absolute
  if (navcss && !h.includes('.learn-nav{')) h = h.replace('</head>', `${navcss}\n</head>`);
  if (bar && !BAR_RE.test(h)) h = h.replace(/<footer>/, `${bar}\n<footer>`);
  return h;
}

export function mirror(src, siteRepo, { source = null } = {}) {
  const dst = join(siteRepo, 'site/learn/videos');
  const existing = existsSync(dst) ? readdirSync(dst, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name) : [];
  const old = (name) => { const p = join(dst, name, 'index.html'); return existsSync(p) ? readFileSync(p, 'utf8') : ''; };
  const oldIndex = existsSync(join(dst, 'index.html')) ? readFileSync(join(dst, 'index.html'), 'utf8') : '';
  const genericBar = (oldIndex.match(BAR_RE) || [])[0] || null;
  const navcss = (oldIndex.match(NAVCSS_RE) || old(existing[0] || '').match(NAVCSS_RE) || [])[0] || null;

  const slugs = readdirSync(src, { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
  const take = slugs.filter((s) => !EXCLUDE.has(s) && existsSync(join(src, s, 'index.html')));
  const map = Object.fromEntries(take.map((s) => [s, targetName(s, existing)]));
  const kept = existing.filter((d) => !Object.values(map).includes(d)); // e.g. account A's 10-for-you while e10 is not made

  const record = { schema: 'crm.videos.mirror/1', source: 'SovereignWebsite/Site__Agent__CRM site/factory/dinis-cruz/account-c/c.crm.studio/videos/', commit: source, by: 'crm/tools/mirror-videos.mjs', videos: [], kept_from_before: kept, left_out: slugs.filter((s) => !take.includes(s)) };
  // Rebuild: the mirrored folders and the shared files are replaced; folders kept from before stay as they are.
  for (const t of Object.values(map)) rmSync(join(dst, t), { recursive: true, force: true });
  mkdirSync(dst, { recursive: true });
  for (const f of SHARED) if (existsSync(join(src, f))) cpSync(join(src, f), join(dst, f));
  for (const s of take) {
    const t = map[s]; const before = old(t);
    mkdirSync(join(dst, t), { recursive: true });
    for (const f of readdirSync(join(src, s)).filter(KEEP_FILE)) {
      if (f === 'index.html') writeFileSync(join(dst, t, f), rewrite(readFileSync(join(src, s, f), 'utf8'), { slug: s, target: t, map, bar: (before.match(BAR_RE) || [])[0] || genericBar, navcss }));
      else cpSync(join(src, s, f), join(dst, t, f));
    }
    const m = JSON.parse(readFileSync(join(src, s, 'manifest.json'), 'utf8'));
    record.videos.push({ from: s, to: `/learn/videos/${t}/`, site_version: m.site_version || null, made_by: m.made_by || null });
  }
  // The studio's own sequence of short videos (v1, v2, ...) skips any it marks as left out: links to one go to its kept
  // neighbour, and "Step N of M" counts only the kept ones.
  const titles = Object.fromEntries(take.map((s) => [s, (readFileSync(join(dst, map[s], 'index.html'), 'utf8').match(/<h1>([^<]*)<\/h1>/) || [])[1] || s]));
  for (const series of ['v']) {
    const all = slugs.filter((s) => s.startsWith(series) && /^[a-z]\d-/.test(s));
    const keptSeries = all.filter((s) => take.includes(s));
    for (const s of keptSeries) {
      const fp = join(dst, map[s], 'index.html'); let h = readFileSync(fp, 'utf8');
      for (const gone of all.filter((x) => !take.includes(x))) {
        const after = all.indexOf(s) < all.indexOf(gone);
        const to = after ? keptSeries.find((x) => all.indexOf(x) > all.indexOf(gone)) : [...keptSeries].reverse().find((x) => all.indexOf(x) < all.indexOf(gone));
        const goneTitle = (readFileSync(join(src, gone, 'index.html'), 'utf8').match(/<h1>([^<]*)<\/h1>/) || [])[1];
        if (to) { h = h.split(`../${gone}/`).join(`../${map[to]}/`); if (goneTitle) h = h.split(goneTitle).join(titles[to]); }
        else h = h.replace(new RegExp(`<a href="\\.\\./${gone}/">[^<]*</a>`, 'g'), '').replace(new RegExp(` data-next-href="\\.\\./${gone}/" data-next-title="[^"]*"`), '');
      }
      h = h.replace(/(<nav class="learn learn-nav"[^>]*><span>)Step \d+ of \d+/, `$1Step ${keptSeries.indexOf(s) + 1} of ${keptSeries.length}`);
      writeFileSync(fp, h);
    }
  }
  // The index: c.crm.studio's, with the videos left out taken off and those kept from before added back.
  let idx = rewrite(readFileSync(join(src, 'index.html'), 'utf8'), { slug: '', target: '', map, bar: genericBar, navcss });
  for (const s of record.left_out) idx = idx.replace(new RegExp(`<li><a href="${s}/">[\\s\\S]*?</li>\\n?`), '');
  for (const k of kept) {
    const page = old(k); const title = (page.match(/<h1>([^<]*)<\/h1>/) || [])[1] || k;
    idx = idx.replace('</ul>', `<li><a href="${k}/"><img src="${k}/share.jpg" alt="" width="1200" height="630" loading="lazy"><span>${title}</span><small>by a.crm.studio (account A), until c.crm.studio's version is made</small></a></li>\n</ul>`);
  }
  writeFileSync(join(dst, 'index.html'), idx);
  writeFileSync(join(dst, 'mirror.json'), JSON.stringify(record, null, 1) + '\n');
  return record;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [src, repo] = process.argv.slice(2); const i = process.argv.indexOf('--source');
  if (!src || !repo) { console.error('usage: node crm/tools/mirror-videos.mjs <c.crm.studio videos folder> <Site__Tool__CRM clone> [--source <commit>]'); process.exit(2); }
  const r = mirror(src, repo, { source: i > 0 ? process.argv[i + 1] : null });
  console.log(`mirrored ${r.videos.length} videos into ${basename(repo)}/site/learn/videos; kept ${r.kept_from_before.join(', ') || 'none'}; left out ${r.left_out.join(', ') || 'none'}`);
}
