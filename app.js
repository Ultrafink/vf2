{
  'use strict';

  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const body = document.body;

  /* ---------------- intro ---------------- */
  const intro = $('#intro');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const INTRO_MIN = reduced ? 300 : 2600;   // ms the logo animation needs
  const INTRO_MAX = 6000;                   // never wait longer than this
  const t0 = performance.now();
  let ready = false, skip = false, finished = false;

  const bar = $('.i-bar i', intro);
  const setBar = p => bar.style.setProperty('--p', p.toFixed(3));

  // wait for the hero photo (and fonts) so the page appears complete
  const heroImg = $('.hero-img');
  const waits = [
    new Promise(res => { if (heroImg.complete) res(); else { heroImg.onload = heroImg.onerror = res; } }),
    document.fonts ? document.fonts.ready : Promise.resolve()
  ];
  let done = 0;
  waits.forEach(p => p.then(() => setBar(++done / waits.length)));
  Promise.all(waits).then(() => { ready = true; tryFinish(); });

  intro.addEventListener('click', () => { skip = true; ready = true; tryFinish(); });
  setTimeout(() => { skip = true; ready = true; tryFinish(); }, INTRO_MAX);

  function tryFinish() {
    if (finished || !ready) return;
    const t = performance.now() - t0;
    if (!skip && t < INTRO_MIN) { setTimeout(tryFinish, INTRO_MIN - t); return; }
    finished = true;
    window.scrollTo(0, 0);

    // fly the intro logo into the header logo
    const logo = $('.i-logo', intro);
    const target = $('.site-head .brand img');
    const a = logo.getBoundingClientRect(), b = target.getBoundingClientRect();
    const dx = (b.left + b.width / 2) - (a.left + a.width / 2);
    const dy = (b.top + b.height / 2) - (a.top + a.height / 2);
    const sc = b.width / a.width;
    intro.classList.add('leave');
    requestAnimationFrame(() => { logo.style.transform = `translate(${dx}px, ${dy}px) scale(${sc})`; });
    setTimeout(() => body.classList.remove('is-intro'), 700);
    setTimeout(() => intro.remove(), 1150);
  }

  /* ---------------- header ---------------- */
  const head = $('.site-head');
  const onScroll = () => head.classList.toggle('scrolled', scrollY > 40);
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------------- cover photo: follows the cursor, warm light, scroll depth ---------------- */
  const hero = $('.hero');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!reduced && finePointer) {
    const st = { x: 0, y: 0, s: 1.1, tx: 0, ty: 0, ts: 1.1 };
    let heroH = hero.offsetHeight;
    addEventListener('resize', () => { heroH = hero.offsetHeight; });

    hero.addEventListener('pointermove', e => {
      const r = hero.getBoundingClientRect();
      const nx = (e.clientX - r.left) / r.width - 0.5;      // -0.5 … 0.5
      const ny = (e.clientY - r.top) / r.height - 0.5;
      st.tx = -nx * 28;                                       // image drifts away from the cursor
      st.ty = -ny * 18;
      hero.style.setProperty('--mx', (e.clientX - r.left) + 'px');
      hero.style.setProperty('--my', (e.clientY - r.top) + 'px');
      hero.classList.add('lit');
    });
    hero.addEventListener('pointerleave', () => { st.tx = 0; st.ty = 0; hero.classList.remove('lit'); });

    const img = $('.hero-img');
    (function tick() {
      st.ts = body.classList.contains('is-intro') ? 1.1 : 1.04;  // slow settle after the intro
      st.x += (st.tx - st.x) * 0.06;
      st.y += (st.ty - st.y) * 0.06;
      st.s += (st.ts - st.s) * 0.025;
      const sy = Math.min(scrollY, heroH) * 0.18;               // a little depth on scroll
      img.style.setProperty('--px', st.x.toFixed(2) + 'px');
      img.style.setProperty('--py', (st.y + sy).toFixed(2) + 'px');
      img.style.setProperty('--s', st.s.toFixed(4));
      requestAnimationFrame(tick);
    })();
  }

  /* ---------------- mobile menu ---------------- */
  const burgers = $$('.burger');
  const setMenu = open => {
    body.classList.toggle('menu-open', open);
    burgers.forEach(b => {
      b.setAttribute('aria-expanded', String(open));
      b.setAttribute('aria-label', open ? 'Menü schließen' : 'Menü öffnen');
    });
  };
  burgers.forEach(b => b.addEventListener('click', () => setMenu(!body.classList.contains('menu-open'))));
  $$('#menu a').forEach(a => a.addEventListener('click', () => setMenu(false)));
  addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

  /* ---------------- reveal on scroll ---------------- */
  const io = new IntersectionObserver(entries => {
    for (const e of entries) {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  $$('.reveal').forEach(el => io.observe(el));

  /* ---------------- product shelves (carousels) ---------------- */
  $$('.shelf').forEach(shelf => {
    const track = $('.shelf-track', shelf);
    const prev = $('.shelf-prev', shelf), next = $('.shelf-next', shelf);
    const thumb = $('.shelf-bar i', shelf);
    const step = () => { const c = $('.prod', track); return c ? c.offsetWidth + 18 : track.clientWidth * 0.8; };

    function update() {
      const max = track.scrollWidth - track.clientWidth;
      const scrollable = max > 4;
      shelf.classList.toggle('static', !scrollable);
      const p = scrollable ? track.scrollLeft / max : 1;
      const w = scrollable ? track.clientWidth / track.scrollWidth : 1;
      thumb.style.width = (w * 100) + '%';
      thumb.style.transform = `translateX(${p * (1 / w - 1) * 100}%)`;
      prev.disabled = track.scrollLeft < 4;
      next.disabled = track.scrollLeft > max - 4;
      shelf.classList.toggle('at-end', track.scrollLeft > max - 4);
    }
    prev.addEventListener('click', () => track.scrollBy({ left: -step() }));
    next.addEventListener('click', () => track.scrollBy({ left: step() }));
    track.addEventListener('scroll', update, { passive: true });
    addEventListener('resize', update);
    update();

    // keyboard
    track.addEventListener('keydown', e => {
      if (e.key === 'ArrowRight') { track.scrollBy({ left: step() }); e.preventDefault(); }
      if (e.key === 'ArrowLeft')  { track.scrollBy({ left: -step() }); e.preventDefault(); }
    });

    // drag with the mouse
    let drag = null;
    track.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      drag = { x: e.clientX, left: track.scrollLeft, moved: false };
    });
    addEventListener('pointermove', e => {
      if (!drag) return;
      const dx = e.clientX - drag.x;
      if (!drag.moved && Math.abs(dx) > 5) { drag.moved = true; track.classList.add('dragging'); }
      if (drag.moved) track.scrollLeft = drag.left - dx;
    });
    addEventListener('pointerup', () => {
      if (!drag) return;
      const moved = drag.moved;
      drag = null;
      if (moved) {                                  // let snapping settle on the nearest card
        const w = step();
        const target = Math.round(track.scrollLeft / w) * w;
        track.classList.remove('dragging');
        track.scrollTo({ left: target });
      }
    });

    // once, when the shelf comes into view: a small "peek" so people see it moves
    if (!reduced) {
      const seen = new IntersectionObserver(([en]) => {
        if (!en.isIntersecting) return;
        seen.disconnect();
        if (track.scrollWidth - track.clientWidth < 4) return;
        setTimeout(() => {
          shelf.classList.add('hint');
          setTimeout(() => shelf.classList.remove('hint'), 2600);
        }, 500);
      }, { threshold: 0.5 });
      seen.observe(shelf);
    }
  });

  /* ---------------- lightbox for the work grid ---------------- */
  const lb = $('#lb');
  const lbImg = $('img', lb);
  const works = $$('.work');
  let cur = -1, lastFocus = null;

  function show(i) {
    cur = (i + works.length) % works.length;
    const a = works[cur];
    lbImg.src = a.getAttribute('href');
    lbImg.alt = $('img', a).alt;
  }
  function openLb(i) {
    lastFocus = document.activeElement;
    show(i);
    lb.hidden = false;
    body.style.overflow = 'hidden';
    $('.lb-close', lb).focus();
  }
  function closeLb() {
    lb.hidden = true;
    body.style.overflow = '';
    if (lastFocus) lastFocus.focus();
  }
  works.forEach((a, i) => a.addEventListener('click', e => { e.preventDefault(); openLb(i); }));
  $('.lb-close', lb).addEventListener('click', closeLb);
  $('.lb-prev', lb).addEventListener('click', () => show(cur - 1));
  $('.lb-next', lb).addEventListener('click', () => show(cur + 1));
  lb.addEventListener('click', e => { if (e.target === lb) closeLb(); });
  addEventListener('keydown', e => {
    if (lb.hidden) return;
    if (e.key === 'Escape') closeLb();
    if (e.key === 'ArrowRight') show(cur + 1);
    if (e.key === 'ArrowLeft') show(cur - 1);
  });
  // swipe on phones
  let sx = null;
  lb.addEventListener('touchstart', e => { sx = e.touches[0].clientX; }, { passive: true });
  lb.addEventListener('touchend', e => {
    if (sx === null) return;
    const dx = e.changedTouches[0].clientX - sx;
    if (Math.abs(dx) > 50) show(cur + (dx < 0 ? 1 : -1));
    sx = null;
  });
}
