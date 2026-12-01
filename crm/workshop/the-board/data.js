// Made-up companies for the workshop piece The Board (org-task0061). Every company, owner and step here is made up; dates
// are days from when the page opens. Stages as the demo vault's crm/stages.json.
export const STAGES = [{ id: 'new', name: 'New' }, { id: 'contacted', name: 'Contacted' }, { id: 'talking', name: 'Talking' }, { id: 'proposal', name: 'Proposal' }, { id: 'won', name: 'Won' }, { id: 'parked', name: 'Parked' }];
// due and last: days from today (negative is past); last_dir: who wrote last.
export const ROWS = [
  { org: 'd01', name: 'Harbour Lantern Ltd (demo)', stage: 'new', owner: null, next_step: 'Find who runs their events', due: 3, last: null },
  { org: 'd02', name: 'Fernwick Tools (demo)', stage: 'new', owner: 'Robin', next_step: 'Send the intro note', due: -2, last: -20, last_dir: 'outbound' },
  { org: 'd03', name: 'Oakmere Studio (demo)', stage: 'contacted', owner: 'Kit', next_step: 'Book a first call', due: 1, last: -3, last_dir: 'inbound', question: true },
  { org: 'd04', name: 'Bluefen Analytics (demo)', stage: 'contacted', owner: 'Robin', next_step: 'Chase the reply', due: -5, last: -17, last_dir: 'outbound' },
  { org: 'd05', name: 'Northgate Print (demo)', stage: 'talking', owner: 'Kit', next_step: 'Share the pilot plan', due: 6, last: -9, last_dir: 'inbound' },
  { org: 'd06', name: 'Quillstone Legal (demo)', stage: 'proposal', owner: 'Sam', next_step: 'Answer their pricing question', due: 0, last: -1, last_dir: 'inbound', question: true, draft: true },
  { org: 'd07', name: 'Pebble & Pine (demo)', stage: 'won', owner: 'Sam', next_step: 'Hand over to onboarding', due: 10, last: -2, last_dir: 'outbound' },
  { org: 'd08', name: 'Ashby Cycles (demo)', stage: 'parked', owner: 'Robin', next_step: null, due: null, last: -60, last_dir: 'outbound' },
];
