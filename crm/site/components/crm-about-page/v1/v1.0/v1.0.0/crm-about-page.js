/**
 * @module crm-about-page
 * @version 1.0.0
 * "About this page": a button that opens a side panel over the page, without leaving it, with what we know about the
 * page from its record (crm.page-workflow/1 in crm/admin/page-workflows/<id>.json, plus ux_level from the ontologist).
 * Attribute: page-id. Property: record = { page, name?, question, ux_level, versions: [{ v }], open_comments?, next? }.
 * The page passes the record in; the component never fetches data. Esc closes; focus returns to the button.
 */
import { CrmComponent } from '../../../../crm-base/v1/v1.0/v1.0.0/crm-base.js';

const LEVELS = ['Broken', 'Works', 'Clean', 'Answers its question', 'Proven', 'Exemplary'];
export class CrmAboutPage extends CrmComponent {
    static jsUrl = import.meta.url;
    static resourceName = 'crm-about-page';
    _r = null;
    set record(v) { this._r = v; if (this._ready) this.render(); }
    get record() { return this._r; }
    onReady() {
        const fab = this.$('[data-action="toggle"]'), panel = this.$('.panel');
        const close = () => { panel.hidden = true; fab.setAttribute('aria-expanded', 'false'); fab.focus(); };
        fab.addEventListener('click', () => { if (!panel.hidden) return close(); panel.hidden = false; fab.setAttribute('aria-expanded', 'true'); this.$('[data-action="close"]').focus(); });
        this.$('[data-action="close"]').addEventListener('click', close);
        this.shadowRoot.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !panel.hidden) close(); });
        this.render();
    }
    render() {
        const r = this._r || {}, id = r.page || this.getAttribute('page-id') || '';
        this.text(this.$('[data-role="name"]'), r.name || id);
        this.text(this.$('[data-role="question"]'), r.question || 'Not written yet: this page has no record.');
        this.text(this.$('[data-role="id"]'), id);
        this.text(this.$('[data-role="level"]'), Number.isInteger(r.ux_level) ? `U${r.ux_level} ${LEVELS[r.ux_level]}` : 'Not placed yet');
        this.text(this.$('[data-role="version"]'), r.versions?.[0]?.v || '–');
        this.text(this.$('[data-role="open"]'), String(r.open_comments ?? 0));
        this.$('[data-role="next-box"]').hidden = !r.next;
        this.text(this.$('[data-role="next"]'), r.next || '');
        this.$('[data-role="full"]').href = `/admin/pages/${encodeURIComponent(id)}/`;
    }
}
customElements.define('crm-about-page', CrmAboutPage);
