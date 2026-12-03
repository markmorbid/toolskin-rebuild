


  // ═══════════════════════════════════════════════════════════════════════
  //  GLOBAL KNOBS — drives :root → cascades into recipe wall
  // ═══════════════════════════════════════════════════════════════════════
  const root = document.documentElement.style;
  const G = { peak: 0.55, intensity: 1.0, h: 39, c: 0.21, l: 67 };

  function applyGlobal() {
    const tint = `oklch(${G.l}% ${G.c} ${G.h})`;
    root.setProperty('--ts-grad-tint',      tint);
    root.setProperty('--ts-grad-tint-2',    `oklch(${G.l}% ${G.c} ${(G.h + 60) % 360})`);
    root.setProperty('--ts-grad-tint-3',    `oklch(${G.l}% ${G.c} ${(G.h + 180) % 360})`);
    root.setProperty('--ts-grad-tint-cool', `oklch(${Math.min(95,G.l+5)}% ${G.c*0.6} ${(G.h + 220) % 360})`);
    root.setProperty('--ts-grad-tint-deep', `oklch(${Math.max(8,G.l-35)}% ${G.c*0.5} ${G.h})`);
    root.setProperty('--ts-grad-peak',      G.peak);
    root.setProperty('--ts-grad-intensity', G.intensity);
  }
  applyGlobal();

  function bind(id, valId, key, parse, fmt) {
    const el = document.getElementById(id);
    const v  = document.getElementById(valId);
    el.value = G[key];
    el.addEventListener('input', () => {
      G[key] = parse(el.value);
      v.textContent = fmt(G[key]);
      applyGlobal();
    });
  }
  bind('k-p','v-p','peak',     parseFloat, x => x.toFixed(2));
  bind('k-i','v-i','intensity',parseFloat, x => x.toFixed(2));
  bind('k-h','v-h','h',        parseInt,   x => x);
  bind('k-c','v-c','c',        parseFloat, x => x.toFixed(2));
  bind('k-l','v-l','l',        parseInt,   x => x);

  makeTintButtons(document.getElementById('tints'), color => {
    const m = color.match(/oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)\)/);
    if (!m) return;
    G.l = +m[1]; G.c = +m[2]; G.h = +m[3];
    document.getElementById('k-l').value = G.l; document.getElementById('v-l').textContent = G.l;
    document.getElementById('k-c').value = G.c; document.getElementById('v-c').textContent = G.c.toFixed(2);
    document.getElementById('k-h').value = G.h; document.getElementById('v-h').textContent = G.h;
    applyGlobal();
  });


  // ═══════════════════════════════════════════════════════════════════════
  //  GENERATOR  — separate scope, exports CSS
  // ═══════════════════════════════════════════════════════════════════════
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

  function bindGen(id, valId, key, parse, fmt, unit) {
    const el = document.getElementById(id);
    const v  = document.getElementById(valId);
    el.value = gen[key];
    el.addEventListener('input', () => {
      gen[key] = parse(el.value);
      v.textContent = fmt(gen[key]) + (unit || '');
      applyGen();
    });
  }
  document.getElementById('genKind').addEventListener('change', e => { gen.kind = e.target.value; applyGen(); });
  bindGen('gp','gpv','peak',     parseFloat, x => x.toFixed(2));
  bindGen('gi','giv','intensity',parseFloat, x => x.toFixed(2));
  bindGen('ga','gav','angle',    parseInt,   x => x, '°');
  bindGen('gh','ghv','h',        parseInt,   x => x, '°');
  bindGen('gc','gcv','c',        parseFloat, x => x.toFixed(2));
  bindGen('gl','glv','l',        parseInt,   x => x, '%');

  makeTintButtons(document.getElementById('genTints'), color => {
    const m = color.match(/oklch\(([\d.]+)%\s+([\d.]+)\s+([\d.]+)\)/);
    if (!m) return;
    gen.l = +m[1]; gen.c = +m[2]; gen.h = +m[3];
    document.getElementById('gl').value = gen.l; document.getElementById('glv').textContent = gen.l + '%';
    document.getElementById('gc').value = gen.c; document.getElementById('gcv').textContent = gen.c.toFixed(2);
    document.getElementById('gh').value = gen.h; document.getElementById('ghv').textContent = gen.h + '°';
    applyGen();
  });

  // Export buttons
  document.getElementById('copyBtn').addEventListener('click', async () => {
    const text = genOut.textContent;
    try {
      await navigator.clipboard.writeText(text);
      const btn = document.getElementById('copyBtn');
      const old = btn.textContent;
      btn.textContent = '✓ Copied';
      setTimeout(() => btn.textContent = old, 1400);
    } catch(e) {
      alert('Copy failed — select the text manually.');
    }
  });
  document.getElementById('dlBtn').addEventListener('click', () => {
    const blob = new Blob([genOut.textContent], { type: 'text/css' });
    const url  = URL.createObjectURL(blob);
    const a    = document.createElement('a');
    a.href = url;
    a.download = `toolskin-gradient-${gen.kind}.css`;
    a.click();
    URL.revokeObjectURL(url);
  });

  applyGen();
