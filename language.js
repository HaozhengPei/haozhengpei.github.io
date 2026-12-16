(() => {
  'use strict';

  const sections = document.querySelectorAll('main section[id], main article[id], #sports, #cycling, #harvard-yale');
  const project = location.pathname.match(/\/research\/([^/]+)\/(?:index\.html)?$/)?.[1];
  const projectId = project === 'clink-chop-thud' ? 'object-sounds' : project;
  const counterpart = {
    about: 'background', background: 'about', teaching: 'about',
    life: 'outside', outside: 'life', sports: 'outside',
  };

  // Read near the top of the viewport. The URL fragment can be many sections behind.
  function readingPosition() {
    if (window.scrollY <= 1) return '';
    const contact = document.getElementById('contact');
    if (contact && (contact.getBoundingClientRect().top <= innerHeight * .5 ||
        window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2)) return 'contact';
    const line = Math.max(135, Math.min(220, innerHeight * .3));
    let id = '';
    for (const element of sections) {
      const rect = element.getBoundingClientRect();
      if (rect.height && rect.top <= line) id = element.id;
    }
    return id === 'home' || id === 'top' ? '' : id;
  }

  // Capture before an expanded mobile header can reflow or cover the article.
  const menu = document.querySelector('.menu-toggle');
  let beforeMenu;
  menu?.addEventListener('click', () => {
    beforeMenu = menu.getAttribute('aria-expanded') === 'true' ? undefined : readingPosition();
  }, true);

  const links = document.querySelectorAll([
    '.language-switch', '.academic-switch', '.nav-personal', '.about-bottom a[href$="index.html"]',
    'footer a[href$="index.html"]', '.detail-header nav a[href$="index.html"]',
    '.detail-footer a[href$="#research"]',
  ].join(', '));

  links.forEach(link => {
    const original = link.getAttribute('href');
    function update() {
      const id = (menu?.getAttribute('aria-expanded') === 'true' ? beforeMenu : undefined) ?? readingPosition();
      const target = link.matches('.language-switch') ? id : projectId || counterpart[id] || id;
      const url = new URL(original, document.baseURI);
      url.hash = target;
      link.href = url.href;
    }
    // Native links preserve history, new tabs, modifier keys and the HTML-only fallback.
    link.addEventListener('click', update);
    link.addEventListener('auxclick', update);
    link.addEventListener('contextmenu', update);
    window.addEventListener('pageshow', event => {
      if (event.persisted) link.setAttribute('href', original);
    });
  });
})();
