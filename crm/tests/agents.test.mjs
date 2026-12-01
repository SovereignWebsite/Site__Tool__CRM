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
