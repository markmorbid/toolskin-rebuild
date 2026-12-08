/**
 * Toolskin bridge — auto-applies design-system classes to the Webdeck Player DOM.
 * Keeps index.html semantic; theme owns all Toolskin wiring.
 */
(function () {
    'use strict';

    var ROOT_ID = 'web-deck-player';

    var BUTTON_ICON_IDS = {
        volumeButton: true,
        prevButton: true,
        playButton: true,
        stopButton: true,
        nextButton: true,
        infoButton: true
    };

  /* -------------------------------------------------
   * Utils
   * ------------------------------------------------- */
  function addClasses(el, list) {
    if (!el) return;
    list.forEach(cls => {
      if (cls && !el.classList.contains(cls)) {
        el.classList.add(cls);
      }
    });
  }

  /* -------------------------------------------------
   * Range → CSS variable sync (CRITICAL for seekbar)
   * ------------------------------------------------- */
  function bindRangeProgress(el) {
    if (!el || el.__tsRangeBound) return;
    el.__tsRangeBound = true;

    function update() {
      const min = +el.min || 0;
      const max = +el.max || 100;
      const val = +el.value || 0;
      const pct = ((val - min) / (max - min)) * 100;

      el.style.setProperty('--ts-range-val', pct + '%');
    }

    el.addEventListener('input', update);
    el.addEventListener('change', update);

    update();
  }

  /* -------------------------------------------------
   * Enhancers
   * ------------------------------------------------- */
   function enhanceButtons(root) {
    root.querySelectorAll('button').forEach(function (btn) {
        var isToggle = btn.classList.contains('toggle-button');
        var isIcon = BUTTON_ICON_IDS[btn.id];

        if (isToggle) {
            addClasses(btn, ['ts-btn', 'ts-btn--secondary', 'ts-btn--compact', 'wdp-toggle']);
        } else if (isIcon) {
            addClasses(btn, ['ts-btn', 'ts-btn--secondary', 'ts-btn--icon', 'wdp-icon-btn']);
        } else {
            addClasses(btn, ['ts-btn', 'ts-btn--secondary']);
        }
    });
}

  function enhanceInputs(root) {
    root.querySelectorAll('input[type="range"]').forEach(el => {
      addClasses(el, ['ts-range']);

      if (el.id === 'seekBar') el.classList.add('wdp-seek');
      if (el.id === 'volumeBar') el.classList.add('wdp-volume');

      bindRangeProgress(el); // 🔥 CRITICAL FIX
    });

    root.querySelectorAll('select').forEach(el => {
      if (!el.classList.contains('ts-ui-select_css')) {
        el.classList.add('ts-ui-select_css');
      }
    });
  }

  function enhanceStructure(root) {
    addClasses(root, ['wdp-shell']);

    root.querySelectorAll('.player-row').forEach(el => {
      el.classList.add('wdp-row');
    });

    document.documentElement.setAttribute('data-ts-theme', 'dark');
    document.documentElement.setAttribute('data-theme', 'dark');
  }
  /* -------------------------------------------------
   * Draggable Auto Resolver
   * ------------------------------------------------- */
  function resolveDraggableOptions(el) {
    let handle = null;

    const h = el.querySelector('#player-title-bar');
    if (h) handle = '#player-title-bar';

    return {
      handle,
      strictHandle: !!handle,
      interactive: true
    };
  }

  function enhanceDraggable(root) {
    const el = root;

    if (!el.classList.contains('ts-ui-draggable')) {
      el.classList.add('ts-ui-draggable');
    }

    if (window.ToolskinUIKit?.Draggable) {
      window.ToolskinUIKit.Draggable(el, resolveDraggableOptions(el));
    }
  }

  /* The player controls already exist after the deferred scripts run.
     The playlist bridge decorates its own injected button before insertion.
     Do not scan/reinitialize the shell on media status DOM changes. */
  let enhancedRoot;
  let initializedUIKit;

  function init() {
    const root = document.getElementById(ROOT_ID);
    if (!root) return;

    if (enhancedRoot !== root) {
      enhancedRoot = root;
      initializedUIKit = null;
      enhanceStructure(root);
      enhanceButtons(root);
      enhanceInputs(root);
    }

    const ui = window.ToolskinUIKit;
    if (ui && initializedUIKit !== ui) {
      initializedUIKit = ui;
      ui.init(root);
      enhanceDraggable(root);
    }
  }

  window.addEventListener('ts:ready', init);
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})();
