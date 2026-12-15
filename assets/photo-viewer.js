(() => {
  'use strict';

  const links = document.querySelectorAll('a[data-photo][href*="assets/photos/"]');
  if (!links.length || !window.HTMLDialogElement?.prototype.showModal) return;

  const zh = document.documentElement.lang.startsWith('zh');
  const dialog = document.createElement('dialog');
  dialog.className = 'photo-viewer';
  dialog.setAttribute('aria-label', zh ? '照片浏览' : 'Photo viewer');
  dialog.innerHTML = `
    <span class="photo-count" aria-live="polite" aria-atomic="true"></span>
    <button class="photo-close" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button>
    <button class="photo-zoom" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7.5"/><path d="M16 16l5 5M6.5 10h7"/><path class="photo-plus" d="M10 6.5v7"/></svg></button>
    <button class="photo-prev" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>
    <figure>
      <div class="photo-stage"><img alt="" draggable="false"></div>
      <figcaption></figcaption>
    </figure>
    <button class="photo-next" type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>`;
  const close = dialog.querySelector('.photo-close');
  const zoom = dialog.querySelector('.photo-zoom');
  const previous = dialog.querySelector('.photo-prev');
  const next = dialog.querySelector('.photo-next');
  const stage = dialog.querySelector('.photo-stage');
  const img = stage.querySelector('img');
  const caption = dialog.querySelector('figcaption');
  const count = dialog.querySelector('.photo-count');
  close.setAttribute('aria-label', zh ? '关闭照片' : 'Close photo');
  previous.setAttribute('aria-label', zh ? '上一张' : 'Previous photo');
  next.setAttribute('aria-label', zh ? '下一张' : 'Next photo');
  document.body.append(dialog);

  let album, index, opener, gesture, dragged;
  function setZoom(enlarge, point) {
    if (enlarge && (!img.complete || !img.naturalWidth)) return;
    const rect = img.getBoundingClientRect();
    const centerX = point ? point.clientX - rect.left : rect.width / 2;
    const centerY = point ? point.clientY - rect.top : rect.height / 2;
    dialog.classList.toggle('is-zoomed', enlarge);
    zoom.setAttribute('aria-label', enlarge ? (zh ? '缩小照片' : 'Zoom out') : (zh ? '放大照片' : 'Zoom in'));
    img.style.width = enlarge ? rect.width * 2 + 'px' : '';
    stage.scrollLeft = enlarge ? 2 * centerX - stage.clientWidth / 2 : 0;
    stage.scrollTop = enlarge ? 2 * centerY - stage.clientHeight / 2 : 0;
  }
  function show(position) {
    index = (position + album.length) % album.length;
    const link = album[index];
    setZoom(false);
    img.src = link.href;
    img.alt = link.querySelector('img')?.alt || '';
    caption.textContent = link.dataset.caption || img.alt;
    count.textContent = album.length > 1 ? `${index + 1} / ${album.length}` : '';
    previous.hidden = next.hidden = album.length === 1;
  }

  // Each story is a separate album, including its folded-away photos. A portrait stands alone.
  const albums = new Map();
  links.forEach(link => {
    const group = link.closest('#cycling, #harvard-yale, .sports-photos, .personal-story') || link;
    if (!albums.has(group)) albums.set(group, []);
    const photos = albums.get(group);
    photos.push(link);
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      opener = link;
      album = photos;
      dragged = false;
      show(album.indexOf(link));
      document.body.classList.add('photo-viewer-open');
      dialog.showModal();
      close.focus();
    });
  });

  close.addEventListener('click', () => dialog.close());
  previous.addEventListener('click', () => show(index - 1));
  next.addEventListener('click', () => show(index + 1));
  zoom.addEventListener('click', () => setZoom(!dialog.classList.contains('is-zoomed')));
  dialog.addEventListener('keydown', event => {
    if (event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === '+' || event.key === '=') {
      if (!dialog.classList.contains('is-zoomed')) setZoom(true);
    } else if (event.key === '-' || event.key === '0') setZoom(false);
    else if (album.length > 1 && event.key === 'ArrowLeft') show(index - 1);
    else if (album.length > 1 && event.key === 'ArrowRight') show(index + 1);
    else return;
    event.preventDefault();
  });

  // At fit size, a horizontal swipe changes photos. At 2×, drag to pan instead.
  stage.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    dragged = false;
    const pan = dialog.classList.contains('is-zoomed');
    if (pan && event.pointerType === 'touch') return; // Native scrolling and pinch zoom.
    gesture = { id: event.pointerId, x: event.clientX, y: event.clientY, pan,
      left: stage.scrollLeft, top: stage.scrollTop };
    event.target.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', event => {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!dragged && Math.hypot(dx, dy) < 6) return;
    dragged = true;
    if (gesture.pan) {
      stage.scrollLeft = gesture.left - dx;
      stage.scrollTop = gesture.top - dy;
    } else if (album.length > 1 && Math.abs(dx) > Math.abs(dy)) {
      stage.classList.add('is-dragging');
      img.style.transform = `translateX(${dx * .55}px)`;
    }
  });
  function endGesture(event) {
    if (gesture?.id !== event.pointerId) return;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    const swipe = !gesture.pan && event.type === 'pointerup' && album.length > 1 &&
      Math.abs(dx) > Math.max(Math.abs(dy) * 1.4, Math.min(60, stage.clientWidth * .15));
    gesture = undefined;
    stage.classList.remove('is-dragging');
    img.style.transform = '';
    if (swipe) {
      dragged = true;
      show(index + (dx < 0 ? 1 : -1));
    }
  }
  stage.addEventListener('pointerup', endGesture);
  stage.addEventListener('pointercancel', endGesture);
  stage.addEventListener('lostpointercapture', endGesture);
  stage.addEventListener('click', event => {
    if (dragged) return;
    if (event.target === img) setZoom(!dialog.classList.contains('is-zoomed'), event);
    else dialog.close();
  });
  dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
  dialog.addEventListener('close', () => {
    gesture = undefined;
    stage.classList.remove('is-dragging');
    img.style.transform = '';
    document.body.classList.remove('photo-viewer-open');
    opener?.focus({ preventScroll: true });
  });
})();
