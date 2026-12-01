// Agents as records (cl-1.crm.ontologist for cl-1.crm.pm, 1 Dec 2026): person.agent is checked as warnings, and a vault's
// agent records validate against crm.person/1. Made-up agents and sessions only.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as crm from '../model/crm.mjs';

const AT = '2026-12-01T14:30:00Z', j = (x) => JSON.stringify(x);
const files = () => ({
  'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A' }),
  'orgs/o-team/org.json': j({ schema: 'crm.org/1', id: 'o-team', name: 'Example team', kind: 'community', added_by: 'Owner A', added_at: AT }),
  'people/p-lead/person.json': j({ schema: 'crm.person/1', id: 'p-lead', name: 'Lee Example', emails: ['lee@example.com'], org: 'o-team', type: 'team', added_by: 'Owner A', added_at: AT }),
  'people/p-bot/person.json': j({ schema: 'crm.person/1', id: 'p-bot', name: 'x.helper', emails: [], org: 'o-team', type: 'agent', alias: 'helper.crm',
    agent: { name: 'x.helper@Example.owner', role: 'helper', account: 'x', home: 'example/Site__Agent__Helper', key_fp: 'sha256:' + '0'.repeat(16), status: 'active', reports_to: 'p-lead', session: 'https://claude.ai/code/session_0123456789abcdef' },
    added_by: 'Owner A', added_at: AT }),
});

test('an agent record with its agent fields reads clean', () => {
  const v = crm.readVault(files());
  assert.deepEqual(crm.checkCrm(v), []);
  assert.deepEqual(crm.crmWarnings(v), []);
});

test('agent fields that point nowhere or have the wrong shape warn, and never stop the vault opening', () => {
  const f = files(), p = JSON.parse(f['people/p-bot/person.json']);
  f['people/p-bot/person.json'] = j({ ...p, agent: { ...p.agent, name: 'no at sign', status: 'busy', reports_to: 'p-nobody', key_fp: 'nope', session: 'https://example.com/x' } });
  f['people/p-lead/person.json'] = j({ ...JSON.parse(f['people/p-lead/person.json']), agent: { name: 'lee@Example.owner', reports_to: 'p-lead' } });
  const v = crm.readVault(f);
  assert.deepEqual(crm.checkCrm(v), []);
  const w = crm.crmWarnings(v).join('\n');
  for (const x of ['person p-bot: agent.name is not an agent name', 'person p-bot: agent.status is not active or ended', 'person p-bot: agent.reports_to p-nobody is no person here',
    'person p-bot: agent.key_fp is not a fingerprint', 'person p-bot: agent.session is not a session link', 'person p-lead: agent is set but type is not agent', 'person p-lead: agent.reports_to is itself'])
    assert.ok(w.includes(x), x);
});

// A node that is another CRM (Dinis Cruz, 1 Dec 2026; cl-1.conductor.crm's rulings on public read keys).
const PUB = (id) => ['sgit', 'public', 'read', 'a'.repeat(64)].join('_') + ':' + id; // made up; built from parts for the leak scan
test('a company can open into another CRM; a public read key only where allowed; never a private key', () => {
  const f = files(); let v = crm.readVault(f);
  const [one] = crm.orgCrmFile(v, 'o-team', { vault: 'abcd1234', name: 'The team CRM', public_read: PUB('abcd1234') });
  f[one.path] = one.text; v = crm.readVault(f);
  assert.deepEqual(crm.checkCrm(v), []); assert.deepEqual(crm.crmWarnings(v), []);
  assert.deepEqual(crm.crmOf(v), [{ org: 'o-team', name: 'The team CRM', vault: 'abcd1234', public: true }]);
  assert.throws(() => crm.orgCrmFile(v, 'o-team', { vault: 'abcd1234', public_read: PUB('zzzz9999') }), /is for vault zzzz9999/);
  assert.throws(() => crm.orgCrmFile(v, 'o-team', { vault: 'abcd1234', public_read: ['sgit', 'private', 'vault', 'x'].join('_') + ':abcd1234' }), /private key|not a public read key/);
  // In a confidential vault a public read key is refused, by the writer and by the reader.
  const g = { ...f, 'manifest.json': j({ schema: 'crm.vault/1', owner: 'Owner A', confidential: true }) }; const w = crm.readVault(g);
  assert.ok(crm.checkCrm(w).some((x) => /confidential/.test(x)));
  assert.throws(() => crm.orgCrmFile(w, 'o-team', { vault: 'abcd1234', public_read: PUB('abcd1234') }), /confidential/);
  // Without a key it is fine anywhere; a cycle is harmless because nothing is followed.
  const [two] = crm.orgCrmFile(w, 'o-team', { vault: 'abcd1234' }); g[two.path] = two.text;
  assert.deepEqual(crm.checkCrm(crm.readVault(g)), []);
  const [gone] = crm.orgCrmFile(crm.readVault(g), 'o-team', { vault: '' }); assert.equal(gone.record.crm, undefined);
});

test('a company cannot point at the vault it is in, when the page knows that vault', () => {
  const f = files();
  f['orgs/o-team/org.json'] = j({ ...JSON.parse(f['orgs/o-team/org.json']), crm: { vault: 'abcd1234' } });
  assert.deepEqual(crm.crmWarnings(crm.readVault(f)), [], 'without the vault id nothing is known');
  const here = crm.readVault(f, { vault_id: 'abcd1234' });
  assert.equal(here.vault_id, 'abcd1234');
  assert.deepEqual(crm.checkCrm(here), []);
  assert.ok(crm.crmWarnings(here).includes('company o-team: crm.vault is this vault itself'));
  assert.throws(() => crm.orgCrmFile(here, 'o-team', { vault: 'abcd1234' }), /this vault itself/);
  assert.equal(crm.readVault(f, { vault_id: 'NOT AN ID' }).vault_id, null);
});

test('a member is written at sealed with no name, a fresh id and their key; the case points at them', () => {
  const v = crm.readVault({ ...files(),
    'crm/onboarding/case-a1b2c3.json': j({ schema: 'crm.onboarding/1', case: 'case-a1b2c3', track: 'member', org: 'o-team', stage: 'sealed', waits: 'keeper', since: AT, history: [], updated_at: AT, updated_by: 'Owner A' }) });
  const fp = 'sha256:' + 'ab12'.repeat(4);
  const out = crm.memberFile(v, 'case-a1b2c3', { id: 'p-0a1b2c3d', fp, by: 'cl-1.crm.onboarding', at: AT });
  assert.deepEqual(out.map((f) => f.path), ['people/p-0a1b2c3d.json', 'crm/onboarding/case-a1b2c3.json']);
  assert.deepEqual(out[0].record, { schema: 'crm.person/1', id: 'p-0a1b2c3d', type: 'member', org: 'o-team', keys: [{ fp, kind: 'browser', added_at: AT }], added_by: 'cl-1.crm.onboarding', added_at: AT });
  assert.equal(out[1].record.person, 'p-0a1b2c3d');
  const f2 = { ...files(), 'crm/onboarding/case-a1b2c3.json': out[1].text, [out[0].path]: out[0].text };
  const v2 = crm.readVault(f2);
  assert.deepEqual(crm.checkCrm(v2), []);
  assert.ok(!crm.crmWarnings(v2).some((w) => /p-0a1b2c3d: no name/.test(w)), 'a member may have no name');
  assert.equal(crm.personLabel(v2.people.find((p) => p.id === 'p-0a1b2c3d')), 'New member');
  assert.ok(crm.peopleByType(v2).member.some((p) => p.name === 'New member'));
  assert.equal(crm.personLabel({ id: 'p-x', type: 'team' }), 'No name yet', 'never an id');
  assert.throws(() => crm.memberFile(v2, 'case-a1b2c3', { id: 'p-11111111', fp, by: 'x', at: AT }), /already has a person/);
  assert.throws(() => crm.memberFile(v, 'case-a1b2c3', { id: 'person-case-a1b2c3', fp, by: 'x', at: AT }), /fresh id/);
  assert.throws(() => crm.memberFile(v, 'case-a1b2c3', { id: 'p-0a1b2c3d', fp: 'nope', by: 'x', at: AT }), /signing fingerprint/);
  assert.ok(crm.crmWarnings(crm.readVault({ ...files(), 'people/p-x.json': j({ schema: 'crm.person/1', id: 'p-x', org: 'o-team', type: 'team' }) })).some((w) => /p-x: no name/.test(w)), 'others still need a name');
});
