// ════
//  RECIPE WALL
// ════
const RECIPES = [
  ['ts-grad-halo',         '--ts-grad-halo'],
  ['ts-grad-halo-tr',      '--ts-grad-halo-tr'],
  ['ts-grad-halo-bl',      '--ts-grad-halo-bl'],
  ['ts-grad-halo-br',      '--ts-grad-halo-br'],
  ['ts-grad-bloom',        '--ts-grad-bloom'],
  ['ts-grad-spot',         '--ts-grad-spot'],
  ['ts-grad-spotlight',    '--ts-grad-spotlight'],
  ['ts-grad-aurora',       '--ts-grad-aurora'],
  ['ts-grad-aurora-dense', '--ts-grad-aurora-dense'],
  ['ts-grad-aurora-subtle','--ts-grad-aurora-subtle'],
  ['ts-grad-mesh',         '--ts-grad-mesh'],
  ['ts-grad-edge-top',     '--ts-grad-edge-top'],
  ['ts-grad-sweep',        '--ts-grad-sweep'],
  ['ts-grad-rim',          '--ts-grad-rim'],
  ['ts-grad-fog',          '--ts-grad-fog'],
  ['ts-grad-vignette',     '--ts-grad-vignette'],
  ['ts-grad-conic',        '--ts-grad-conic'],
  ['ts-grad-plate',        '--ts-grad-plate'],
  ['ts-grad-editorial',    '--ts-grad-stack-editorial'],
];

const wall = document.getElementById('wall');
if (wall) {
  wall.insertAdjacentHTML('beforeend', RECIPES.map(([cls, token]) => `
    <div class="ts-wall-tile ${cls}">
      <span class="ts-wall-tint-dot"></span>
      <span class="ts-wall-label">${token}</span>
    </div>
  `).join(''));
}

// ════
//  TINT PRESETS (shared by both panels)
// ════
const TINT_PRESETS = [
  ['accent', 'oklch(67% 0.21 39)'],
  ['violet', 'oklch(62% 0.22 285)'],
  ['cyan',   'oklch(70% 0.14 215)'],
  ['green',  'oklch(72% 0.18 145)'],
  ['rose',   'oklch(70% 0.18 15)'],
  ['gold',   'oklch(78% 0.16 75)'],
  ['mono',   'oklch(70% 0.01 270)'],
];

function makeTintButtons(host, onSelect) {
  if (!host) return;
  host.innerHTML = TINT_PRESETS.map(([name, color], i) =>
   `<button data-color="${color}" style="background:${color};" title="${name}" class="${i===0?'is-active':''}"></button>`
  ).join('');
  host.addEventListener('click', e => {
    const btn = e.target.closest('button'); if (!btn) return;
    host.querySelectorAll('button').forEach(b => b.classList.remove('is-active'));
    btn.classList.add('is-active');
    onSelect(btn.dataset.color);
  });
}

// ════
//  GLOBAL KNOBS — drives :root → cascades into recipe wall
// ════
const root = document.documentElement.style;
const G = { peak: 0.55, intensity: 1.0, angle: 136, h: 39, c: 0.21, l: 67 };

function applyGlobal() {
  const tint = `oklch(${G.l}% ${G.c} ${G.h})`;
  root.setProperty('--ts-grad-tint',      tint);
  root.setProperty('--ts-grad-tint-2',    `oklch(${G.l}% ${G.c} ${(G.h + 60) % 360})`);
  root.setProperty('--ts-grad-tint-3',    `oklch(${G.l}% ${G.c} ${(G.h + 180) % 360})`);
  root.setProperty('--ts-grad-tint-cool', `oklch(${Math.min(95,G.l+5)}% ${G.c*0.6} ${(G.h + 220) % 360})`);
  root.setProperty('--ts-grad-tint-deep', `oklch(${Math.max(8,G.l-35)}% ${G.c*0.5} ${G.h})`);
  root.setProperty('--ts-grad-peak',      G.peak);
  root.setProperty('--ts-grad-intensity', G.intensity);
  root.setProperty('--ts-grad-angle',     G.angle + 'deg');
}
applyGlobal();

function bindGlobal(id, valId, key, parse, fmt, unit) {
  const el = document.getElementById(id);
  const v  = document.getElementById(valId);
  if (!el || !v) return;
  el.value = G[key];
  el.addEventListener('input', () => {
    G[key] = parse(el.value);
    v.textContent = fmt(G[key]) + (unit || '');
    applyGlobal();
    // Sync generator state with live knobs when adjusted
    if (typeof gen !== 'undefined' && gen[key] !== undefined) {
      gen[key] = G[key];
      applyGen();
    }
  });
}

bindGlobal('gp', 'gpv', 'peak',      parseFloat, x => x.toFixed(2));
bindGlobal('gi', 'giv', 'intensity', parseFloat, x => x.toFixed(2));
bindGlobal('ga', 'gav', 'angle',     parseInt,   x => x, '°');
bindGlobal('gh', 'ghv', 'h',         parseInt,   x => x, '°');
bindGlobal('gc', 'gcv', 'c',         parseFloat, x => x.toFixed(2));
bindGlobal('gl', 'glv', 'l',         parseInt,   x => x, '%');

makeTintButtons(document.getElementById('tints'), color => {
  const m = color.match(/oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)\)/);
  if (!m) return;
  G.l = +m[1]; G.c = +m[2]; G.h = +m[3];
  if (document.getElementById('gl')) document.getElementById('gl').value = G.l;
  if (document.getElementById('glv')) document.getElementById('glv').textContent = G.l + '%';
  if (document.getElementById('gc')) document.getElementById('gc').value = G.c;
  if (document.getElementById('gcv')) document.getElementById('gcv').textContent = G.c.toFixed(2);
  if (document.getElementById('gh')) document.getElementById('gh').value = G.h;
  if (document.getElementById('ghv')) document.getElementById('ghv').textContent = G.h + '°';
  applyGlobal();
});

// ════
//  GENERATOR  — separate scope, exports CSS
// ════
const gen = {
  kind: 'halo', peak: 0.55, intensity: 1.0, angle: 136,
  h: 39, c: 0.21, l: 67
};

const TOKEN_MAP = {
  'halo':'--ts-grad-halo', 'halo-tr':'--ts-grad-halo-tr', 'halo-bl':'--ts-grad-halo-bl',
  'halo-br':'--ts-grad-halo-br', 'bloom':'--ts-grad-bloom', 'spot':'--ts-grad-spot',
  'spotlight':'--ts-grad-spotlight', 'aurora':'--ts-grad-aurora',
  'aurora-dense':'--ts-grad-aurora-dense', 'aurora-subtle':'--ts-grad-aurora-subtle',
  'mesh':'--ts-grad-mesh', 'edge-top':'--ts-grad-edge-top', 'sweep':'--ts-grad-sweep',
  'rim':'--ts-grad-rim', 'fog':'--ts-grad-fog', 'vignette':'--ts-grad-vignette',
  'conic':'--ts-grad-conic', 'plate':'--ts-grad-plate',
  'plate-top':'--ts-grad-plate-top', 'plate-bottom':'--ts-grad-plate-bottom',
  'editorial':'--ts-grad-stack-editorial',
};
const CLASS_MAP = {
  'halo':'ts-grad-halo', 'halo-tr':'ts-grad-halo-tr', 'halo-bl':'ts-grad-halo-bl',
  'halo-br':'ts-grad-halo-br', 'bloom':'ts-grad-bloom', 'spot':'ts-grad-spot',
  'spotlight':'ts-grad-spotlight', 'aurora':'ts-grad-aurora',
  'aurora-dense':'ts-grad-aurora-dense', 'aurora-subtle':'ts-grad-aurora-subtle',
  'mesh':'ts-grad-mesh', 'edge-top':'ts-grad-edge-top', 'sweep':'ts-grad-sweep',
  'rim':'ts-grad-rim', 'fog':'ts-grad-fog', 'vignette':'ts-grad-vignette',
  'conic':'ts-grad-conic', 'plate':'ts-grad-plate',
  'plate-top':'ts-grad-plate', 'plate-bottom':'ts-grad-plate',
  'editorial':'ts-grad-editorial',
};

const genPreview = document.getElementById('genPreview');
const genPaint   = document.getElementById('genPaint');
const genLabel   = document.getElementById('genLabel');
const genOut     = document.getElementById('genOut');

function applyGen() {
  if (!genPreview || !genPaint || !genLabel) return;

  // Apply tokens to the preview scope
  const tint = `oklch(${gen.l}% ${gen.c} ${gen.h})`;
  genPreview.style.setProperty('--ts-grad-tint',      tint);
  genPreview.style.setProperty('--ts-grad-tint-2',    `oklch(${gen.l}% ${gen.c} ${(gen.h + 60) % 360})`);
  genPreview.style.setProperty('--ts-grad-tint-3',    `oklch(${gen.l}% ${gen.c} ${(gen.h + 180) % 360})`);
  genPreview.style.setProperty('--ts-grad-tint-cool', `oklch(${Math.min(95,gen.l+5)}% ${gen.c*0.6} ${(gen.h + 220) % 360})`);
  genPreview.style.setProperty('--ts-grad-tint-deep', `oklch(${Math.max(8,gen.l-35)}% ${gen.c*0.5} ${gen.h})`);
  genPreview.style.setProperty('--ts-grad-peak',      gen.peak);
  genPreview.style.setProperty('--ts-grad-intensity', gen.intensity);
  genPreview.style.setProperty('--ts-grad-angle',     gen.angle + 'deg');

  // Apply the gradient class
  genPaint.className = 'ts-gen-preview-paint ' + CLASS_MAP[gen.kind];
  genLabel.textContent = TOKEN_MAP[gen.kind];

  // Re-render the export
  renderExport();
}

function renderExport() {
  if (!genOut) return;
  const tok = TOKEN_MAP[gen.kind];
  const cls = CLASS_MAP[gen.kind];
  const tint = `oklch(${gen.l}% ${gen.c} ${gen.h})`;
  const lines = [
    `/* ─── Toolskin gradient · ${tok} ─── */`,
    `.${cls}-custom {`,
    `  /* — tint inputs — */`,
    `  --ts-grad-tint:        ${tint};`,
    `  --ts-grad-tint-2:      oklch(${gen.l}% ${gen.c} ${(gen.h + 60) % 360});`,
    `  --ts-grad-tint-3:      oklch(${gen.l}% ${gen.c} ${(gen.h + 180) % 360});`,
    `  --ts-grad-tint-cool:   oklch(${Math.min(95,gen.l+5)}% ${(gen.c*0.6).toFixed(3)} ${(gen.h + 220) % 360});`,
    `  --ts-grad-tint-deep:   oklch(${Math.max(8,gen.l-35)}% ${(gen.c*0.5).toFixed(3)} ${gen.h});`,
    ``,
    `  /* — global tuning — */`,
    `  --ts-grad-peak:        ${gen.peak.toFixed(2)};   /* alpha ceiling */`,
    `  --ts-grad-intensity:   ${gen.intensity.toFixed(2)};   /* relative multiplier */`,
    `  --ts-grad-angle:       ${gen.angle}deg;`,
    ``,
    `  /* — apply — */`,
    `  background: var(${tok}), var(--ts-this-bg, oklch(15% 0.006 270));`,
    `}`,
    ``,
    `/* USAGE`,
    `   <div class="ts-${cls}-custom">…</div>`,
    `   or just <div class="ts-${cls}">…</div> with global tokens.  */`
  ];
  genOut.innerHTML = lines.map(line =>
    line.replace(/(--[\w-]+)/g, '<span class="ts-tok-key">$1</span>')
        .replace(/(oklch\([^)]+\))/g, '<span class="ts-tok-val">$1</span>')
        .replace(/(\/\*.*?\*\/)/g, '<span class="ts-tok-com">$1</span>')
  ).join('\n');
}

const genKindEl = document.getElementById('genKind');
if (genKindEl) {
  genKindEl.addEventListener('change', e => { 
    gen.kind = e.target.value; 
    applyGen(); 
  });
}

makeTintButtons(document.getElementById('genTints'), color => {
  const m = color.match(/oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)\)/);
  if (!m) return;
  gen.l = +m[1]; gen.c = +m[2]; gen.h = +m[3];
  if (document.getElementById('gl')) document.getElementById('gl').value = gen.l; 
  if (document.getElementById('glv')) document.getElementById('glv').textContent = gen.l + '%';
  if (document.getElementById('gc')) document.getElementById('gc').value = gen.c; 
  if (document.getElementById('gcv')) document.getElementById('gcv').textContent = gen.c.toFixed(2);
  if (document.getElementById('gh')) document.getElementById('gh').value = gen.h; 
  if (document.getElementById('ghv')) document.getElementById('ghv').textContent = gen.h + '°';
  applyGen();
});

// Export buttons
const copyBtn = document.getElementById('copyBtn');
if (copyBtn) {
  copyBtn.addEventListener('click', async () => {
    if (!genOut) return;
    const text = genOut.textContent;
    try {
      await navigator.clipboard.writeText(text);
      const btn = document.getElementById('copyBtn');
      const old = btn.innerHTML;
      btn.innerHTML = '<span class="ts-btn-text">✓ Copied</span>';
      setTimeout(() => btn.innerHTML = old, 1400);
    } catch(e) {
      alert('Copy failed — select the text manually.');
    }
  });
}

const dlBtn = document.getElementById('dlBtn');
if (dlBtn) {
  dlBtn.addEventListener('click', () => {
    if (!genOut) return;
    const blob = new Blob([genOut.textContent], { type: 'text/css' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url;
    a.download = `toolskin-gradient-${gen.kind}.css`;
    a.click();
    URL.revokeObjectURL(url);
  });
}

// Initialize generator state
applyGen();
