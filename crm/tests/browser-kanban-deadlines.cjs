// Standalone keyboard check of the web board renderer and stylesheet.
// Run with node crm/tests/browser-kanban-deadlines.cjs and Playwright.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');

async function main() {
  const { TASK_STAGES } = await import('../model/crm.mjs');
  const { boardPage } = await import('../site/tasks-board.mjs');
  const tasks = [
    { id: 't-0043', stage: 'waiting', title: 'Check agenda', owner: 'Dev', next_step: 'Confirm the slot', next_step_due: '2025-02-29' },
    { id: 't-0042', stage: 'waiting', title: 'Offer dates', owner: 'Design', next_step: 'Select two dates', next_step_due: '2027-01-02' },
  ];
  const board = boardPage(tasks, TASK_STAGES, { esc: String, today: '2027-01-02' });
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM });
  try {
    for (const width of [320, 390, 600, 601, 760, 901, 991, 992, 1366]) {
      const page = await browser.newPage({ viewport: { width, height: 780 }, offline: true });
      await page.setContent('<!doctype html><main>' + board + '</main>');
      await page.addStyleTag({ path: path.join(__dirname, '../site/style.css') });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), String(width));
      await page.getByRole('link', { name: 'List', exact: true }).focus();
      for (const [id, words] of [['t-0042', 'Due 2027-01-02'], ['t-0043', 'Check due date']]) {
        await page.keyboard.press('Tab');
        const focused = await page.evaluate(() => {
          const link = document.activeElement;
          const rect = link.getBoundingClientRect();
          const board = document.querySelector('.kb').getBoundingClientRect();
          return {
            hash: link.hash,
            description: document.getElementById(link.getAttribute('aria-describedby'))?.innerText,
            visible: rect.left >= board.left && rect.right <= board.right && rect.top >= 0 && rect.bottom <= innerHeight,
          };
        });
        assert.equal(focused.hash, '#/task/' + id);
        assert.ok(focused.visible, width + ' px, ' + id);
        assert.ok(focused.description.includes(words), focused.description);
      }
      await page.keyboard.press('Enter');
      assert.equal(await page.evaluate(() => location.hash), '#/task/t-0043');
      await page.close();
    }
    console.log('PASS: deadline order, descriptions and keyboard navigation at nine widths');
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
