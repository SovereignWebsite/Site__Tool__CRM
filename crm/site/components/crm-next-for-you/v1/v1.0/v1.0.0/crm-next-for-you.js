/**
 * @module crm-next-for-you
 * @version 1.0.0
 * One task at a time for the person, from the model's nextForYou(v, person) items. Hidden when nothing is actionable.
 * Properties: items = [{ id, title, why, action: { label, href? }, done_when: { kind } }]. A task with no way to finish is
 * never given to this component (the model's refused list). Events: crm:next-act { id, href } when the button is pressed,
 * crm:next-done { id } when done_when.kind is 'clicked' or 'mark_done' (the page writes the record and passes new items).
 */
import { CrmComponent } from '../../../../crm-base/v1/v1.0/v1.0.0/crm-base.js';

export class CrmNextForYou extends CrmComponent {
    static jsUrl = import.meta.url;
    static resourceName = 'crm-next-for-you';
    _items = [];
    set items(v) { this._items = Array.isArray(v) ? v : []; if (this._ready) this.render(); }
    get items() { return this._items; }
    onReady() {
        this.$('[data-action="do"]').addEventListener('click', () => {
            const cur = this._items[0]; if (!cur) return;
            this.emit('next-act', { id: cur.id, href: cur.action?.href || null });
            if (['clicked', 'mark_done'].includes(cur.done_when?.kind)) this.emit('next-done', { id: cur.id });
        });
        this.render();
    }
    render() {
        const [cur, ...rest] = this._items;
        const card = this.$('[data-role="card"]');
        card.hidden = !cur;
        this.hidden = !cur;
        if (!cur) return;
        this.text(this.$('[data-role="title"]'), cur.title);
        this.text(this.$('[data-role="why"]'), cur.why);
        this.text(this.$('[data-role="label"]'), cur.done_when?.kind === 'mark_done' ? 'Mark done' : cur.action?.label || 'Open');
        const after = this.$('[data-role="after"]'), list = this.$('[data-role="after-list"]');
        list.replaceChildren(...rest.slice(0, 2).map((t) => this.text(document.createElement('li'), t.title)));
        after.hidden = rest.length === 0;
    }
}
customElements.define('crm-next-for-you', CrmNextForYou);
