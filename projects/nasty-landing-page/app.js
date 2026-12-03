/* NASTY landing page, draft v07 — portfolio copy (Learn More spotlights; the browse lists are in shop.js).
   Plain JS, no framework, no build step. Store links removed: collection buttons scroll within
   this page, device buttons scroll to the system list, no product URLs, no checkout. */
(() => {
  'use strict';

  /* ---------------- portfolio: every link stays on this page ---------------- */

  const ALLOWED_ICONS = ['peppermint', 'spearmint', 'menthol', 'ice', 'strawberry', 'blueberry', 'raspberry', 'cherry', 'lime', 'lemon',
    'dragon-fruit', 'mango', 'peach', 'apple', 'grape', 'kiwi', 'passion-fruit', 'guava', 'watermelon', 'pineapple', 'blackcurrant', 'mixed-berries'];

  // Same four meters, same order, on both lines. Only the third label differs.
  const METERS = {
    pods: [['sweetness', 'Sweetness'], ['coolness', 'Coolness'], ['boldness_or_flavour', 'Boldness'], ['throat_hit', 'Throat hit']],
    eliquid: [['sweetness', 'Sweetness'], ['coolness', 'Coolness'], ['boldness_or_flavour', 'Strength'], ['throat_hit', 'Throat hit']],
  };

  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const EASE = 'cubic-bezier(.2,.8,.2,1)';   // ease-out, no overshoot
  const SWAP_IN = 260, SWAP_OUT = 200, TRAVEL = 8;

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* ---------------- data ---------------- */
  async function loadData() {
    if (window.NASTY_FLAVOURS && window.NASTY_ASSETS) return { flavours: window.NASTY_FLAVOURS, assets: window.NASTY_ASSETS };
    const [f, a] = await Promise.all([fetch('data/flavours.json').then((r) => r.json()), fetch('assets.json').then((r) => r.json())]);
    return { flavours: f, assets: a };
  }
  let ASSETS = {};
  const asset = (key) => (ASSETS[key] && ASSETS[key].path) || null;

  /* ---------------- logos and hero images ---------------- */
  function renderLogos() {
    $$('.logo-slot').forEach((el) => {
      const p = asset(el.dataset.logo), h = +el.dataset.h;
      if (!p) return;
      el.style.height = h + 'px';
      // Logo files are pre-exported in #CDFA02 / #FFFFFF. Never recoloured here.
      el.innerHTML = `<img src="${esc(p)}" alt="${esc(el.dataset.alt || el.dataset.label)}" height="${h}" style="height:${h}px;width:auto">`;
    });
  }
  function renderAssetImages() {
    $$('img[data-asset]').forEach((img) => { const p = asset(img.dataset.asset); if (p) img.src = p; else img.remove(); });
  }

  /* ---------------- going to a section: it takes over the screen, centred ---------------- */
  function siteHeaderH() { return parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--site-header-h')) || 0; }
  function goSection(id) {
    const sec = document.getElementById(id);
    if (!sec) return;
    const behavior = reduceMotion.matches ? 'auto' : 'smooth';
    const fits = sec.offsetHeight <= innerHeight - siteHeaderH() + 1;
    // A section that fits the screen is centred. One taller than the screen (phones, zoom) starts at its top.
    sec.scrollIntoView({ behavior, block: fits && !siteHeaderH() ? 'center' : 'start' });
    history.replaceState(null, '', '#' + id);
  }

  /* ---------------- collection links ---------------- */
  function wireCollections() {
    // Portfolio: no store to link to. "Shop All" buttons scroll to the flavour explorer instead.
    $$('[data-collection]').forEach((a) => {
      const target = a.dataset.collection === 'pods' ? 'pods' : 'eliquid';
      a.href = '#' + target;
      a.dataset.go = target;
    });
  }

  function setViewButton(btn, f) {
    if (btn.classList.contains('shop-this')) {   // v04: quiet link that jumps to this flavour's row in the shop list
      btn.dataset.slug = f.slug; btn.dataset.line = f.line === 'pods' ? 'pods' : 'og';
      btn.href = `#qo-${btn.dataset.line}-${f.slug}`;
      btn.setAttribute('aria-label', `Shop This Flavour, ${f.short || f.name}`);
      return;
    }
    if (f.product_url) {
      btn.href = f.product_url;
      btn.target = '_blank'; btn.rel = 'noopener noreferrer';   // product pages open in a new tab
      btn.removeAttribute('aria-disabled');
    } else {
      btn.removeAttribute('href');
      btn.setAttribute('aria-disabled', 'true');
    }
  }

  /* ---------------- meters: built once, then only the dots change (they never move) ---------------- */
  function buildMeters(root, line) {
    root.innerHTML = METERS[line].map(([key, label]) =>
      `<div class="meter" data-key="${key}"><dt>${label}</dt><dd role="img">${'<span class="dot"></span>'.repeat(5)}</dd></div>`).join('');
  }
  function setMeters(root, line, m) {
    METERS[line].forEach(([key, label]) => {
      const el = $(`.meter[data-key="${key}"]`, root), v = m[key], missing = v == null;
      el.classList.toggle('is-missing', missing);
      $$('.dot', el).forEach((d, i) => d.classList.toggle('on', !missing && i < v));
      $('dd', el).setAttribute('aria-label', missing ? `${label}: not sourced yet` : `${label}: ${v} out of 5`);
    });
  }

  function notesHTML(notes) {
    // v06: the ice cube on every pod and every e-liquid (same rule as the shop lists), up to 4 icons
    const list = (notes || []).filter((n) => ALLOWED_ICONS.includes(n) && n !== 'ice').slice(0, 3).concat('ice');
    if (!list.length) return '<li class="notes-empty">Key notes to come</li>';
    return list.map((n) => {
      const label = n.replaceAll('-', ' ').replace(/^./, (c) => c.toUpperCase());
      return `<li><span class="note-ico"><svg aria-hidden="true"><use href="#i-${n}"></use></svg></span><span class="note-lbl">${label}</span></li>`;
    }).join('');
  }

  /* ---------------- swaps: quick cross-fade, 8px travel, interruptible, no overshoot ---------------- */
  function swapLayer(container, html) {
    const quick = reduceMotion.matches;
    $$('.layer', container).forEach((l) => {
      const from = getComputedStyle(l).opacity;          // restart from where it is now
      l.getAnimations().forEach((a) => a.cancel());
      const out = l.animate([{ opacity: from }, { opacity: 0 }], { duration: SWAP_OUT, easing: EASE, fill: 'forwards' });
      out.onfinish = () => l.remove();
    });
    const next = document.createElement('div');
    next.className = 'layer'; next.innerHTML = html;
    container.appendChild(next);
    next.animate(quick ? [{ opacity: 0 }, { opacity: 1 }]
      : [{ opacity: 0, transform: `translateY(${TRAVEL}px)` }, { opacity: 1, transform: 'none' }],
    { duration: SWAP_IN, easing: EASE, fill: 'both' });
  }
  function fadeText(el, text) {
    if (el.textContent === text) return;
    const from = el.getAnimations().length ? +getComputedStyle(el).opacity : 0;   // interrupt: continue from the current value
    el.getAnimations().forEach((a) => a.cancel());
    el.textContent = text;
    const quick = reduceMotion.matches;
    el.animate(quick ? [{ opacity: from }, { opacity: 1 }]
      : [{ opacity: from, transform: `translateY(${TRAVEL * (1 - from)}px)` }, { opacity: 1, transform: 'none' }],
    { duration: SWAP_IN, easing: EASE });
  }

  /* ---------------- picker: radiogroup with roving tabindex ---------------- */
  function buildPicker(root, items, renderArt, onSelect) {
    root.innerHTML = items.map((f) => `<button type="button" class="pick" role="radio" aria-checked="false" tabindex="-1" data-id="${f.id}">
        <span class="art">${renderArt(f)}</span><span class="lbl" data-full="${esc(f.name)}" data-short="${esc(f.short || f.name)}">${esc(f.name)}</span></button>`).join('');
    const radios = () => $$('.pick[role="radio"]', root);
    const select = (el, focus) => {
      radios().forEach((c) => { const on = c === el; c.setAttribute('aria-checked', on); c.tabIndex = on ? 0 : -1; });
      if (focus) el.focus();
      onSelect(el.dataset.id);
    };
    root.addEventListener('click', (e) => { const c = e.target.closest('.pick[role="radio"]'); if (c) select(c, false); });
    root.addEventListener('keydown', (e) => {
      const list = radios(); const i = list.indexOf(document.activeElement); if (i < 0) return;
      const cols = getComputedStyle(root).gridTemplateColumns.split(' ').length;
      const step = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: cols, ArrowUp: -cols, Home: -i, End: list.length - 1 - i }[e.key];
      if (step === undefined) return;
      e.preventDefault();
      select(list[Math.max(0, Math.min(list.length - 1, i + step))], true);
    });
    return { select: (id) => { const c = $(`.pick[data-id="${id}"]`, root); if (c) select(c, false); } };
  }

  /* Reserve the description height for the longest text of the line, so nothing below it ever moves. */
  function reserveDesc(el, texts) {
    const probe = el.cloneNode(false);
    probe.removeAttribute('id');
    Object.assign(probe.style, { position: 'absolute', visibility: 'hidden', left: '-9999px', top: '0', minHeight: '0', width: el.clientWidth + 'px' });
    el.parentNode.appendChild(probe);
    let max = 0;
    texts.forEach((t) => { probe.textContent = t; max = Math.max(max, probe.offsetHeight); });
    probe.remove();
    el.style.minHeight = `max(calc(3 * 1.45em), ${max}px)`;
  }

  /* The pod stands on the floor above the dock and below the name: app measures both. */
  function measureStage(stage) {
    const dock = $('.dock', stage), title = $('.stage-title', stage);
    const badges = $('.stage-badges', stage), space = $('.badge-space', stage);
    if (badges && space) {   // keep the name out from under the ClearTech / nicotine badges
      space.style.width = Math.max(0, title.offsetLeft + title.offsetWidth - badges.offsetLeft + 12) + 'px';
      space.style.height = Math.max(0, badges.offsetTop + badges.offsetHeight - title.offsetTop + 4) + 'px';
    }
    stage.style.setProperty('--dock-h', dock.offsetHeight + 14 + 'px');
    stage.style.setProperty('--title-h', title.offsetTop + title.offsetHeight + 'px');
    placeRenders(stage);
  }

  /* Pod scene renders: place each render so the whole pod fits the free band between the name and the dock.
     The band is the same for every flavour (room for a two-line name), so every pod is shown at the same height, in full. */
  const GAP = 16;
  function placeRenders(stage) {
    const imgs = $$('img.render', stage);
    if (!imgs.length) return;
    const title = $('.stage-title', stage), eyebrow = $('.eyebrow', title), name = $('.fl-name', title), dock = $('.dock', stage);
    const cs = getComputedStyle(name), lh = parseFloat(cs.lineHeight) || parseFloat(cs.fontSize) * 1.06;
    const top = title.offsetTop + eyebrow.offsetHeight + parseFloat(cs.marginTop) + Math.max(2 * lh, name.offsetHeight) + GAP;
    const bottom = dock.offsetTop - GAP;
    stage.style.setProperty('--band-top', top + 'px');
    imgs.forEach((img) => {
      const [t, b, cx] = JSON.parse(img.dataset.box);
      const h = (bottom - top) / (b - t), w = h * 1100 / 1365;
      Object.assign(img.style, { height: h + 'px', width: w + 'px', top: (top - t * h) + 'px', left: (stage.clientWidth / 2 - cx * w) + 'px' });
    });
  }

  /* ---------------- one controller for both lines ---------------- */
  function initLine(p, items, opts) {
    const byId = Object.fromEntries(items.map((f) => [f.id, f]));
    const desc = $(`#${p}-desc`), meters = $(`#${p}-meters`), stage = $(`#${p}-stage`);
    buildMeters(meters, opts.line);
    let current = null;

    function show(id) {
      if (id === current) return; current = id;
      const f = byId[id];
      swapLayer($(`#${p}-layers`), opts.stageHTML(f));
      fadeText($(`#${p}-name`), opts.name(f));
      fadeText(desc, f.blurb || 'Description to come');
      $(`#${p}-notes`).innerHTML = notesHTML(f.key_notes);
      const vb = $(`#${p}-view`); if (vb) setViewButton(vb, f);   // v07: no per-flavour link; the panel button scrolls to the list
      setMeters(meters, opts.line, f.meters);
      measureStage(stage);
    }

    const picker = $(`#${p}-picker`);
    const ctl = buildPicker(picker, items, opts.tileArt, show);
    if (opts.shopTile) picker.insertAdjacentHTML('beforeend', opts.shopTile);

    // A name that does not fit the two-line slot shows its short form (e.g. "Slow Blow"); the full name stays in the accessible label.
    const fitLabels = () => $$('.pick .lbl[data-full]', picker).forEach((l) => {
      l.textContent = l.dataset.full; l.parentNode.setAttribute('aria-label', l.dataset.full);
      if (l.scrollHeight > l.clientHeight + 1) l.textContent = l.dataset.short;
    });
    const relayout = () => { fitLabels(); reserveDesc(desc, items.map((f) => f.blurb || 'Description to come')); measureStage(stage); };
    new ResizeObserver(relayout).observe(desc.parentNode);
    relayout();
    ctl.select(opts.first.id);
  }

  /* ---------------- hero tiles, switch ---------------- */
  function wireNavigation() {
    // Every [data-go] button (hero tiles, "Shop Pods / Shop E-Liquid / Shop Versa X System" in Learn More, the e-liquid
    // picker's last tile) scrolls within this page. Delegated, so buttons rendered later work too. Tile clicks skip links.
    document.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (!b) return; e.preventDefault(); goSection(b.dataset.go); });
    // A click anywhere else on the tile = Shop (the tile's data-target).
    $$('.tile').forEach((t) => t.addEventListener('click', (e) => {
      if (e.target.closest('a, button')) return;
      e.preventDefault();
      goSection(t.dataset.target);
    }));
    $$('.seg[data-section]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); goSection(a.dataset.section); }));

    const segs = $$('.seg[data-section]');
    const set = (id) => segs.forEach((s) => {
      const on = s.dataset.section === id;
      s.classList.toggle('is-active', on);
      if (on) s.setAttribute('aria-current', 'true'); else s.removeAttribute('aria-current');
    });
    const seen = new Map();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => seen.set(e.target.id, e.intersectionRect.height / innerHeight));   // share of the SCREEN, so tall sections count
      let best = null, max = 0;
      seen.forEach((r, id) => { if (r > max) { max = r; best = id; } });
      set(max > 0.25 ? best : null);
    }, { threshold: Array.from({ length: 41 }, (_, i) => i / 40) });
    ['shop-pods', 'shop-eliquid', 'learn'].forEach((id) => io.observe(document.getElementById(id)));
    addEventListener('scroll', () => { $('#tip').hidden = true; }, { passive: true });
  }

  /* ---------------- compatible device: colour picker ---------------- */
  const DEVICES = [
    { id: 'venom-green', name: 'Venom Green', swatch: '#A5BB3B' },
    { id: 'phantom-black', name: 'Phantom Black', swatch: '#141415' },
  ];
  function initDevice() {
    const root = $('#dev-swatches'), layers = $('#dev-layers'), view = $('#dev-view');   // in the Versa X system row
    if (!root) return;
    root.innerHTML = DEVICES.map((d) => `<button type="button" class="swatch" role="radio" aria-checked="false" tabindex="-1" data-id="${d.id}"><span class="sw" style="background:${d.swatch}" aria-hidden="true"></span>${d.name}</button>`).join('');
    const show = (d) => {
      const p = asset(`device.${d.id}`);
      // A photo only when we have one; otherwise an honest placeholder, never a recoloured fake.
      swapLayer(layers, p ? `<img src="${esc(p)}" alt="Nasty Versa X device in ${esc(d.name)}" decoding="async">`
        : `<div class="dev-ph"><span><b></b>${esc(d.name)} photo to come</span></div>`);
      if (view) { view.href = '#shop-pods'; view.removeAttribute('target'); view.removeAttribute('rel'); view.setAttribute('aria-label', `See the Versa X system, ${d.name}`); }
    };
    const select = (el, focus) => {
      $$('.swatch', root).forEach((b) => { const on = b === el; b.setAttribute('aria-checked', on); b.tabIndex = on ? 0 : -1; });
      if (focus) el.focus();
      show(DEVICES.find((d) => d.id === el.dataset.id));
    };
    root.addEventListener('click', (e) => { const b = e.target.closest('.swatch'); if (b) select(b, false); });
    root.addEventListener('keydown', (e) => {
      if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) return;
      e.preventDefault();
      const list = $$('.swatch', root), i = list.indexOf(document.activeElement);
      select(list[(i + (e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : list.length - 1)) % list.length], true);
    });
    select($('.swatch', root), false);
  }

  /* ---------------- boot ---------------- */
  loadData().then(({ flavours, assets }) => {
    ASSETS = assets;
    renderLogos();
    renderAssetImages();
    wireCollections();
    wireNavigation();
    initDevice();

    const pods = flavours.filter((f) => f.line === 'pods');
    initLine('pods', pods, {
      line: 'pods', first: pods[0],
      name: (f) => f.name,
      // The scene render when there is one; otherwise the cut-out pod on the neutral studio.
      stageHTML: (f) => {
        const r = asset(`${f.id}.render`), s = asset(`${f.id}.front`);
        $('#pods-stage').classList.toggle('has-render', !!(r && f.render_box));
        if (r && f.render_box) return `<img class="render" data-box="${esc(JSON.stringify(f.render_box))}" src="${esc(r)}" alt="Nasty Versa X ${esc(f.name)} pod with ${esc(f.name.toLowerCase())}" width="1100" height="1365" decoding="async">`;
        return s ? `<img src="${esc(s)}" alt="Nasty Versa X ${esc(f.name)} pod" width="302" height="884" decoding="async">` : '';
      },
      tileArt: (f) => { const t = asset(`${f.id}.thumb`); return t ? `<img src="${esc(t)}" alt="" width="51" height="150" decoding="async">` : ''; },
    });

    const og = flavours.filter((f) => f.line === 'eliquid');
    initLine('og', og, {
      line: 'eliquid', first: og.find((f) => f.slug === 'bad-blood') || og[0],
      name: (f) => f.short || f.name,
      // Stage card shown exactly as imported: its own background, no extra effects.
      stageHTML: (f) => { const s = asset(`${f.id}.stage`); return s ? `<img src="${esc(s)}" alt="Nasty Juice ${esc(f.name)} 30 mL bottle" width="1100" height="1424" decoding="async">` : ''; },
      tileArt: (f) => { const t = asset(`${f.id}.front`); return t ? `<img src="${esc(t)}" alt="" width="219" height="599" decoding="async">` : ''; },
      shopTile: `<a class="pick pick-shop" href="#shop-eliquid" data-go="shop-eliquid"><span class="art"><span class="go" aria-hidden="true"><svg class="chev"><use href="#chev"/></svg></span></span><span class="lbl">Browse E-Liquid</span></a>`,
    });
  }).catch((err) => {
    console.error('Could not load data. Run tools/build_data.py, or open via a local server.', err);
  });
})();
