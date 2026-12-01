/**
 * @module crm-base
 * @version 1.0.0
 * A small base for CRM components, following coding.sgit.ai's component contract (SgComponent): each component is
 * three files with one basename (.js behaviour, .html markup, .css styles) beside each other; it locates them from
 * static jsUrl = import.meta.url; subclasses override onReady(), never connectedCallback. Swap this base for
 * SgComponent when the CRM loads it. No framework, no build step. Data comes in as properties, never from markup.
 * By cl-1.crm.design, 1 Dec 2026, for cl-1.crm.admin-dev.
 */
export class CrmComponent extends HTMLElement {
    static jsUrl = import.meta.url;
    get resourceName() { return this.constructor.resourceName; }
    get baseUrl() { return new URL('.', this.constructor.jsUrl); }
    async connectedCallback() {
        if (this._ready) return;
        const root = this.attachShadow({ mode: 'open' });
        const [html] = await Promise.all([fetch(new URL(`${this.resourceName}.html`, this.baseUrl)).then((r) => r.text())]);
        const link = document.createElement('link');
        link.rel = 'stylesheet'; link.href = new URL(`${this.resourceName}.css`, this.baseUrl).href;
        root.append(link);
        const tpl = document.createElement('template'); tpl.innerHTML = html;
        root.append(tpl.content.cloneNode(true));
        this._ready = true;
        this.onReady();
    }
    onReady() {}
    $(sel) { return this.shadowRoot.querySelector(sel); }
    emit(name, detail) { this.dispatchEvent(new CustomEvent(`crm:${name}`, { detail, bubbles: true, composed: true })); }
    text(el, value) { el.textContent = value ?? ''; return el; }
}
