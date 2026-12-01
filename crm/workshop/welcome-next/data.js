// Made-up welcome for the workshop piece (org-task0061), from cl-1.crm.design's prototype welcome-next.html: welcome/
// member.json (crm.welcome/1) as cl-1.crm.onboarding proposed it. "Sam" and every message here are made up.
export const WELCOME = { schema: 'crm.welcome/1', audience: 'member',
  owner_line: 'This is where the team tracks who we meet and what happens next. Start with the steps below.',
  steps: [
    { id: 'w1', title: 'Read how we handle contacts', why: 'Two minutes: the four rules every CRM vault follows.', action: { label: 'Read the rules' }, done_when: 'clicked' },
    { id: 'w2', title: 'See what the team is working on', why: 'Today shows what is due and who is on it.', action: { label: 'Open Today' }, done_when: 'visited' },
    { id: 'w3', title: 'Start your own CRM for your summit contacts', why: 'Your contacts stay in a vault only you hold, never in this team vault.', action: { label: 'Start my vault' }, done_when: 'vault_created', needs: 'access token' }] };
export const PERSON = { first: 'Sam', signer: 'Dinis', signer_id: 'cl-1.maestro', added: '1 Dec 2026' };
export const MESSAGES = [{ from: 'Dinis\'s onboarding assistant', from_id: 'cl-1.crm.onboarding', at: '1 Dec, 15:10', text: 'Hi Sam, welcome. When you have read the rules, Today shows what the team is on this week.' }];
export const AFTER = [{ id: 'b1', title: 'Add the people you met on day one', why: 'Dinis asked you to do this.', action: { label: 'Add people' } }];
