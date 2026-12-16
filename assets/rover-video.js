(() => {
  'use strict';
  for (const figure of document.querySelectorAll('[data-rover]')) {
    const video = figure.querySelector('video');
    const overlay = figure.querySelector('.rover-start');
    const chapters = [...figure.querySelectorAll('[data-seek]')];
    const markers = chapters.map(link => Number(link.dataset.seek));
    const direct = figure.querySelector('.rover-fallback');
    // Without JavaScript the native player and ordinary media links still work.
    if (!video || !overlay || !video.canPlayType('video/mp4')) continue;
    const showNative = () => {
      overlay.hidden = true;
      video.controls = true;
    };
    const fail = () => {
      showNative();
      direct.hidden = false;
    };
    const startAt = (time, focusPlayer) => {
      if (video.error) { fail(); return; }
      showNative();
      if (focusPlayer) video.focus({preventScroll: true});
      // Keep the scene in view when a reader jumps from a partially scrolled page.
      const bounds = video.getBoundingClientRect();
      const top = document.querySelector('.detail-header, .site-header')?.getBoundingClientRect().bottom || 0;
      if (bounds.top < top || bounds.bottom > window.innerHeight) {
        video.scrollIntoView({block: 'start', behavior: 'auto'});
      }
      if (time != null) {
        // The first seek can be requested before metadata is available on mobile.
        video.currentTime = time;
      }
      video.play()?.catch(error => {
        if (error.name !== 'AbortError') fail();
      });
    };
    const markChapter = () => {
      const time = video.currentTime;
      chapters.forEach((chapter, i) => {
        const active = time >= markers[i] && time < (markers[i + 1] ?? Infinity);
        if (active && !video.ended) chapter.setAttribute('aria-current','true');
        else chapter.removeAttribute('aria-current');
      });
    };
    overlay.addEventListener('click', () => startAt(null, true));
    chapters.forEach((link,i) => link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || video.error) return;
      event.preventDefault();
      startAt(markers[i], false);
    }));
    video.addEventListener('play', showNative);
    video.addEventListener('timeupdate', markChapter);
    video.addEventListener('ended', markChapter);
    video.addEventListener('error', fail);
    if (!video.error && video.paused && !video.currentTime) {
      video.controls = false;
      overlay.hidden = false;
      direct.hidden = true;
    }
  }
})();
