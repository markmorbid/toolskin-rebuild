
/**
 * ─────────────────────────────────────────────────────────────────────
 *   RANGE SLIDER MODULE
 *   Auto‑creates value badges, keeps gradient fill in sync,
 *   works with programmatic value changes.
 * ─────────────────────────────────────────────────────────────────────
 */
(function(global) {
  'use strict';

  // ── Helpers ──
  function autoUnit(input) {
    const id = input.id || '';
    if (input.dataset.unit) return input.dataset.unit;
    if (id.includes('radius') || id.includes('size')) return 'px';
    if (id.includes('scale') || id.includes('zoom')) return '%';
    if (id.includes('opacity') || id.includes('alpha')) return '';
    return '';
  }

  function formatValue(value, unit, step) {
    if (unit === '%' && step && parseFloat(step) < 1) {
      return Math.round(value * 100) + unit;
    }
    if (unit === 'px') {
      return Math.round(value) + unit;
    }
    return value + unit;
  }

  // ── Main class ──
  class ToolskinRange {
    constructor() {
      this.sliders = [];
      this.rafId = null;
      this.init();
    }

    init() {
      const inputs = document.querySelectorAll('input[type="range"].ts-range');
      inputs.forEach(input => {
        // Avoid double‑binding
        if (input._tsRange) return;
        input._tsRange = true;

        // ── Ensure value badge exists ──
        let badge = input.parentNode?.querySelector('.ts-range-val');
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'ts-range-val';
          if (input.parentNode) {
            input.parentNode.insertBefore(badge, input.nextSibling);
          } else {
            input.after(badge);
          }
        }

        // ── Store reference ──
        const sliderData = { input, badge };
        this.sliders.push(sliderData);

        // ── Bind events ──
        const update = () => this.updateSlider(sliderData);
        input.addEventListener('input', update);
        // Listen to programmatic changes via attribute
        const observer = new MutationObserver(() => update());
        observer.observe(input, { attributes: true, attributeFilter: ['value'] });

        // ── Initial update ──
        this.updateSlider(sliderData);
      });
    }

    updateSlider({ input, badge }) {
      // Use requestAnimationFrame to avoid layout thrash
      if (this.rafId) cancelAnimationFrame(this.rafId);
      this.rafId = requestAnimationFrame(() => {
        const min = parseFloat(input.min) || 0;
        const max = parseFloat(input.max) || 100;
        const val = parseFloat(input.value) || min;
        const percent = max !== min ? ((val - min) / (max - min)) * 100 : 0;

        // Update CSS variables for gradient
        input.style.setProperty('--ts-range-val', val);
        input.style.setProperty('--ts-range-min', min);
        input.style.setProperty('--ts-range-max', max);
        input.style.setProperty('--ts-range-percent', percent + '%');

        // Update badge text
        const unit = autoUnit(input);
        const step = input.step;
        badge.textContent = formatValue(val, unit, step);
        this.rafId = null;
      });
    }

    // ── Refresh all sliders (useful after programmatic bulk changes) ──
    refresh() {
      this.sliders.forEach(data => this.updateSlider(data));
    }

    // ── Static: re‑scan DOM for new sliders ──
    static reload() {
      const instance = new ToolskinRange();
      return instance;
    }
  }
  // end of class

  // ── Expose globally ──
  global.ToolskinRange = ToolskinRange;

  // ── Auto‑init on DOM ready ──
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
      global.__tsRange = new ToolskinRange();
    });
  } else {
    global.__tsRange = new ToolskinRange();
  }

})(window);