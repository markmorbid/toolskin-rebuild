/* Gecko may parse ::-webkit-scrollbar without painting its parts. */
document.documentElement.classList.toggle(
  'ts-moz-env',
  CSS.supports('-moz-appearance', 'none')
)
