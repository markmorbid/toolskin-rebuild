/* Actual Gecko capability, not the "Mozilla" UA prefix (also used by Chromium). */
document.documentElement.classList.toggle(
  'ts-moz-env',
  CSS.supports('-moz-appearance', 'none') && !CSS.supports('selector(::-webkit-scrollbar)')
)
