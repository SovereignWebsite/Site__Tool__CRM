/**
 * @module crm-decision-card
 * @version 1.0.1
 * 1.0.1: answer is crm.decision/1's { option, by, at } (a bare option id still works); the id is org, task or id;
 *        the page may set stripIds (a function) to use its own id stripper for titles.
 * One decision (crm.decision/1): waiting for the person, answered by them, or delegated (the `delegated` block of
 * cl-1.crm.decisions' proposal 06). "Decided for you" never looks like "You decided": the kind is set on the host
 * (data-kind = oneway | split | waiting | answered | delegated) and the CSS draws them apart.
 * Properties: decision (the record), now (ms, the clock to read dates against; the demo has its own).
 * Events: crm:decision-answer { id, option }, crm:decision-reverse { id }, crm:decision-challenge { id }.
 * Titles: d.title, else the question with ids stripped (plainTitle); ids only under "Show the record".
 */
import { CrmComponent } from '../../../../crm-base/v1/v1.0/v1.0.0/crm-base.js';

const IDS = /\s*\(?\b(?:org-(?:dec|task)\d+|case-[a-z0-9]+|person-[a-z0-9]+|sha256:[0-9a-f]+|[a-z0-9]{8}(?=\)))\b\)?/g;
const defaultStrip = (s) => String(s || '').replace(IDS, '').replace(/\s{2,}/g, ' ').trim();
export const plainTitle = (d, strip = defaultStrip) => (d.title || strip(d.question));
const answerOf = (d) => (d.answer && typeof d.answer === 'object' ? d.answer.option : d.answer) || null;
const idOf = (d) => d.org || d.task || d.id;
const fmt = (t) => new Date(t).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const hrs = (ms) => { const m = Math.max(0, Math.round(ms / 60e3)); return m >= 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m} min`; };

export class CrmDecisionCard extends CrmComponent {
    static jsUrl = import.meta.url;
    static resourceName = 'crm-decision-card';
    _d = null; now = Date.now(); stripIds = defaultStrip;
    set decision(v) { this._d = v; if (this._ready) this.render(); }
    get decision() { return this._d; }
    onReady() {
        this.shadowRoot.addEventListener('click', (e) => {
            const a = e.target.closest('[data-answer]'); if (a) return this.emit('decision-answer', { id: idOf(this._d), option: a.dataset.answer });
            if (e.target.closest('[data-action="reverse"]')) return this.emit('decision-reverse', { id: idOf(this._d) });
            if (e.target.closest('[data-action="challenge"]')) return this.emit('decision-challenge', { id: idOf(this._d) });
        });
        this.render();
    }
    kind(d) {
        if (d.delegated) return 'delegated';
        if (answerOf(d)) return 'answered';
        if (d.one_way) return 'oneway';
        if (d.split) return 'split';
        return 'waiting';
    }
    render() {
        const d = this._d; if (!d) return;
        const k = this.kind(d), opt = (id) => (d.options || []).find((o) => o.id === id), other = (id) => (d.options || []).find((o) => o.id !== id);
        this.dataset.kind = k;
        const del = d.delegated, state = del ? (del.reversed ? 'reversed' : Date.parse(del.effective_at) > this.now ? 'pending' : 'effect') : (answerOf(d) ? 'answered' : 'waiting');
        this.dataset.state = state;
        this.text(this.$('[data-role="pill"]'), { delegated: 'Decided for you', answered: 'You decided', oneway: 'One way: only you can decide this', split: 'Not five agreeing', waiting: 'Waiting for you' }[k]);
        this.text(this.$('[data-role="state"]'), del ? (state === 'pending' ? `Takes effect in ${hrs(Date.parse(del.effective_at) - this.now)}; reversing now cancels it` : state === 'effect' ? `In effect since ${fmt(del.effective_at)}` : `Reversed by you, ${fmt(del.reversed.at)}`) : '');
        this.text(this.$('[data-role="title"]'), plainTitle(d, this.stripIds));
        const ans = answerOf(d), chosen = del ? opt(del.option) : ans ? opt(ans) : null;
        this.text(this.$('[data-role="outcome"]'), chosen ? `${del ? 'Decided for you' : 'You decided'}: ${chosen.label}. Then ${chosen.then}.` : '');
        const backings = del?.backings || d.backings || [];
        const agree = backings.filter((b) => b.verdict === 'agree' || b.verdict === 'agree-with-conditions').length;
        this.text(this.$('[data-role="meta"]'), del ? `Decided for you by your decisions agent, ${agree} of ${backings.length} agreed. Chose the recommended option on ${fmt(del.at)}${d.rule_until ? `, under your delegation rule, until ${d.rule_until}` : ''}.` : '');
        const box = this.$('[data-role="backers-box"]');
        box.hidden = backings.length === 0; box.open = backings.length > 0 && agree < backings.length;
        this.text(this.$('[data-role="backers-sum"]'), `${agree} of ${backings.length} agreed${agree < backings.length ? ': see who did not' : ''}`);
        this.$('[data-role="backers"]').replaceChildren(...backings.map((b) => {
            const li = document.createElement('li'); li.className = `v-${b.verdict || 'none'}`;
            const who = this.text(document.createElement('span'), `${b.role ? b.role + ': ' : ''}${b.name || b.by_id}${b.verdict ? '' : ' (no answer in 24 h)'}`); who.className = 'who';
            li.append(who, this.text(document.createElement('span'), b.reason || '')); return li;
        }));
        this.text(this.$('[data-role="why"]'), d.why ? `Why: ${d.why}` : '');
        const opts = this.$('[data-role="opts"]');
        opts.replaceChildren(...(!del && !ans ? (d.options || []).map((o) => { const b = this.text(document.createElement('button'), o.label); b.type = 'button'; b.className = o.id === d.recommendation ? 'primary' : 'secondary'; b.dataset.answer = o.id; return b; }) : []));
        const canReverse = del && !del.reversed;
        this.$('[data-action="reverse"]').hidden = !canReverse;
        this.text(this.$('[data-role="undo"]'), canReverse ? `Reversing: ${del.undo || other(del.option)?.then || ''}.` : '');
        this.$('[data-action="challenge"]').hidden = !(ans || del);
        this.text(this.$('[data-role="record"]'), [idOf(d), del ? `delegated by ${del.by_id}` : '', d.under || '', (d.refs || []).join(' · ')].filter(Boolean).join(' · '));
    }
}
customElements.define('crm-decision-card', CrmDecisionCard);
