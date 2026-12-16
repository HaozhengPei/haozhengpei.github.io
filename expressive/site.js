(() => {
  'use strict';
  document.documentElement.classList.add('js');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const header = document.querySelector('.site-header');
  const hero = document.querySelector('.hero');
  const artwork = document.querySelector('.hero-art');
  const links = [...document.querySelectorAll('.site-header nav a[href^="#"]')];
  const sections = [...document.querySelectorAll('main > section[id]')];
  const contact = document.getElementById('contact');
  let scrollFrame = 0;
  const updateScroll = () => {
    header?.classList.toggle('is-scrolled', window.scrollY > 24);
    let current = '';
    const line = (header?.offsetHeight || 90) + 100;
    for (const section of sections) {
      if (section.getBoundingClientRect().top <= line) current = section.id;
    }
    if (current === 'travel') current = 'life';
    if (contact && contact.getBoundingClientRect().top <= innerHeight * .5) current = 'contact';
    for (const link of links) {
      if (link.hash === '#' + current) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    }
    if (artwork && hero) {
      const progress = motion.matches ? 0 : Math.min(1, Math.max(0, window.scrollY / hero.offsetHeight));
      artwork.style.transform = `translate3d(0, ${progress * 35}px, 0) scale(${1 - progress * .035})`;
      artwork.style.opacity = String(1 - progress * .45);
    }
    scrollFrame = 0;
  };
  const requestScrollUpdate = () => {
    if (!scrollFrame) scrollFrame = requestAnimationFrame(updateScroll);
  };
  window.addEventListener('scroll', requestScrollUpdate, { passive: true });
  window.addEventListener('resize', requestScrollUpdate, { passive: true });
  motion.addEventListener('change', requestScrollUpdate);
  updateScroll();
  if ('IntersectionObserver' in window && !motion.matches) {
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        entry.target.classList.remove('is-pending'); observer.unobserve(entry.target);
      }
    }, { threshold: .01, rootMargin: '60px 0px' });
    document.querySelectorAll('.section-heading, .lead-project, .published-project, .current-project, .forecasting-summary, .personal-note, .life-grid, .sports-row, .background-grid').forEach(element => {
      element.classList.add('reveal', 'is-pending'); observer.observe(element);
    });
    motion.addEventListener('change', () => {
      if (motion.matches) document.querySelectorAll('.is-pending').forEach(element => element.classList.remove('is-pending'));
    });
  }
})();

(() => {
  const toggle = document.querySelector('.menu-toggle');
  const navigation = document.getElementById('primary-nav');
  const setOpen = open => {
    toggle.setAttribute('aria-expanded', String(open));
    navigation.classList.toggle('is-open', open);
  };
  toggle.hidden = false;
  toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
  document.addEventListener('click', e => {
    if (!toggle.contains(e.target)) setOpen(false);
  });
  document.addEventListener('focusin', e => {
    if (!navigation.contains(e.target) && !toggle.contains(e.target)) setOpen(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      setOpen(false);
      toggle.focus();
    }
  });
  matchMedia('(max-width:760px)').addEventListener('change', () => setOpen(false));
  addEventListener('pageshow', () => setOpen(false));

  const plot = document.querySelector('.coverage');
  if (!plot) return;
  const chart = plot.querySelector('.plot');
  const choices = [...plot.querySelectorAll('.plot-keys button')];
  const values = plot.querySelectorAll('.metric strong');
  const zh = document.documentElement.lang.startsWith('zh');
  const readout = plot.querySelector('.chart-readout');
  const caption = plot.querySelector('figcaption span');
  const findings = zh ? [
    '全部模式都保留时，真实覆盖率为 100%，认证下界的均值为 86%。下界可以比真实值更保守。',
    '移除三成模式后，真实覆盖率为 70%，认证下界的均值为 68%，近邻召回率仍有 90%。',
    caption.textContent,
    '只剩三成模式时，认证下界的均值为 30%，与真实覆盖率一致。近邻召回率仍有 62%。',
    '1,000 个模式只剩 100 个时，真实覆盖率和认证下界的均值都是 10%，近邻召回率为 28%。'
  ] : [
    'With all modes present, the mean certified lower bound was 86%. A lower bound can be conservative even with full coverage.',
    'With 30% of modes removed, true coverage was 70%. The mean certified lower bound was 68%, while nearest-neighbor recall reached 90%.',
    caption.textContent,
    'Only 30% of modes remained. The mean certified lower bound matched that figure, while nearest-neighbor recall was still 62%.',
    'Just 100 of the 1,000 modes remained. The mean certified lower bound matched the true coverage of 10%, while nearest-neighbor recall was 28%.'
  ];
  let selected = -1;
  const highlight = index => {
    if (selected === index) return;
    selected = index;
    caption.textContent = findings[index];
    const option = choices[index];
    choices.forEach((el,i) => el.setAttribute('aria-pressed',String(i === index)));
    const row = option.dataset.row.split(',');
    values.forEach((v,i) => v.textContent = row[i] + '%');
    plot.style.setProperty('--x', option.style.left);
    chart.querySelectorAll('circle').forEach(c => c.classList.toggle('selected',Number(c.dataset.item) === index));
    readout.textContent = zh ? '移除 ' + option.textContent : option.textContent + ' removed';
  };
  highlight(2);
  choices.forEach((el,i) => {
    el.addEventListener('click', () => highlight(i));
    el.addEventListener('keydown', event => {
      const step = {ArrowLeft:-1,ArrowRight:1,Home:-choices.length,End:choices.length}[event.key];
      if (!step) return;
      event.preventDefault();
      const next = Math.min(choices.length-1,Math.max(0,i+step));
      highlight(next);
      choices[next].focus({preventScroll:true});
    });
  });
  function sample(e) {
    const rect = chart.getBoundingClientRect();
    const percent = 100 * (e.clientX - rect.left) / rect.width;
    let best = Infinity, index = 0;
    choices.forEach((el,i) => {
      const d = Math.abs(percent - parseFloat(el.style.left));
      if (d < best) { best = d; index = i; }
    });
    highlight(index);
  }
  chart.addEventListener('pointermove', e => {
    if (e.pointerType === 'mouse' || Math.abs(e.movementX) > Math.abs(e.movementY)) sample(e);
  });
  chart.addEventListener('click', sample);
})();
