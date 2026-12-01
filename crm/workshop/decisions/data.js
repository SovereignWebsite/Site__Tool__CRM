// Made-up decisions for the workshop piece (org-task0061), from cl-1.crm.design's prototype decided-for-you.html. Every
// decision, reason and record here is made up; times are relative to when the page opens. Data shape after
// cl-1.crm.decisions' proposal 06 (the delegated block).
export const H = 36e5;
export const RULE = 'the rule that let it decide for you, until 8 Dec 2026';
// The five backers, by role; alternates stand in when one is the asker, the decider or blocked.
const P = { sec: ['Security', 'security'], con: ['Conductor', 'cl-1.conductor.crm'], pm: ['Project manager', 'cl-1.crm.pm'], mae: ['Maestro', 'cl-1.maestro'], his: ['Historian', 'cl-1.crm.historian'] };
const bk = (k, verdict, reason, alt) => ({ role: P[k][0], by: alt ? alt.by : P[k][1], verdict, reason, alt: alt ? { for: P[k][1], why: alt.why } : null });
export function decisions(NOW) {
  return [
    { id: 'demo-dec-101', q: 'Rotate the key of the Team contacts vault (demo)?', kind: 'oneway',
      options: [{ id: 'yes', label: 'Yes, rotate it', then: 'every member gets a new hand-over; old keys stop working' }, { id: 'no', label: 'Not now', then: 'the key stays; it is reviewed again in 30 days' }],
      recommendation: 'yes', why: 'One member left the team last week; a rotation closes their access.' },
    { id: 'demo-dec-102', q: 'Send the weekly digest on Mondays instead of Fridays (demo)?', kind: 'split',
      options: [{ id: 'yes', label: 'Mondays', then: 'the digest goes out at 08:00 on Mondays' }, { id: 'no', label: 'Keep Fridays', then: 'nothing changes' }],
      recommendation: 'yes', why: 'Three backers agree, one disagrees and one did not answer in 24 hours, so it comes to you.',
      backings: [
        bk('sec', 'agree', 'The digest carries no keys or contacts; the day changes nothing for security.'),
        bk('con', 'agree', 'Most board items are due early in the week; a Monday digest lists them in time.'),
        bk('pm', 'disagree', 'Monday 08:00 clashes with the invite run; move it to 10:00 or keep Friday.'),
        bk('mae', 'noanswer', 'Asked 30 Nov, 14:00; no answer by 1 Dec, 14:00.'),
        bk('his', 'agree', 'Friday digests were opened least in the last four weeks.')] },
    { id: 'demo-dec-103', q: 'Show The Board as the default design for members (demo)?', kind: 'delegated', at: NOW - 8 * 60e3, effective: NOW + 4 * H - 8 * 60e3,
      options: [{ id: 'yes', label: 'Yes', then: 'members see the lead board as columns by stage; each can switch back on You' }, { id: 'no', label: 'No', then: 'members keep The Day as their default design' }],
      option: 'yes', undo: 'members go back to The Day as their default; anyone who chose The Board keeps it',
      why: 'Members who own leads asked where deals stand; the board answers it at a glance. Each member can switch back, so it is reversible.',
      evidence: ['Sherpa walk of The Board, 390 and 1440 px', 'Ledger crm-ux-005 and the designs-and-themes spec', 'Five agreeing backings, signed'],
      backings: [
        bk('sec', 'agree', 'A layout change only; no data, keys or access change.'),
        bk('con', 'agree', 'Matches org-task0019, which I agreed.'),
        bk('pm', 'agree', 'No regressions at 390 or 1440 px; axe adds nothing.', { by: 'cl-1.crm.qa', why: 'cl-1.crm.pm asked this decision' }),
        bk('mae', 'agree', 'Fine for every account; members can switch back.'),
        bk('his', 'agree-with-conditions', 'Agree, if each member\'s own choice in their UX file stays above the default.')] },
    { id: 'demo-dec-104', q: 'Archive follow-ups older than 90 days (demo)?', kind: 'delegated', at: NOW - 30 * H, effective: NOW - 26 * H,
      options: [{ id: 'yes', label: 'Archive them', then: 'follow-ups older than 90 days move to Archived; nothing is deleted' }, { id: 'no', label: 'Keep them', then: 'all follow-ups stay on the list' }],
      option: 'yes', undo: 'the archived follow-ups come back to the list, as they were',
      why: 'The follow-up list had 212 entries, 160 of them older than 90 days; archived entries stay searchable.',
      evidence: ['Follow-ups count by age, demo vault', 'Archive keeps every record (no deletes)'],
      backings: [bk('sec', 'agree', 'Nothing is deleted; access is unchanged.'), bk('con', 'agree', 'The list answers "what needs me" again.'), bk('pm', 'agree', 'Shorter list, nothing lost.'),
        bk('mae', 'agree', 'An archive flag, not a move of files.', { by: 'cl-1.crm.ontologist', why: 'cl-1.maestro was blocked' }), bk('his', 'agree', 'Archived items keep their full history.')] },
    { id: 'demo-dec-105', q: 'Rename "Hot list" to "Onboarding" in the menu (demo)?', kind: 'delegated', at: NOW - 50 * H, effective: NOW - 46 * H,
      reversed: { at: NOW - 20 * H, note: 'Hot list is the word the team uses.' },
      options: [{ id: 'yes', label: 'Rename it', then: 'the menu says Onboarding' }, { id: 'no', label: 'Keep Hot list', then: 'the menu keeps saying Hot list' }],
      option: 'yes', undo: 'the menu says Hot list again',
      why: 'New members did not know what Hot list meant.',
      evidence: ['Sherpa cold walk 02'],
      backings: ['sec', 'con', 'pm', 'mae', 'his'].map((k) => bk(k, 'agree', 'Clearer for a newcomer.')) },
  ];
}
