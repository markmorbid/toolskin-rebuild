/* ============================================================
   TOOLSKIN · LAYOUT VALIDATION — CONTROLS PANEL
   ------------------------------------------------------------
   Vanilla JS. Zero framework. Mutates :root style + all
   .ts-bento data-attrs in place. State persists in
   localStorage under 'ts-layout-validation:v1'.
   ============================================================ */
(function () {
  'use strict';

  const STORE_KEY = 'ts-layout-validation:v1';
  const presets = (window.tsScaffoldPresets || null);

  /* ── initial state ───────────────────────────────────── */
  const defaults = {
    gap: null,     // null = fluid clamp (default); number = px override
    pad: null,
    radius: 'none',
    overlay: 'root',
    mesh: 'dashed',
    layer: 1,
    density: 'default'
  };

  const state = Object.assign({}, defaults, load());

  function load() {
    try { return JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); }
    catch (_) { return {}; }
  }
  function save() {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  }

  /* ── DOM targets ─────────────────────────────────────── */
  const root = document.documentElement;
  const bentos = () => document.querySelectorAll('.ts-bento');

  // Read the bento's actual laid-out track count. Works for both
  // repeat-based grids and subgrid nesteds (since subgrid resolves
  // to concrete tracks in computedStyle).
  function trackCount(b) {
    const tpl = getComputedStyle(b).gridTemplateColumns.trim();
    if (!tpl || tpl === 'none') return 0;
    return tpl.split(/\s+/).length;
  }

  function syncGuides(b) {
    const guides = b.querySelector(':scope > .ts-bento__guides');
    if (!guides) return;
    const n = trackCount(b);
    if (guides.children.length === n) return;
    while (guides.children.length > n) guides.removeChild(guides.lastChild);
    while (guides.children.length < n) {
      const g = document.createElement('div');
      g.className = 'ts-bento__guide';
      guides.appendChild(g);
    }
  }

  /* ── apply state → DOM ───────────────────────────────── */
  function apply() {
    // Auto-sync guide children to each bento's ACTUAL track count.
    bentos().forEach(syncGuides);

    // Gap + pad — write DIRECTLY on each .ts-bento (its own inline
    // style beats the .ts-bento class's own clamp declaration).
    // null = clear the override → the CSS fluid clamp kicks back in.
    bentos().forEach(b => {
      // Skip nested bentos — they inherit gap via subgrid.
      const isRoot = !b.parentElement.closest('.ts-bento');
      if (!isRoot) return;
      if (state.gap == null) b.style.removeProperty('--ts-layout-gap');
      else b.style.setProperty('--ts-layout-gap', state.gap + 'px');
      if (state.pad == null) b.style.removeProperty('--ts-layout-pad');
      else b.style.setProperty('--ts-layout-pad', state.pad + 'px');
    });

    // Attributes — set on every .ts-bento (root + nested).
    bentos().forEach(b => {
      if (state.radius === 'none') b.removeAttribute('data-radius');
      else b.setAttribute('data-radius', state.radius);

      // Overlay only on root bentos (nested inherits behavior).
      const isRoot = !b.parentElement.closest('.ts-bento');
      if (isRoot) {
        if (state.overlay === 'root') b.removeAttribute('data-editor-overlay');
        else b.setAttribute('data-editor-overlay', state.overlay);
      }

      if (state.mesh === 'dashed') b.removeAttribute('data-mesh');
      else b.setAttribute('data-mesh', state.mesh);

      if (state.density === 'default') b.removeAttribute('data-gap-mode');
      else b.setAttribute('data-gap-mode', state.density);
    });

    // Accent layer — token swap on :root so the whole page inherits.
    root.style.setProperty('--ts-accent-layer', 'var(--ts-accent-level-' + state.layer + ')');
    root.style.setProperty('--ts-accent-value', 'var(--ts-accent-layer)');

    save();
    reflectPanel();
  }

  // Re-sync guides whenever a bento's cols change (CQ, attribute swap).
  const cqObserver = ('ResizeObserver' in window) ? new ResizeObserver(entries => {
    entries.forEach(e => syncGuides(e.target));
  }) : null;
  if (cqObserver) {
    requestAnimationFrame(() => bentos().forEach(b => cqObserver.observe(b)));
  }

  /* ── panel UI ────────────────────────────────────────── */
  const html = String.raw;

  const presetOptions = presets
    ? presets.list().map(p => `<option value="${p.id}">${p.label}</option>`).join('')
    : '';

  const panel = document.createElement('aside');
  panel.className = 'ts-lv-panel';
  panel.setAttribute('aria-label', 'Layout System Controls');
  panel.innerHTML = html`
    <header class="ts-lv-panel__head">
      <span class="ts-lv-panel__title">Tweaks</span>
      <button class="ts-lv-panel__toggle" type="button" aria-label="Collapse">−</button>
    </header>
    <div class="ts-lv-panel__body">

      <fieldset class="ts-lv-field">
        <legend>Gap <span class="ts-lv-val ts-range-val" data-key-out="gap" id="ts-gap-val">fluid</span></legend>
        <input type="range" min="0" max="32" step="1" data-key="gap" class="ts-range">
        <button type="button" class="ts-lv-reset ts-btn ts-btn--sm" data-reset="gap">fluid</button>
      </fieldset>

      <fieldset class="ts-lv-field">
        <legend>Padding <span class="ts-lv-val ts-range-val" data-key-out="pad" id="ts-pad-val">fluid</span></legend>
        <input type="range" min="0" max="48" step="1" data-key="pad" class="ts-range">
        <button type="button" class="ts-lv-reset ts-btn ts-btn--sm" data-reset="pad">fluid</button>
      </fieldset>

      <fieldset class="ts-lv-field">
        <legend>Radius</legend>
        <div class="ts-lv-radio" data-key="radius">
          <label><input type="radio" name="radius" value="none">0</label>
          <label><input type="radio" name="radius" value="sm">sm</label>
          <label><input type="radio" name="radius" value="md">md</label>
          <label><input type="radio" name="radius" value="lg">lg</label>
        </div>
      </fieldset>

      <fieldset class="ts-lv-field">
        <legend>Overlay</legend>
        <div class="ts-lv-radio" data-key="overlay">
          <label><input type="radio" name="overlay" value="off">off</label>
          <label><input type="radio" name="overlay" value="root">root</label>
          <label><input type="radio" name="overlay" value="deep">deep</label>
        </div>
      </fieldset>

      <fieldset class="ts-lv-field">
        <legend>Mesh</legend>
        <div class="ts-lv-radio" data-key="mesh">
          <label><input type="radio" name="mesh" value="off">off</label>
          <label><input type="radio" name="mesh" value="dashed">dashed</label>
          <label><input type="radio" name="mesh" value="dotted">dotted</label>
          <label><input type="radio" name="mesh" value="solid">solid</label>
          <label><input type="radio" name="mesh" value="cozy">cozy</label>
        </div>
      </fieldset>

      <fieldset class="ts-lv-field">
        <legend>Density</legend>
        <div class="ts-lv-radio" data-key="density">
          <label><input type="radio" name="density" value="wireframe">wireframe</label>
          <label><input type="radio" name="density" value="tight">tight</label>
          <label><input type="radio" name="density" value="default">default</label>
          <label><input type="radio" name="density" value="comfortable">comfy</label>
          <label><input type="radio" name="density" value="spaced">spaced</label>
          <label><input type="radio" name="density" value="airy">airy</label>
        </div>
      </fieldset>

      <fieldset class="ts-lv-field">
        <legend>Accent Layer</legend>
        <div class="ts-lv-radio" data-key="layer">
          <label><input type="radio" name="layer" value="1">L1</label>
          <label><input type="radio" name="layer" value="2">L2</label>
          <label><input type="radio" name="layer" value="3">L3</label>
        </div>
      </fieldset>

      ${presetOptions ? html`
      <fieldset class="ts-lv-field">
        <legend>Preset (registry) — read-only</legend>
        <div class="ts-ui-select" data-ts-ui-select-search="false">
        <select class="ts-lv-select ts-ui-select__native" data-key="preset" id="ts-preset-select">
          <option value="">— pick a preset —</option>
          ${presetOptions}
        </select>
        </div>
        <div class="ts-code-window" id="ts-code-window" style="flex: 1; display: flex; flex-direction: column;">
              <div class="ts-code-header">
                  <div class="ts-code-dotbtn red"></div>
              
                  <span class="ts-code-label">layout-export.html</span>
                <button class="ts-code-copy" id="ts-copy-header-btn" data-icon="fa-solid fa-copy"></button>
              </div>
              <pre id="highlighting"><code id="highlighting-content" class="language-markup ts-lv-preview" data-key-out="preset">select a preset…</code></pre>
            </div>
      </fieldset>` : ''}

      <button class="ts-lv-reset ts-lv-reset--all ts-btn" type="button" data-reset="all">Reset all</button>
    </div>
  `;

  document.body.appendChild(panel);


  /* ── reflect state → controls ────────────────────────── */
  function reflectPanel() {
    ['radius', 'overlay', 'mesh', 'layer', 'density'].forEach(k => {
      const inputs = panel.querySelectorAll(`[data-key="${k}"] input`);
      inputs.forEach(i => { i.checked = String(i.value) === String(state[k]); });
    });
    const gapIn = panel.querySelector('[data-key="gap"]');
    const padIn = panel.querySelector('[data-key="pad"]');
    if (gapIn) gapIn.value = state.gap == null ? 12 : state.gap;
    if (padIn) padIn.value = state.pad == null ? 20 : state.pad;
    const gapOut = panel.querySelector('[data-key-out="gap"]');
    const padOut = panel.querySelector('[data-key-out="pad"]');
    if (gapOut) gapOut.textContent = state.gap == null ? 'fluid' : state.gap + 'px';
    if (padOut) padOut.textContent = state.pad == null ? 'fluid' : state.pad + 'px';
  }

  /* ── event wiring ────────────────────────────────────── */
  panel.addEventListener('change', e => {
    const t = e.target;
    if (t.matches('[data-key="radius"] input')) { state.radius = t.value; apply(); }
    else if (t.matches('[data-key="overlay"] input')) { state.overlay = t.value; apply(); }
    else if (t.matches('[data-key="mesh"] input')) { state.mesh = t.value; apply(); }
    else if (t.matches('[data-key="layer"] input')) { state.layer = +t.value; apply(); }
    else if (t.matches('[data-key="density"] input')) { state.density = t.value; apply(); }
    else if (t.matches('[data-key="preset"]')) {
      const p = presets && presets.get(t.value);
      const out = panel.querySelector('[data-key-out="preset"]');
      out.textContent = p ? JSON.stringify({ grid: p.grid, rows: p.rows }, null, 2) : 'select a preset…';
    }
  });
  panel.addEventListener('input', e => {
    const t = e.target;
    if (t.matches('[data-key="gap"]')) { state.gap = +t.value; apply(); }
    else if (t.matches('[data-key="pad"]')) { state.pad = +t.value; apply(); }
  });
  panel.addEventListener('click', e => {
    const t = e.target;
    if (t.matches('.ts-lv-panel__toggle')) {
      const on = panel.hasAttribute('data-collapsed');
      if (on) panel.removeAttribute('data-collapsed');
      else panel.setAttribute('data-collapsed', '');
      t.textContent = on ? '−' : '+';
    }
    else if (t.matches('[data-reset="gap"]')) { state.gap = null; apply(); }
    else if (t.matches('[data-reset="pad"]')) { state.pad = null; apply(); }
    else if (t.matches('[data-reset="all"]')) { Object.assign(state, defaults); apply(); }
  });

  /* ── boot ────────────────────────────────────────────── */
  apply();
})();
