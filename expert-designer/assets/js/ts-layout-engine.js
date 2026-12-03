/* ================================================================
   TOOLSKIN · LAYOUT ENGINE  (ts-layout-engine.js)
   ----------------------------------------------------------------
   Single namespace: window.tsLayoutEngine
       ├─ init()              boots the editor against #ts-master-layout
       ├─ setGridSystem(N)    switches column system (3 / 8 / 12 / 16)
       ├─ applyPreset(name)   data-driven scaffold loader
       ├─ computeLayout()     reads container px, writes SSOT vars
       ├─ applyClasses(el,…)  deterministic, leak-proof class swap
       └─ exportLayout()      clean Toolskin-only HTML scaffold

   CONTRACT
       • Operates ONLY inside #ts-master-layout (canvas scope).
       • Writes ONLY CSS custom properties on :root + class / data-*
         attributes on elements. NEVER sets element.style.* .
       • Uses ONLY existing Toolskin classes:
             ts-bento, ts-bento__{hero,half,third,quart,wide,full}
             ts-stack, ts-split, ts-grid
             ts-layout-container, ts-nested-block, ts-nested-card
             ts-layout-tag, ts-layout-tag_title, ts-layout-tag_subtitle
       • Reads SSOT tokens written to :root —
             --ts-layout-cols   (N)
             --ts-grid-gap      (px)
             --ts-bento-pad     (px)
             --ts-bento-min-h   (px)
             --ts-col-width     (px, computed)
             --ts-tile-width    (px, computed)
   ================================================================ */
(function () {
  'use strict';

  /* ── SPAN VOCABULARY ─────────────────────────────────────────
     The Toolskin CSS already cascades these span classes per
     [data-ts-cols="N"] at :root, so the JS speaks abstract names
     ('hero','half',…) instead of raw col counts. */
  var SPAN = {
    hero:  'ts-bento__hero',
    half:  'ts-bento__half',
    third: 'ts-bento__third',
    quart: 'ts-bento__quart',
    wide:  'ts-bento__wide',
    full:  'ts-bento__full'
  };
  var SPAN_CLASSES = Object.keys(SPAN).map(function (k) { return SPAN[k]; });
  var LAYOUT_CLASSES = ['ts-stack', 'ts-split', 'ts-grid'];
  var VALID_COLS = [3, 8, 12, 16];

  /* ── DECLARATIVE PRESET MAP ──────────────────────────────────
     Each preset is pure data. No DOM hardcoding.
     `shell` selects the chrome (app/main only).
     `items` is a flat list of tiles ([span], optional inner). */
  var TS_LAYOUT_PRESETS = {
    'app-shell': {
      label: 'App Shell',
      shell: 'app',
      cols: 12, gap: 0, pad: 24, minh: 160,
      items: [
        { span: 'hero',  title: 'Hero Tile', sub: 'L1 · 8 col · 2 rows' },
        { span: 'half',  title: 'Insights',  sub: 'L1 · 4 col · 2 rows' },
        { span: 'third', title: 'Metrics',   sub: 'L1 · span 4' },
        { span: 'quart', title: 'Status',    sub: 'L1 · span 3' },
        { span: 'wide',  inner: 'ts-split',
          children: [
            { title: '← 5fr', sub: 'L2 · split left'  },
            { title: '7fr →', sub: 'L2 · split right' }
          ]
        }
      ]
    },
    'dashboard': {
      label: 'Dashboard',
      shell: 'main',
      cols: 12, gap: 0, pad: 0, minh: 160,
      items: [
        { span: 'full',  title: 'Dashboard Header', sub: 'L1 · full width' },
        { span: 'hero',  title: 'Main Chart',       sub: 'L1 · 8 col · 2 rows' },
        { span: 'half',  title: 'KPIs',             sub: 'L1 · 4 col · 2 rows' },
        { span: 'third', title: 'Widget A',         sub: 'L1 · span 4' },
        { span: 'third', title: 'Widget B',         sub: 'L1 · span 4' },
        { span: 'third', title: 'Widget C',         sub: 'L1 · span 4' }
      ]
    },
    'landing': {
      label: 'Landing Page',
      shell: 'main',
      cols: 12, gap: 24, pad: 32, minh: 120,
      items: [
        { span: 'full',  title: 'Navigation', sub: 'ts-bento__full · full width' },
        { span: 'full',  inner: 'ts-split',
          children: [
            { title: 'Hero · 5fr',    sub: 'Headline + CTA'    },
            { title: 'Visual · 7fr',  sub: 'Feature imagery'   }
          ]
        },
        { span: 'third', title: 'Feature 1', sub: 'L1 · span 4' },
        { span: 'third', title: 'Feature 2', sub: 'L1 · span 4' },
        { span: 'third', title: 'Feature 3', sub: 'L1 · span 4' },
        { span: 'full',  title: 'CTA Zone',  sub: 'ts-bento__full · full width' }
      ]
    },
    'bento': {
      label: 'Bento Canvas',
      shell: 'main',
      cols: 12, gap: 0, pad: 0, minh: 200,
      items: [
        { span: 'hero',  title: 'A · Hero', sub: 'span 8 · 2 rows' },
        { span: 'half',  title: 'B · Half', sub: 'span 4 · 2 rows' },
        { span: 'third', title: 'C',        sub: 'span 4' },
        { span: 'quart', title: 'D',        sub: 'span 3' },
        { span: 'wide',  title: 'E · Wide', sub: 'span 5' },
        { span: 'full',  title: 'F · Full', sub: '1 / -1' }
      ]
    },
    'split': {
      label: 'Split View',
      shell: 'main',
      cols: 12, gap: 24, pad: 24, minh: 400,
      items: [
        { span: 'full',  inner: 'ts-split',
          children: [
            { title: 'Left · 5fr',  sub: 'Primary content area'   },
            { title: 'Right · 7fr', sub: 'Secondary / media area' }
          ]
        }
      ]
    }
  };

  /* ── STATE ──────────────────────────────────────────────────── */
  var state = {
    cols: 12, gap: 0, pad: 24, minh: 160,
    overlay: false,
    preset: 'app-shell',
    selected: null
  };

  /* ── DOM SHORTCUTS ──────────────────────────────────────────── */
  var root, masterLayout, ro, mo;
  var refs = {};

  function $(id) { return document.getElementById(id); }
  function $$(sel, scope) { return Array.prototype.slice.call((scope || document).querySelectorAll(sel)); }

  function getOverlay()      { return $('ts-grid-overlay'); }
  function getPrimaryBento() { return $('ts-primary-bento'); }
  function getAppMain()      { return $('ts-app-main'); }

  /* ── applyClasses(el, addList, removeList) ───────────────────
     Deterministic, leak-proof class swap. Removes anything in
     `removeList`, adds anything in `addList`. Never duplicates. */
  function applyClasses(el, addList, removeList) {
    if (!el) return;
    (removeList || []).forEach(function (c) { if (c) el.classList.remove(c); });
    (addList    || []).forEach(function (c) { if (c) el.classList.add(c); });
  }

  /* ── HTML BUILDERS (pure functions, return strings) ─────────── */
  function tag(title, sub) {
    return '<div class="ts-layout-tag">'
         +   '<strong class="ts-layout-tag_title">' + esc(title) + '</strong>'
         +   '<span class="ts-layout-tag_subtitle ts-muted">' + esc(sub) + '</span>'
         + '</div>';
  }
  function stackBlock(title, sub) {
    return '<div class="ts-stack">' + tag(title, sub) + '</div>';
  }
  function tileHTML(item, level) {
    var spanClass = SPAN[item.span] || SPAN.third;
    var open  = '<div class="' + spanClass + ' ts-layout-container" data-level="' + level + '">';
    var close = '</div>';
    var inner;
    if (item.inner && item.children) {
      var kids = item.children.map(function (c) {
        return '<div class="ts-stack">' + tag(c.title, c.sub) + '</div>';
      }).join('');
      inner = '<div class="' + item.inner + '">' + kids + '</div>';
    } else {
      inner = stackBlock(item.title || '', item.sub || '');
    }
    return open + inner + close;
  }
  function bentoHTML(preset) {
    var items = preset.items.map(function (it) { return tileHTML(it, 1); }).join('');
    var gapMode = preset.gap === 0 ? 'wireframe' : preset.gap < 24 ? 'card' : 'spaced';
    return '<div id="ts-grid-overlay" class="ts-grid-overlay" data-visible="false"></div>'
         + '<div class="ts-bento" id="ts-primary-bento" data-gap-mode="' + gapMode + '">'
         +   items
         + '</div>';
  }
  function appShellHTML(preset) {
    return '<div class="ts-app ts-live-preview" id="ts-root-app">'
         +   '<div class="ts-app__nav">'
         +     '<div class="ts-stack">'
         +       '<strong class="ts-layout-tag_title">Sidebar</strong>'
         +       '<span class="ts-layout-tag_subtitle ts-muted">ts-stack · nav</span>'
         +       '<div class="ts-muted">Dashboard</div>'
         +       '<div class="ts-muted">Analytics</div>'
         +       '<div class="ts-muted">Components</div>'
         +     '</div>'
         +   '</div>'
         +   '<div class="ts-app__topbar">'
         +     '<span>' + esc(preset.label) + '</span>'
         +     '<span class="ts-muted" id="ts-grid-status">' + state.cols + ' cols · click a tile to select</span>'
         +   '</div>'
         +   '<div class="ts-app__main" id="ts-app-main">'
         +     bentoHTML(preset)
         +   '</div>'
         + '</div>';
  }
  function mainOnlyHTML(preset) {
    return '<div class="ts-app__main" id="ts-app-main">' + bentoHTML(preset) + '</div>';
  }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ── computeLayout (SSOT — reads bento, writes :root vars) ─── */
  function computeLayout() {
    var bento = getPrimaryBento();
    if (!bento) return;
    var cs   = getComputedStyle(bento);
    var pad  = parseFloat(cs.paddingLeft) || 0;
    var gap  = parseFloat(cs.columnGap)   || 0;
    var W    = bento.clientWidth;
    var N    = state.cols;
    var inner = W - 2 * pad;
    var colW  = inner > 0 ? (inner - (N - 1) * gap) / N : 0;
    var tileW = colW + gap;
    root.style.setProperty('--ts-col-width',  Math.max(0, colW)  + 'px');
    root.style.setProperty('--ts-tile-width', Math.max(0, tileW) + 'px');

    var canvas = $('ts-canvas-container');
    if (canvas && refs.canvasSizeBadge) {
      refs.canvasSizeBadge.textContent =
        Math.round(canvas.clientWidth) + 'px × ' + Math.round(canvas.clientHeight) + 'px';
    }
    renderOverlayCols();
  }

  /* ── setGridSystem (sole entry for column changes) ──────────── */
  function setGridSystem(N) {
    N = parseInt(N, 10);
    if (VALID_COLS.indexOf(N) < 0) return;
    state.cols = N;
    root.style.setProperty('--ts-layout-cols', N);
    root.setAttribute('data-ts-cols', String(N));
    $$('#ts-col-chips .ts-chip-btn').forEach(function (b) {
      b.classList.toggle('active', parseInt(b.dataset.cols, 10) === N);
    });
    var sel = $('ts-column-select');
    if (sel && sel.value !== String(N)) sel.value = String(N);
    renderOverlayCols();
    computeLayout();
    updateExport();
  }

  function setGap(px)  { state.gap  = px|0; root.style.setProperty('--ts-grid-gap',    state.gap  + 'px'); syncGapMode(); computeLayout(); updateExport(); }
  function setPad(px)  { state.pad  = px|0; root.style.setProperty('--ts-bento-pad',   state.pad  + 'px'); computeLayout(); updateExport(); }
  function setMinH(px) { state.minh = px|0; root.style.setProperty('--ts-bento-min-h', state.minh + 'px'); updateExport(); }

  function syncGapMode() {
    var bento = getPrimaryBento();
    if (!bento) return;
    var mode = state.gap === 0 ? 'wireframe' : state.gap < 24 ? 'card' : 'spaced';
    bento.setAttribute('data-gap-mode', mode);
  }

  /* ── GRID OVERLAY ───────────────────────────────────────────── */
  function renderOverlayCols() {
    var ol = getOverlay();
    if (!ol) return;
    if (ol.children.length === state.cols) return;
    ol.innerHTML = '';
    for (var i = 0; i < state.cols; i++) {
      var c = document.createElement('div');
      c.className = 'ts-grid-overlay__col';
      ol.appendChild(c);
    }
  }
  function setOverlay(active) {
    state.overlay = !!active;
    var ol = getOverlay();
    if (ol) ol.setAttribute('data-visible', state.overlay ? 'true' : 'false');
    if (refs.overlayToggle)    refs.overlayToggle.checked = state.overlay;
    if (refs.overlayToggleBtn) refs.overlayToggleBtn.classList.toggle('active', state.overlay);
    renderOverlayCols();
  }

  /* ── TILE SELECTION + PANEL SYNC ────────────────────────────── */
  function selectTile(el) {
    $$('.ts-tile--selected', masterLayout).forEach(function (e) { e.classList.remove('ts-tile--selected'); });
    state.selected = el || null;
    if (el) el.classList.add('ts-tile--selected');
    refreshTilePanel();
  }
  function getSelectableTarget() {
    var sel = state.selected;
    if (sel && masterLayout.contains(sel)) {
      var lvl = parseInt(sel.getAttribute('data-level') || '0', 10);
      if (lvl >= 3) return null;
      if (lvl > 0)  return sel;
    }
    return masterLayout.querySelector('.ts-layout-container[data-level="1"]');
  }
  function refreshTilePanel() {
    var has = state.selected && masterLayout.contains(state.selected);
    if (refs.tileSection)     refs.tileSection.hidden     = !has;
    if (refs.tilePlaceholder) refs.tilePlaceholder.hidden = !!has;

    if (!has) {
      $$('#ts-span-chips .ts-chip-btn, #ts-layout-chips .ts-chip-btn').forEach(function (b) { b.classList.remove('active'); });
      if (refs.tileLevelBadge) refs.tileLevelBadge.textContent = '';
      setInnerTopbar('');
      return;
    }
    var lvl = parseInt(state.selected.getAttribute('data-level') || '0', 10);
    var atMax = lvl >= 3;
    if (refs.tileLevelBadge) refs.tileLevelBadge.textContent = 'L' + lvl + (atMax ? ' MAX' : '');

    ['ts-nest-grid-btn', 'ts-nest-split-btn'].forEach(function (id) {
      $$('[id^="' + id + '"]').forEach(function (el) { el.disabled = atMax; });
    });

    $$('#ts-span-chips .ts-chip-btn').forEach(function (b) {
      b.classList.toggle('active', state.selected.classList.contains(b.dataset.span));
    });
    var inner = state.selected.querySelector(':scope > .ts-stack, :scope > .ts-split, :scope > .ts-grid');
    $$('#ts-layout-chips .ts-chip-btn').forEach(function (b) {
      b.classList.toggle('active', !!inner && inner.classList.contains(b.dataset.layout));
    });

    setInnerTopbar(state.cols + ' cols · L' + lvl + (atMax ? ' — max depth' : ' selected'));
  }
  function setInnerTopbar(text) {
    var el = $('ts-grid-status');
    if (el) el.textContent = text || (state.cols + ' cols · click a tile to select');
  }

  /* ── SPAN + INNER LAYOUT MUTATORS ───────────────────────────── */
  function setSpan(spanKey) {
    if (!state.selected) return;
    var cls = SPAN[spanKey];
    if (!cls) {
      // Fall back: treat as full class if already a ts-bento__* name
      cls = SPAN_CLASSES.indexOf(spanKey) >= 0 ? spanKey : SPAN.third;
    }
    applyClasses(state.selected, [cls], SPAN_CLASSES);
    refreshTilePanel();
    updateExport();
  }
  function setInnerLayout(layoutClass) {
    if (!state.selected) return;
    if (LAYOUT_CLASSES.indexOf(layoutClass) < 0) return;
    var inner = state.selected.querySelector(':scope > .ts-stack, :scope > .ts-split, :scope > .ts-grid');
    if (!inner) {
      inner = document.createElement('div');
      inner.className = layoutClass + ' ts-nested-block ts-layout-container';
      inner.setAttribute('data-level', state.selected.getAttribute('data-level') || '1');
      while (state.selected.firstChild) inner.appendChild(state.selected.firstChild);
      state.selected.appendChild(inner);
    } else {
      applyClasses(inner, [layoutClass], LAYOUT_CLASSES);
    }
    refreshTilePanel();
    updateExport();
  }

  /* ── NESTING ────────────────────────────────────────────────── */
  function toast(msg) { try { ToolskinUIKit.Toast.show(msg); } catch (e) { console.warn('[ts]', msg); } }
  function nestGrid()  { nest('ts-grid',  3, function (i, lvl) { return ['Card ' + i, 'L' + lvl + ' · grid']; }); }
  function nestSplit() { nest('ts-split', 2, function (i, lvl) { return [i === 1 ? '← 5fr' : '7fr →', 'L' + lvl + ' · split ' + (i === 1 ? 'left' : 'right')]; }); }
  function nest(layoutClass, count, labels) {
    var target = getSelectableTarget();
    if (!target) return toast('Max depth reached — select a tile at L1 or L2');
    var lvl = parseInt(target.getAttribute('data-level') || '0', 10);
    if (lvl >= 3) return toast('Maximum nesting depth (3) reached');
    var newLvl = lvl + 1;
    var block = document.createElement('div');
    block.className = layoutClass + ' ts-nested-block ts-layout-container';
    block.setAttribute('data-level', newLvl);
    for (var i = 1; i <= count; i++) {
      var pair = labels(i, newLvl);
      var card = document.createElement('div');
      card.className = 'ts-stack ts-nested-card';
      card.innerHTML = tag(pair[0], pair[1]);
      block.appendChild(card);
    }
    target.appendChild(block);
    updateExport();
  }

  /* ── applyPreset (sole entry for scaffold change) ───────────── */
  function applyPreset(name) {
    var preset = TS_LAYOUT_PRESETS[name];
    if (!preset) return;
    if (ro) { try { ro.disconnect(); } catch (e) {} }
    if (mo) { try { mo.disconnect(); } catch (e) {} }

    state.preset = name;
    selectTile(null);
    masterLayout.innerHTML = preset.shell === 'app' ? appShellHTML(preset) : mainOnlyHTML(preset);

    /* Push preset SSOT to :root */
    state.cols = preset.cols; state.gap = preset.gap; state.pad = preset.pad; state.minh = preset.minh;
    root.style.setProperty('--ts-layout-cols', state.cols);
    root.setAttribute('data-ts-cols', String(state.cols));
    root.style.setProperty('--ts-grid-gap',    state.gap  + 'px');
    root.style.setProperty('--ts-bento-pad',   state.pad  + 'px');
    root.style.setProperty('--ts-bento-min-h', state.minh + 'px');

    syncRangeUIs();
    $$('#ts-col-chips .ts-chip-btn').forEach(function (b) {
      b.classList.toggle('active', parseInt(b.dataset.cols, 10) === state.cols);
    });
    var colSel = $('ts-column-select'); if (colSel) colSel.value = String(state.cols);

    syncGapMode();
    setOverlay(state.overlay);

    var main = getAppMain();
    if (ro && main) ro.observe(main);
    if (mo) mo.observe(masterLayout, MO_OPTS);

    requestAnimationFrame(function () { computeLayout(); updateExport(); });
    setTimeout(updateExport, 300); // post-deferred safety
    wireCanvasEvents();
  }
  function syncRangeUIs() {
    if (refs.gapRange)  { refs.gapRange.value  = state.gap;  if (refs.gapVal)  refs.gapVal.textContent  = state.gap  + 'px'; }
    if (refs.padRange)  { refs.padRange.value  = state.pad;  if (refs.padVal)  refs.padVal.textContent  = state.pad  + 'px'; }
    if (refs.minhRange) { refs.minhRange.value = state.minh; if (refs.minhVal) refs.minhVal.textContent = state.minh + 'px'; }
  }

  /* ── EXPORT — CLEAN, TOOLSKIN-ONLY HTML SCAFFOLD ────────────── */
  var STRIP_CLASSES = [
    'ts-layout-container', 'ts-layout-tag', 'ts-layout-tag_title', 'ts-layout-tag_subtitle',
    'ts-live-preview', 'ts-tile--selected', 'ts-nested-block', 'ts-nested-card', 'ts-muted'
  ];
  var STRIP_ATTRS = ['data-level', 'data-visible', 'data-gap-mode'];

  function exportLayout() {
    var clone = masterLayout.cloneNode(true);

    /* Drop editor-only nodes (overlay + status badge) */
    var ol = clone.querySelector('#ts-grid-overlay'); if (ol) ol.remove();
    var topbar = clone.querySelector('.ts-app__topbar');
    if (topbar) {
      var st = topbar.querySelector('#ts-grid-status');
      if (st) st.remove();
    }
    /* Remove all editor-only tag elements (titles/subtitles inside tiles) */
    $$('.ts-layout-tag', clone).forEach(function (n) { n.remove(); });

    /* Strip editor classes + attrs across the tree */
    var all = [clone].concat($$('*', clone));
    all.forEach(function (el) {
      STRIP_CLASSES.forEach(function (c) { el.classList.remove(c); });
      STRIP_ATTRS.forEach(function (a) { el.removeAttribute(a); });
      el.removeAttribute('style');
      if (el.classList.length === 0) el.removeAttribute('class');
    });

    var html = new XMLSerializer().serializeToString(clone).replace(/ xmlns="[^"]*"/g, '');
    return prettyHTML(html);
  }
  function prettyHTML(html) {
    var VOID = 'area base br col embed hr img input link meta param source track wbr'.split(' ');
    var PAD = '  ', d = 0, out = '';
    var parts = html.split(/(<[^>]+>)/);
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i]; if (!p) continue;
      if (p[0] === '<' && p[1] === '!') { out += '\n' + PAD.repeat(d) + p; }
      else if (p[0] === '<' && p[1] === '/') { d = Math.max(0, d - 1); out += '\n' + PAD.repeat(d) + p; }
      else if (p[0] === '<') {
        var name = ((p.match(/<([a-zA-Z][\w-]*)/) || [])[1] || '').toLowerCase();
        out += '\n' + PAD.repeat(d) + p;
        if (name && VOID.indexOf(name) < 0 && !/\/>$/.test(p)) d++;
      } else {
        var t = p.trim(); if (t) out += '\n' + PAD.repeat(d) + t;
      }
    }
    return out.trim();
  }
  function updateExport() {
    var ta = refs.exportArea; if (!ta) return;
    try {
      var html = exportLayout();
      ta.value = html;
      syncHighlight(html);
    } catch (e) {
      ta.value = '<!-- export error: ' + e.message + ' -->';
    }
  }
  function syncHighlight(text) {
    var pre = $('highlighting'); if (!pre) return;
    var code = pre.querySelector('code');
    if (!code) {
      code = document.createElement('code');
      code.id = 'highlighting-content';
      code.className = 'language-markup';
      pre.innerHTML = ''; pre.appendChild(code);
    }
    if (text && text.slice(-1) === '\n') text += ' ';
    code.textContent = text;
    if (window.Prism && Prism.highlightElement) {
      try { Prism.highlightElement(code); } catch (e) {}
    }
  }

  /* ── COPY / SAVE / LOAD ─────────────────────────────────────── */
  function doCopy() {
    if (!refs.exportArea || !refs.exportArea.value) return;
    navigator.clipboard.writeText(refs.exportArea.value).then(
      function () { toast('✓ Copied'); },
      function () { toast('Copy failed — select and copy manually'); }
    );
  }
  var LS_KEY = 'ts-layout-studio:saved';
  function saveLayout() {
    try {
      var data = { preset: state.preset, cols: state.cols, gap: state.gap, pad: state.pad, minh: state.minh, html: masterLayout.innerHTML };
      localStorage.setItem(LS_KEY, JSON.stringify(data));
      toast('✓ Saved');
    } catch (e) { toast('Save failed'); }
  }
  function loadSavedLayout() {
    try {
      var raw = localStorage.getItem(LS_KEY); if (!raw) return toast('No saved layout');
      var data = JSON.parse(raw);
      state.cols = data.cols; state.gap = data.gap; state.pad = data.pad; state.minh = data.minh;
      root.style.setProperty('--ts-layout-cols', state.cols);
      root.setAttribute('data-ts-cols', String(state.cols));
      root.style.setProperty('--ts-grid-gap',    state.gap  + 'px');
      root.style.setProperty('--ts-bento-pad',   state.pad  + 'px');
      root.style.setProperty('--ts-bento-min-h', state.minh + 'px');
      masterLayout.innerHTML = data.html;
      syncRangeUIs(); syncGapMode(); setOverlay(state.overlay);
      requestAnimationFrame(function () { computeLayout(); updateExport(); });
      toast('✓ Loaded');
    } catch (e) { toast('Load failed'); }
  }

  /* ── EVENT WIRING ───────────────────────────────────────────── */
  var MO_OPTS = { childList: true, subtree: true, attributes: true };
  function wireGlobalEvents() {
    /* Scaffold preset */
    $$('[id^="ts-scaffold-select"]').forEach(function (el) {
      el.addEventListener('change', function (e) { applyPreset(e.target.value); });
    });
    /* Reset (all aliases) */
    $$('[id^="ts-reset-btn"]').forEach(function (el) {
      el.addEventListener('click', function () { applyPreset(state.preset); });
    });
    /* Column select (topbar dropdown) */
    var colSel = $('ts-column-select');
    if (colSel) colSel.addEventListener('change', function (e) { setGridSystem(e.target.value); });
    /* Column chips */
    var colChips = $('ts-col-chips');
    if (colChips) colChips.addEventListener('click', function (e) {
      var b = e.target.closest('.ts-chip-btn[data-cols]');
      if (b) setGridSystem(b.dataset.cols);
    });
    /* Overlay toggle (checkbox) + button alias */
    if (refs.overlayToggle)    refs.overlayToggle.addEventListener('change', function (e) { setOverlay(e.target.checked); });
    if (refs.overlayToggleBtn) refs.overlayToggleBtn.addEventListener('click',  function () { setOverlay(!state.overlay); });
    /* Nest buttons (all aliases) */
    $$('[id^="ts-nest-grid-btn"]').forEach(function (el)  { el.addEventListener('click', nestGrid); });
    $$('[id^="ts-nest-split-btn"]').forEach(function (el) { el.addEventListener('click', nestSplit); });
    /* Span / inner chips (delegation) */
    var spanChips = $('ts-span-chips');
    if (spanChips) spanChips.addEventListener('click', function (e) {
      var b = e.target.closest('.ts-chip-btn[data-span]');
      if (!b) return;
      /* data-span carries full class name; map back to abstract key */
      var cls = b.dataset.span;
      var key = Object.keys(SPAN).find(function (k) { return SPAN[k] === cls; }) || cls;
      setSpan(key);
    });
    var layoutChips = $('ts-layout-chips');
    if (layoutChips) layoutChips.addEventListener('click', function (e) {
      var b = e.target.closest('.ts-chip-btn[data-layout]');
      if (b) setInnerLayout(b.dataset.layout);
    });
    /* Ranges */
    if (refs.gapRange)  refs.gapRange.addEventListener('input',  function (e) { var v = +e.target.value; refs.gapVal.textContent  = v + 'px'; setGap(v);  });
    if (refs.padRange)  refs.padRange.addEventListener('input',  function (e) { var v = +e.target.value; refs.padVal.textContent  = v + 'px'; setPad(v);  });
    if (refs.minhRange) refs.minhRange.addEventListener('input', function (e) { var v = +e.target.value; refs.minhVal.textContent = v + 'px'; setMinH(v); });
    /* Copy / save / load / preview */
    $$('[id^="ts-copy-export-btn"], [id^="ts-copy-header-btn"]').forEach(function (el) { el.addEventListener('click', doCopy); });
    var sv = $('ts-btn-save-json'); if (sv) sv.addEventListener('click', saveLayout);
    var ld = $('ts-btn-load-json'); if (ld) ld.addEventListener('click', loadSavedLayout);
    var pv = $('ts-btn-preview');   if (pv) pv.addEventListener('click', function () {
      var pane = document.querySelector('[data-pane="code"]');
      var tab  = document.querySelector('.ts-ptab[data-tab="code"]');
      if (tab) tab.click();
      if (refs.exportArea) refs.exportArea.focus();
    });
    /* Panel tabs (no inline display) */
    $$('.ts-ptab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        $$('.ts-ptab').forEach(function (t) { t.classList.remove('active'); });
        $$('.ts-tab-pane').forEach(function (p) { p.classList.remove('active'); });
        tab.classList.add('active');
        var pane = document.querySelector('[data-pane="' + tab.dataset.tab + '"]');
        if (pane) pane.classList.add('active');
      });
    });
    /* Accordions */
    $$('.ts-card-header.ts-accordion').forEach(function (hdr) {
      hdr.addEventListener('click', function () { hdr.classList.toggle('open'); });
    });
  }
  function wireCanvasEvents() {
    if (!masterLayout || masterLayout.__tsWired__) return;
    masterLayout.__tsWired__ = true;
    masterLayout.addEventListener('click', function (e) {
      var tile = e.target.closest('.ts-layout-container[data-level]');
      if (!tile || !masterLayout.contains(tile)) return;
      var lvl = parseInt(tile.getAttribute('data-level'), 10);
      if (lvl > 0) { e.stopPropagation(); selectTile(tile); }
    });
  }

  /* ── init ───────────────────────────────────────────────────── */
  function init() {
    root = document.documentElement;
    masterLayout = $('ts-master-layout');
    if (!masterLayout) { console.warn('[ts-layout-engine] #ts-master-layout missing'); return; }

    refs = {
      canvasSizeBadge:  $('ts-canvas-size-badge'),
      overlayToggle:    $('ts-overlay-toggle'),
      overlayToggleBtn: $('ts-overlay-toggle-btn'),
      gapRange:  $('ts-gap-range'),  gapVal:  $('ts-gap-val'),
      padRange:  $('ts-pad-range'),  padVal:  $('ts-pad-val'),
      minhRange: $('ts-minh-range'), minhVal: $('ts-minh-val'),
      exportArea:       $('ts-export-textarea'),
      tileLevelBadge:   $('ts-tile-level-badge'),
      tileSection:      $('ts-tile-section'),
      tilePlaceholder:  $('ts-tile-placeholder')
    };

    /* Initial tile-panel state — no inline styles, just `hidden` attr */
    if (refs.tileSection)     refs.tileSection.hidden = true;
    if (refs.tilePlaceholder) refs.tilePlaceholder.hidden = false;

    /* Default open first accordion in each tab pane */
    $$('.ts-tab-pane').forEach(function (pane) {
      var first = pane.querySelector('.ts-card-header.ts-accordion');
      if (first) first.classList.add('open');
    });

    wireGlobalEvents();

    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(function () { computeLayout(); });
    } else {
      window.addEventListener('resize', computeLayout, { passive: true });
    }
    mo = new MutationObserver(function () { updateExport(); });

    applyPreset('app-shell');
  }

  /* ── PUBLIC NAMESPACE ───────────────────────────────────────── */
  window.tsLayoutEngine = {
    init: init,
    setGridSystem: setGridSystem,
    applyPreset: applyPreset,
    computeLayout: computeLayout,
    applyClasses: applyClasses,
    exportLayout: exportLayout,
    /* Companion helpers (read-only access for inspection / tests) */
    presets: TS_LAYOUT_PRESETS,
    state: state
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
}());
