// F5 P2: a person's pictures, read from the open vault on opening their page only. A made-up in-memory vault; no network.
// By cl-2.crm.llm-dev@dinis gen 11, 15 Dec 2026. Apache-2.0.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as PP from '../site/person-photos.mjs';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 1, 2, 3]);
const JPG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1]);
// A fake vault with the library's shape: listFolder(folder) entries { name, type, size }, getFile(folder, name) bytes.
function fakeVault(files, { sizes = {}, noSize = [] } = {}) {
  const reads = [];
  return { reads,
    needsLoading: () => false,
    listFolder(folder) {
      const pre = folder === '/' ? '' : folder.slice(1) + '/', seen = new Map();
      for (const p of Object.keys(files)) if (p.startsWith(pre)) { const rest = p.slice(pre.length), [head, ...tail] = rest.split('/'); seen.set(head, tail.length ? { name: head, type: 'folder' } : noSize.includes(p) ? { name: head, type: 'file' } : { name: head, type: 'file', size: sizes[p] ?? files[p].length }); }
      return seen.size ? [...seen.values()] : null;
    },
    async getFile(folder, name) { const p = (folder === '/' ? '' : folder.slice(1) + '/') + name; reads.push(p); if (!(p in files)) throw new Error('missing'); return files[p]; },
  };
}
const dossier = { days: [{ day: '2026-12-10', path: 'days/2026-12-10/people/ana-a/', photo: 'days/2026-12-10/photos/09-badge-ana-a.jpg' }, { day: '2026-12-09', path: 'days/2026-12-09/people/ana-a/', photo: null }] };
const FILES = {
  'days/2026-12-10/photos/09-badge-ana-a.jpg': JPG,
  'days/2026-12-10/photos/10-other.jpg': JPG,
  'days/2026-12-10/people/ana-a/notes.md': new Uint8Array([110]),
  'days/2026-12-10/people/ana-a/shot.png': PNG,
  'days/2026-12-10/people/ana-a/drawing.svg': new Uint8Array([60, 115, 118, 103, 47, 62]),
  'days/2026-12-09/people/ana-a/carousel/slide-1.png': PNG,
  'days/2026-12-09/people/ana-a/carousel/fake.png': new Uint8Array([60, 104, 116, 109, 108, 62, 60, 98, 111, 100, 121, 62, 0]),
};

test('P2: a picture is known by its first bytes, not its name', () => {
  assert.equal(PP.pictureType(PNG), 'image/png'); assert.equal(PP.pictureType(JPG), 'image/jpeg');
  assert.equal(PP.pictureType(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])), 'image/webp');
  assert.equal(PP.pictureType(new TextEncoder().encode('<svg xmlns="x"></svg>')), '');
  assert.equal(PP.pictureType(null), '');
});

test('P2: their badge photo first, then the pictures in their folders, subfolders too; never svg, never another person\'s', async () => {
  const v = fakeVault(FILES), { list, more } = await PP.picturePaths(v, dossier);
  assert.deepEqual(list.map((x) => x.path), ['days/2026-12-10/photos/09-badge-ana-a.jpg', 'days/2026-12-10/people/ana-a/shot.png', 'days/2026-12-09/people/ana-a/carousel/fake.png', 'days/2026-12-09/people/ana-a/carousel/slide-1.png']);
  assert.equal(list[0].badge, true); assert.equal(more, 0);
  assert.deepEqual(v.reads, [], 'listing reads no file');
});

test('P2: a picture read says plainly why it is not shown', async () => {
  const v = fakeVault(FILES, { sizes: { 'days/2026-12-10/people/ana-a/shot.png': 6 * 1024 * 1024 } });
  assert.equal((await PP.readPicture(v, 'days/2026-12-09/people/ana-a/carousel/slide-1.png')).type, 'image/png');
  assert.match((await PP.readPicture(v, 'days/2026-12-10/people/ana-a/shot.png')).problem, /larger than 5 MB/);
  assert.ok(!v.reads.includes('days/2026-12-10/people/ana-a/shot.png'), 'too large by its listed size: never read');
  assert.match((await PP.readPicture(v, 'days/2026-12-09/people/ana-a/carousel/fake.png')).problem, /not a picture we show/);
  assert.match((await PP.readPicture(v, 'days/2026-12-10/photos/missing.jpg')).problem, /not in the vault/);
});

test('P2: at most 20 a page, the rest said as a count', async () => {
  const many = {}; for (let i = 0; i < 25; i++) many[`days/2026-12-10/people/ana-a/p${String(i).padStart(2, '0')}.png`] = PNG;
  const { list, more } = await PP.picturePaths(fakeVault(many), { days: [{ day: '2026-12-10', path: 'days/2026-12-10/people/ana-a/', photo: null }] });
  assert.equal(list.length, 20); assert.equal(more, 5);
});

test('P2 C2 (crm.security): a listing with no size, or a size that is not a number, is never read', async () => {
  const p = 'days/2026-12-09/people/ana-a/carousel/slide-1.png';
  const v = fakeVault(FILES, { noSize: [p] });
  assert.match((await PP.readPicture(v, p)).problem, /size is not known/); assert.ok(!v.reads.includes(p), 'not read');
  const w = fakeVault(FILES, { sizes: { [p]: 'big' } });
  assert.match((await PP.readPicture(w, p)).problem, /size is not known/); assert.ok(!w.reads.includes(p));
});
