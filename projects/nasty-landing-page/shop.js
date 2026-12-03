/* NASTY landing page, draft v07 — portfolio copy: browse-only flavour lists.
   Replaces the quick-order shop lists. No prices, no quantity steppers, no cart bar,
   no cart posting. Rows show the flavour, its key-note icons and its strength,
   and "Shop This Flavour" still jumps to the row. Plain JS, no framework. */
(() => {
  'use strict';
  const SHOP = window.NASTY_SHOP;
  if (!SHOP || !document.getElementById('qo-pod-list')) return;

  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const label = (n) => n.replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());

  /* ---------- data layer: sort ONCE by title, A to Z, ignoring case ---------- */
  const byTitle = (a, b) => a.title.localeCompare(b.title, 'en', { sensitivity: 'base' });
  const listed = SHOP.products.filter((p) => !/^sample of/i.test(p.title));   // never list the "SAMPLE OF ..." products
  const pods = listed.filter((p) => p.line === 'pods').sort(byTitle);
  const sys = listed.filter((p) => p.line === 'sys').sort(byTitle);
  const og = listed.filter((p) => p.line === 'og').sort(byTitle);
  const WORDS = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
  $$('[data-qo-count="pods"]').forEach((e) => { e.textContent = pods.length; });
  $$('[data-qo-count="og"]').forEach((e) => { e.textContent = WORDS[og.length] || og.length; });

  /* ---------- rows: thumbnail, name, key notes, strength — no price, no stepper ---------- */
  const notesHTML = (p) => !p.notes || !p.notes.length ? '' : `<ul class="qo-notes" aria-label="Key notes: ${esc(p.notes.map(label).join(', '))}">${p.notes.map((n) => `<li title="${esc(label(n))}"><svg aria-hidden="true"><use href="#i-${esc(n)}"/></svg></li>`).join('')}</ul>`;
  const chipsHTML = (p) => `<div class="qo-chips">${p.variants.map((v) => `<span class="qo-chip">${esc(v.label)}</span>`).join('')}</div>`;
  function row(p) {
    return `<li class="qo-row qo-browse" id="qo-${esc(p.line)}-${esc(p.id)}" data-id="${esc(p.id)}" data-handle="${esc(p.handle)}">
      <div class="qo-th"><img src="${esc(p.image_local)}" alt="" width="56" height="56" loading="lazy" decoding="async"></div>
      <div class="qo-mid"><div class="qo-nmi"><div class="qo-nm"><h3${p.shown ? ` aria-label="${esc(p.title)}${p.pill ? ', ' + esc(p.pill) : ''}"` : ''}>${esc(p.shown || p.title)}${p.note ? `<span class="qo-sub2">${esc(p.note)}</span>` : ''}${p.pill ? `<span class="qo-pill">${esc(p.pill)}</span>` : ''}</h3></div>${p.line === 'sys' ? '' : notesHTML(p)}</div></div>
      <div class="qo-rt">${chipsHTML(p)}</div></li>`;
  }
  const podList = $('#qo-pod-list'), ogList = $('#qo-og-list'), sysList = $('#qo-sys-list');
  podList.innerHTML = pods.map(row).join('');
  ogList.innerHTML = og.map(row).join('');
  // Versa X system: only what the data returns; nothing returned = no heading, block or link
  if (sys.length) {
    sysList.innerHTML = sys.map(row).join('');
  } else $('#qo-sys-block').remove();
  // two columns from 1280: left column first, then right
  [podList].forEach((l) => {
    if (!l) return;
    const n = Math.ceil(l.children.length / 2); l.style.setProperty('--rows', n);
    if (l.children[n]) l.children[n].classList.add('qo-colstart');
  });

  /* ---------- "Shop This Flavour" in Learn More: jump to that flavour's row ---------- */
  function focusRow(line, slug) {
    const r = document.getElementById(`qo-${line}-${slug}`); if (!r) return false;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    r.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' });
    setTimeout(() => { r.classList.add('qo-flash'); setTimeout(() => r.classList.remove('qo-flash'), 1200); }, reduce ? 0 : 450);
    return true;
  }
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a.shop-this[data-slug]'); if (!a) return;
    if (focusRow(a.dataset.line, a.dataset.slug)) e.preventDefault();
  });

  // "How the system fits together" and other in-page jumps: same smooth scroll as the rest of the page
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-qo-go]'); if (!a) return;
    const t = document.getElementById(a.dataset.qoGo); if (!t) return;
    e.preventDefault(); t.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  });
})();
