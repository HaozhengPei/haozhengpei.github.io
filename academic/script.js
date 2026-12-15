(() => {
  'use strict';
  document.documentElement.classList.add('js');
  const toggle = document.querySelector('.menu-toggle');
  const navigation = document.querySelector('#primary-nav');
  if (!toggle || !navigation) return;
  const setOpen = (open) => {
    toggle.setAttribute('aria-expanded', String(open));
    navigation.classList.toggle('is-open', open);
  };
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  navigation.addEventListener('click', (event) => {
    if (event.target.closest('a')) setOpen(false);
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      toggle.focus();
    }
  });
  window.addEventListener('pageshow', () => setOpen(false));
  document.addEventListener('click', event => {
    if (!toggle.contains(event.target)) setOpen(false);
  });
  document.addEventListener('focusin', event => {
    if (!toggle.contains(event.target) && !navigation.contains(event.target)) setOpen(false);
  });
  const desktop = window.matchMedia('(min-width: 921px)');
  desktop.addEventListener('change', () => setOpen(false));
})();
