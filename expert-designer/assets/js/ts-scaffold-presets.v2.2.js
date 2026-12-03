/* ============================================================
   TOOLSKIN · SCAFFOLD PRESET REGISTRY  (data-only)
   ------------------------------------------------------------
   Zero DOM. Zero HTML strings. Pure schema.
   The engine + tweaks panel both read from this one source.

     schema : { grid, rows: [[cellSpans]…], label, description }
     cell   : number   → simple span
              { span:N, layout:{…} } → span with nested schema

   Consumers:
     • window.tsScaffoldPresets           — the map
     • window.tsScaffoldPresets.get(id)   — lookup
     • window.tsScaffoldPresets.list()    — [{id, label, desc}]
   ============================================================ */
(function (root) {
  'use strict';

  const P = {

    /* ── SINGLE ─────────────────────────────────────────── */
    '1col': {
      label: 'Single Column',
      description: 'One full-width block. Foundation for hero + stack layouts.',
      grid: 12,
      rows: [[12]]
    },

    /* ── HALVES ─────────────────────────────────────────── */
    '2col-equal': {
      label: 'Two Columns — Equal',
      description: 'Symmetrical split. Reads as balance / duality.',
      grid: 12,
      rows: [[6, 6]]
    },
    '2-1-asym': {
      label: 'Two Columns — 2:1',
      description: 'Feature-left, sidebar-right. The classic content-plus-rail.',
      grid: 12,
      rows: [[8, 4]]
    },
    '1-2-asym': {
      label: 'Two Columns — 1:2',
      description: 'Rail-left, feature-right. Nav-plus-canvas shape.',
      grid: 12,
      rows: [[4, 8]]
    },

    /* ── THIRDS ─────────────────────────────────────────── */
    '3col-equal': {
      label: 'Three Columns — Equal',
      description: 'Triple beat. Feature grid, pricing tables, testimonials.',
      grid: 12,
      rows: [[4, 4, 4]]
    },
    'feature-center': {
      label: 'Feature — Center',
      description: 'Focal feature flanked by rails. Reads as spotlight.',
      grid: 12,
      rows: [[3, 6, 3]]
    },
    'feature-left': {
      label: 'Feature — Left',
      description: 'Hero anchored left, two rails right.',
      grid: 12,
      rows: [[6, 3, 3]]
    },
    'feature-right': {
      label: 'Feature — Right',
      description: 'Two rails left, hero anchored right.',
      grid: 12,
      rows: [[3, 3, 6]]
    },

    /* ── QUARTERS ───────────────────────────────────────── */
    '4col-equal': {
      label: 'Four Columns — Equal',
      description: 'Even quartet. Card grid, logo strip, small-tile bento.',
      grid: 12,
      rows: [[3, 3, 3, 3]]
    },

    /* ── BENTOS ─────────────────────────────────────────── */
    'bento-a': {
      label: 'Bento A — Hero + Trio',
      description: 'Feature hero over three equal supports. The Vercel classic.',
      grid: 12,
      rows: [[8, 4], [4, 4, 4]]
    },
    'bento-b': {
      label: 'Bento B — Duet + Quartet',
      description: 'Big pair over a fine-grain quartet. Editorial rhythm.',
      grid: 12,
      rows: [[6, 6], [3, 3, 3, 3]]
    },
    'bento-c': {
      label: 'Bento C — Stacked Feature',
      description: 'Hero-plus-rail repeated. Product page bento.',
      grid: 12,
      rows: [[8, 4], [8, 4]]
    },
    'bento-d': {
      label: 'Bento D — Mirror',
      description: 'Asymmetric flip. Rail-left then rail-right. Fluid narrative.',
      grid: 12,
      rows: [[4, 8], [6, 6]]
    },

    /* ── APP SCAFFOLDS ──────────────────────────────────── */
    'app-shell': {
      label: 'App Shell',
      description: 'Header · main-plus-rail · footer trio. Full app frame.',
      grid: 12,
      rows: [[12], [8, 4], [4, 4, 4], [4, 4, 4]]
    },
    'dashboard': {
      label: 'Dashboard',
      description: 'Wide summary → main-plus-side → metric quartet.',
      grid: 12,
      rows: [[12], [8, 4], [3, 3, 3, 3]]
    },
    'landing': {
      label: 'Landing',
      description: 'Hero → feature triplet → CTA. Marketing page canon.',
      grid: 12,
      rows: [[12], [4, 4, 4], [6, 6], [12]]
    },
    'split': {
      label: 'Split View',
      description: 'Two panels, one row. Editor-preview or docs-example.',
      grid: 12,
      rows: [[6, 6]]
    }
  };

  const api = Object.assign(Object.create(null), P, {
    get(id)  { return P[id] || null; },
    list()   { return Object.keys(P).map(id => ({ id, label: P[id].label, description: P[id].description })); },
    ids()    { return Object.keys(P); },
    has(id)  { return id in P; }
  });

  root.tsScaffoldPresets = api;
})(typeof window !== 'undefined' ? window : globalThis);
