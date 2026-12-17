(() => {
  const stage = document.getElementById('stage');
  const sets = {
    north: document.getElementById('moonsNorth'),
    south: document.getElementById('moonsSouth'),
  };
  const days = [...document.querySelectorAll('.day')];
  const toggle = document.getElementById('toggle');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Scale the design to fit the window ----------
  // Desktop frame 1280×800; tall windows (phones) use the mobile frame 375×812 (style.css @media)
  const mobileQuery = window.matchMedia('(max-aspect-ratio: 4/5)');
  const MOBILE = mobileQuery.matches;
  mobileQuery.addEventListener('change', () => window.location.reload());   // switch layouts cleanly
  const DESIGN_W = MOBILE ? 375 : 1280, DESIGN_H = MOBILE ? 812 : 800;
  // mobile moons: the overlay glow is baked for the mobile layout (1:209 / 1:1440)
  if (MOBILE) document.querySelectorAll('.moon img[src$="-ov.png"]').forEach(img => { img.src = img.getAttribute('src').replace('-ov.png', '-ov-m.png'); });
  let scale = 1, STAGE_H = DESIGN_H;
  // Phones are fitted to the screen width. The row of Moon phases always sits in the middle of the screen, and
  // the stars, the title, the Moon row and the orbit line are spaced evenly around it (the same gap between each);
  // on a shorter screen that gap gets smaller and the Earth's bottom is cropped. Very short screens (under
  // H_MIN design px tall) are scaled down a bit instead.
  const H_MIN = 646;
  function viewH() {
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
    document.body.appendChild(probe);
    const h = probe.getBoundingClientRect().height || window.innerHeight;
    probe.remove();
    return Math.min(h, window.innerHeight);
  }
  const LOWER = MOBILE ? [...stage.querySelectorAll('.glow-frame, .iso-a, .iso-b, .vec-dodge, .layer1, .date, .ellipse, .pin')] : [];
  const lowerTop = LOWER.map(n => parseFloat(getComputedStyle(n).top));
  function fit() {
    if (!MOBILE) {
      scale = Math.min(window.innerWidth / DESIGN_W, window.innerHeight / DESIGN_H);
    } else {
      const vh = viewH();
      scale = Math.min(window.innerWidth / DESIGN_W, vh / H_MIN);
      STAGE_H = Math.min(DESIGN_H, vh / scale);
      stage.style.height = `${STAGE_H.toFixed(1)}px`;
      // design (1:209): stars 96–193 · title 236–306 · moons 367–409 · orbit line's top 496 · toggle ends at 70
      const mTop = STAGE_H / 2 - 21, mBot = STAGE_H / 2 + 21;
      // on a short screen the star field gets a little flatter first (97 → down to 58px), so the gaps can stay ≥ ~40
      const room = mTop - 78 - 70;                                  // from under the toggle to the Moon row, minus the title
      const starsH = Math.max(58, Math.min(97, room - 2 * 40));
      const G = Math.max(14, Math.min(60, (room - starsH) / 2));    // the shared gap
      const titleTop = mTop - G - 70, starsTop = titleTop - G - starsH;
      stage.querySelectorAll('.moons').forEach(n => { n.style.translate = `0 ${(mTop - 367).toFixed(1)}px`; });
      stage.querySelector('.title').style.translate = `0 ${(titleTop - 236).toFixed(1)}px`;
      stage.querySelectorAll('.star').forEach(st => { st.style.top = `${(starsTop + (st.dataset.y0 - 96) * starsH / 97).toFixed(1)}px`; });
      const dy = mBot + G - 496;                                   // orbit line, dates, pin, Earth
      LOWER.forEach((n, i) => { n.style.top = `${(lowerTop[i] + dy).toFixed(1)}px`; });   // (top, not a transform: keeps the blend modes working)
    }
    stage.style.setProperty('--scale', scale);
    stage.style.setProperty('--sx', `${((window.innerWidth - DESIGN_W * scale) / 2).toFixed(2)}px`);
    stage.style.setProperty('--sy', `${Math.max(0, (window.innerHeight - STAGE_H * scale) / 2).toFixed(2)}px`);
  }
  let lastW = window.innerWidth;
  window.addEventListener('resize', () => {
    if (MOBILE && Math.abs(window.innerWidth - lastW) < 3) {          // browser bars sliding in/out: keep the layout, just re-centre
      stage.style.setProperty('--sy', `${Math.max(0, (window.innerHeight - STAGE_H * scale) / 2).toFixed(2)}px`);
      return;
    }
    lastW = window.innerWidth; fit();
  });
  fit();

  const isSouth = () => stage.classList.contains('south');
  const currentSet = () => (isSouth() ? sets.south : sets.north);

  // ---------- Date hover → matching moon glows ----------
  function glow(i) {
    const set = currentSet();
    set.classList.add('is-hovering');
    set.querySelectorAll('.moon').forEach(m => m.classList.toggle('is-glowing', Number(m.dataset.i) === i));
  }
  function clearGlow() {
    Object.values(sets).forEach(set => {
      set.classList.remove('is-hovering');
      set.querySelectorAll('.moon.is-glowing').forEach(m => m.classList.remove('is-glowing'));
    });
  }
  days.forEach(d => {
    const i = Number(d.dataset.i);
    d.addEventListener('mouseenter', () => glow(i));
    d.addEventListener('mouseleave', clearGlow);
    d.addEventListener('focus', () => glow(i));
    d.addEventListener('blur', clearGlow);
    // touch: tap a date to light its moon (tap anywhere else to clear)
    d.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') { e.stopPropagation(); glow(i); } });
  });
  document.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') clearGlow(); });

  // ---------- Pin → story page (soft fade out first) ----------
  const pin = document.getElementById('pin');
  pin.addEventListener('click', e => {
    if (reduceMotion) return;
    e.preventDefault();
    document.body.classList.add('is-leaving');
    setTimeout(() => { window.location.href = pin.href; }, 600);
  });

  // ---------- Hemisphere switch ----------
  // Outgoing moons fade from the edges toward the center;
  // then incoming moons appear from the full moon (index 5) outward.
  const CENTER = 5;
  const OUT_STEP = 0.07;   // s between each ring fading out
  const IN_START = 0.5;    // s before the full moon starts to appear
  const IN_STEP = 0.11;    // s between each ring fading in

  function setDelays(set, fn) {
    set.querySelectorAll('.moon').forEach(m => {
      const d = Math.abs(Number(m.dataset.i) - CENTER); // 0 = full moon, 5 = new moons at the edges
      m.style.setProperty('--delay', reduceMotion ? '0s' : `${fn(d).toFixed(2)}s`);
    });
  }

  toggle.addEventListener('click', () => {
    clearGlow();
    const toSouth = !isSouth();
    const outgoing = toSouth ? sets.north : sets.south;
    const incoming = toSouth ? sets.south : sets.north;

    setDelays(outgoing, d => (CENTER - d) * OUT_STEP);
    setDelays(incoming, d => IN_START + d * IN_STEP);
    outgoing.classList.add('is-hidden');
    incoming.classList.remove('is-hidden');

    stage.classList.toggle('south', toSouth);
    toggle.setAttribute('aria-checked', String(toSouth));
    toggle.setAttribute('aria-label', toSouth ? 'Northern Hemisphere' : 'Southern Hemisphere');
    outgoing.setAttribute('aria-hidden', 'true');
    incoming.setAttribute('aria-hidden', 'false');
  });

  // ---------- Coming back from the story (page 5 pins): index.html?hemi=south → start on the Southern Hemisphere ----------
  if (window.location.hash === '#south' || new URLSearchParams(window.location.search).get('hemi') === 'south') {
    stage.classList.add('no-anim');          // switch straight away, without the fade
    toggle.click();
    void stage.offsetWidth;
    requestAnimationFrame(() => requestAnimationFrame(() => stage.classList.remove('no-anim')));
  }

  // ---------- Stars: lively drift + glow pulse, pushed away by the cursor ----------
  // [left, top, size] from the revised Figma star layers (desktop 41:5718 + 41:5749, mobile 1:384 + 1:397)
  const STARS_D = [[1201,273,15],[935,175,15],[965,65,10],[1104,62,10],[1034,230,20],[1066,125,15],[1189,96,20],[1011,159,10],[1143,203,10],[1241,167,10],
                   [287,140,10],[42,190,10],[103,286,20],[344,65,15],[86,81,15],[212,228,10],[139,185,10],[392,185,10],[193,99,20]];
  const STARS_M = [[274,181,7],[285,99,7],[341,112,5],[311,143,5],[192,107,5],[242,129,10],[216,188,5],[73,148,10],[30,112,7],[125,126,5],[34,163,5],[105,188,5],[161,161,7],[90,96,7]];
  const starBox = document.getElementById('stars');
  (MOBILE ? STARS_M : STARS_D).forEach(([x, y, size]) => {
    const e = document.createElement('span');
    e.className = 'star';
    e.dataset.y0 = y;
    e.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px;--tw:${(2.4 + Math.random() * 2.2).toFixed(2)}s;--td:${(-Math.random() * 4).toFixed(2)}s`;
    starBox.appendChild(e);
  });
  fit();   // place the new stars for this screen (mobile)
  const stars = [...document.querySelectorAll('.star')].map((el, k) => ({
    el,
    cx: el.offsetLeft + el.offsetWidth / 2,   // star centre in design px
    cy: el.offsetTop + el.offsetHeight / 2,
    // drift: each star gets its own slow, slightly different orbit
    ax: (MOBILE ? 5 : 8) + Math.random() * (MOBILE ? 5 : 8),   // a lively wander (twice the old range)
    ay: (MOBILE ? 5 : 8) + Math.random() * (MOBILE ? 5 : 8),
    sx: 0.0006 + Math.random() * 0.0006,
    sy: 0.0005 + Math.random() * 0.0006,
    ph: Math.random() * Math.PI * 2 + k,
    // spring state for the cursor push
    x: 0, y: 0, vx: 0, vy: 0,
  }));

  const PUSH_RADIUS = 150;   // design px — how close the cursor must be
  const PUSH_MAX = 15;       // design px — strongest displacement (was 22, reduced to ~2/3)
  const STIFFNESS = 0.045;   // lower = more "resistance" / lag
  const DAMPING = 0.84;      // lower = settles faster

  const mouse = { x: -9999, y: -9999 };
  const toMouse = e => {
    const r = stage.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / scale;
    mouse.y = (e.clientY - r.top) / scale;
  };
  window.addEventListener('pointermove', toMouse);
  window.addEventListener('pointerdown', toMouse);
  // a finger lifted = no cursor any more, so the stars drift back
  window.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') mouse.x = mouse.y = -9999; });
  window.addEventListener('pointercancel', () => { mouse.x = mouse.y = -9999; });
  document.addEventListener('mouseleave', () => { mouse.x = mouse.y = -9999; });


  // ---------- Dotted orbit + arrows: slow flow along their lines ----------
  // Both move at the same speed, in design px per second.
  const FLOW_SPEED = MOBILE ? 16 : 24;   // dotted orbit + arrows (design px/s); PC another 1.5× faster
  // path units per design px (the mobile layout draws the same curves smaller)
  const unitsPer = (svg, vbW, vbH) => {
    const r = svg.getBoundingClientRect();
    return ((vbW / (r.width / scale)) + (vbH / (r.height / scale))) / 2;
  };

  const dotsPath = document.getElementById('dotsPath');
  const DOT_SPEED = FLOW_SPEED * unitsPer(dotsPath.ownerSVGElement, 1351.57, 1805.47);
  const DOT_GAP = dotsPath.getTotalLength() / Number(dotsPath.getAttribute('pathLength')); // ≈14.5px

  const arcPath = document.getElementById('arcPath');
  const arcLen = arcPath.getTotalLength();
  // Arrows loop over the part of the arc that is on screen (stage left edge → right edge),
  // plus a small margin so each chevron slides fully out before it comes back on the left.
  const ARC_SPEED = FLOW_SPEED * unitsPer(arcPath.ownerSVGElement, 2113.17, 656.53);
  const EDGE_MARGIN = 15 * ARC_SPEED / FLOW_SPEED;
  // where the arc enters / leaves the stage (desktop: 24.07% / 75.98% of its length)
  let enter = 0.2407, leave = 0.7598;
  if (MOBILE) {
    const ctm = arcPath.getScreenCTM(), sr = stage.getBoundingClientRect();
    const sx = s => { const p = arcPath.getPointAtLength(s); return (p.x * ctm.a + p.y * ctm.c + ctm.e - sr.left) / scale; };
    const N = 400;
    let a = null, b = null;
    for (let k = 0; k <= N; k++) {
      const x = sx(arcLen * k / N);
      if (x >= 0 && a === null) a = k / N;
      if (x <= DESIGN_W) b = k / N;
    }
    if (a !== null && b !== null) { enter = a; leave = b; }
  }
  const LOOP_START = enter * arcLen - EDGE_MARGIN;   // where the arc enters the screen (left)
  const LOOP_END = leave * arcLen + EDGE_MARGIN;     // where it leaves the screen (right)
  const LOOP_LEN = LOOP_END - LOOP_START;
  const ARROW_COUNT = 3;
  const ARROW_GAP = LOOP_LEN / ARROW_COUNT;           // same spacing everywhere, including across the wrap
  const ANCHOR = 0.5021 * arcLen;                     // top arrow starts where it is in the design
  const arrowLayer = document.getElementById('arcArrows');
  const arrows = Array.from({ length: ARROW_COUNT }, () => {
    const a = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    a.setAttribute('d', 'M-9.09 -9.09 L0 0 L-9.09 9.1'); // chevron, tip at the origin
    arrowLayer.appendChild(a);
    return a;
  });

  function flow(t) {
    const secs = reduceMotion ? 0 : t / 1000;
    const travelled = secs * ARC_SPEED;

    // dots: shift the dash pattern forward along the line
    dotsPath.style.strokeDashoffset = -(((secs * DOT_SPEED) / DOT_GAP) % 1);

    // arrows: evenly spaced; leaving on the right, they re-enter on the left at the same spacing
    arrows.forEach((a, k) => {
      const offset = ANCHOR - LOOP_START + k * ARROW_GAP + travelled;
      const s = LOOP_START + ((offset % LOOP_LEN) + LOOP_LEN) % LOOP_LEN;
      const p = arcPath.getPointAtLength(s);
      const q = arcPath.getPointAtLength(Math.min(arcLen, s + 1));
      const r = arcPath.getPointAtLength(Math.max(0, s - 1));
      const angle = Math.atan2(q.y - r.y, q.x - r.x) * 180 / Math.PI;
      a.setAttribute('transform', `translate(${p.x.toFixed(2)} ${p.y.toFixed(2)}) rotate(${angle.toFixed(2)})`);
    });
  }

  function tick(t) {
    flow(t);
    for (const s of stars) {
      // where the cursor wants to push this star
      let tx = 0, ty = 0;
      const dx = s.cx + s.x - mouse.x;
      const dy = s.cy + s.y - mouse.y;
      const dist = Math.hypot(dx, dy);
      if (dist < PUSH_RADIUS && dist > 0.001) {
        const f = Math.pow(1 - dist / PUSH_RADIUS, 2) * PUSH_MAX;
        tx = (dx / dist) * f;
        ty = (dy / dist) * f;
      }
      // spring toward that target (gives the soft, resisting feel)
      s.vx = (s.vx + (tx - s.x) * STIFFNESS) * DAMPING;
      s.vy = (s.vy + (ty - s.y) * STIFFNESS) * DAMPING;
      s.x += s.vx;
      s.y += s.vy;

      const fx = Math.sin(t * s.sx + s.ph) * s.ax;
      const fy = Math.cos(t * s.sy + s.ph * 1.3) * s.ay;
      s.el.style.transform = `translate(${(s.x + fx).toFixed(2)}px, ${(s.y + fy).toFixed(2)}px)`;
    }
    requestAnimationFrame(tick);
  }
  if (reduceMotion) flow(0); else requestAnimationFrame(tick);

  // ---------- Loading → sunset → the home page comes in ----------
  // The orange light is the Sun: while the page loads it sets behind the Earth (night falls),
  // then the stars, title, toggle and moons fade in one after another, the orbit line and the dotted
  // line are drawn in the direction they move, the dates follow the line, and the pin comes last.
  (function intro() {
    const params = new URLSearchParams(window.location.search);
    const seen = (() => { try { return sessionStorage.getItem('moonIntro') === '1'; } catch (e) { return false; } })();
    const skipSunset = seen || params.get('hemi') === 'south' || window.location.hash === '#south';
    const drawMasks = [...document.querySelectorAll('.draw-mask')];
    const unmask = () => document.querySelectorAll('.draw-masked').forEach(g => g.removeAttribute('mask'));

    if (reduceMotion) {
      unmask();
      stage.classList.remove('is-loading');
      stage.classList.add('is-done');
      return;
    }

    // delays (seconds after night has fallen)
    const setD = (el, d) => el.style.setProperty('--d', `${d.toFixed(2)}s`);
    document.querySelectorAll('.star').forEach(st => setD(st, Math.random() * 1.0));
    setD(document.querySelector('.title'), 0.3);
    setD(toggle, 0.6);
    Object.values(sets).forEach(set => set.querySelectorAll('.moon').forEach(m => setD(m, 0.9 + Number(m.dataset.i) * 0.08)));
    const DRAW_AT = 1.6;
    days.forEach((d, i) => setD(d, DRAW_AT + 0.35 + i * 0.1));               // the dates follow the line as it is drawn
    setD(pin, DRAW_AT + 1.9);

    // the part of a path that is on screen (0…1 of its length), so the drawing spends its time where it can be seen
    function visibleRange(path) {
      const len = path.getTotalLength(), sr = stage.getBoundingClientRect(), ctm = path.getScreenCTM();
      let a = null, b = 0;
      for (let k = 0; k <= 300; k++) {
        const p = path.getPointAtLength(len * k / 300);
        const x = (p.x * ctm.a + p.y * ctm.c + ctm.e - sr.left) / scale;
        const y = (p.x * ctm.b + p.y * ctm.d + ctm.f - sr.top) / scale;
        if (x >= -10 && x <= DESIGN_W + 10 && y >= -10 && y <= STAGE_H + 10) { if (a === null) a = k / 300; b = k / 300; }
      }
      return a === null ? [0, 1] : [a, b];
    }
    const easeDraw = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
    function draw(maskPath, source, delay, dur) {
      const [a, b] = visibleRange(source);
      maskPath.style.strokeDashoffset = String(1 - a);
      const t0 = performance.now() + delay * 1000;
      return new Promise(done => {
        const step = now => {
          const k = Math.max(0, Math.min(1, (now - t0) / (dur * 1000)));
          const r = k >= 1 ? 1 : a + (b - a) * easeDraw(k);
          maskPath.style.strokeDashoffset = String(1 - r);
          if (k < 1) requestAnimationFrame(step); else done();
        };
        requestAnimationFrame(step);
      });
    }

    function nightfall() {
      stage.classList.remove('is-loading', 'is-setting');
      stage.classList.add('is-done', 'is-intro');
      Promise.all([
        draw(document.getElementById('arcMaskPath'), document.getElementById('arcPath'), DRAW_AT, 1.8),     // left → right, like the arrows
        draw(document.getElementById('dotsMaskPath'), document.getElementById('dotsPath'), DRAW_AT, 2.2),  // the way the dots travel
      ]).then(unmask);
      try { sessionStorage.setItem('moonIntro', '1'); } catch (e) {}
      setTimeout(() => stage.classList.remove('is-intro'), (DRAW_AT + 1.9 + 1.2) * 1000);
    }

    if (skipSunset) { stage.classList.add('is-done'); nightfall(); return; }

    // "LORDING..." is the loading bar: its letters come in one by one as the page loads
    const loadText = document.getElementById('loadText');
    const letters = [...loadText.textContent].map(ch => {
      const sp = document.createElement('span');
      sp.className = 'load-ch';
      sp.textContent = ch;
      return sp;
    });
    loadText.textContent = '';
    letters.forEach(sp => loadText.appendChild(sp));
    const imgs = [...document.images];
    const isDone = img => img.complete;
    let shown = 0;                                    // letters lit so far (smoothly follows the real progress)

    // progress = images loaded so far, but never faster than MIN_MS for the whole word (and done after 7 s at most);
    // when the last letter is in, the Sun sets
    const MIN_MS = 2400, MAX_MS = 7000, SET_MS = 3400;
    const t0 = performance.now();
    let pageLoaded = document.readyState === 'complete';
    window.addEventListener('load', () => { pageLoaded = true; }, { once: true });
    function gauge(now) {
      const t = now - t0;
      const real = pageLoaded || t > MAX_MS ? 1 : imgs.filter(isDone).length / Math.max(1, imgs.length) * 0.95;
      const target = Math.min(real, t / MIN_MS) * letters.length;
      shown += (target - shown) * 0.12;
      if (target >= letters.length && shown > letters.length - 0.02) shown = letters.length;
      letters.forEach((sp, i) => { sp.style.opacity = Math.max(0, Math.min(1, shown - i)).toFixed(3); });
      if (shown >= letters.length) {
        setTimeout(() => {
          stage.classList.add('is-setting');
          setTimeout(nightfall, SET_MS);
        }, 350);
      } else requestAnimationFrame(gauge);
    }
    requestAnimationFrame(gauge);
  })();
})();
