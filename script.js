(() => {
  const stage = document.getElementById('stage');
  const sets = {
    north: document.getElementById('moonsNorth'),
    south: document.getElementById('moonsSouth'),
  };
  const days = [...document.querySelectorAll('.day')];
  const toggle = document.getElementById('toggle');
  const toggleLabel = document.getElementById('toggleLabel');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Scale the design to fit the window ----------
  // Desktop frame 1280×800; tall windows (phones) use the mobile frame 375×812 (style.css @media)
  const mobileQuery = window.matchMedia('(max-aspect-ratio: 4/5)');
  const MOBILE = mobileQuery.matches;
  mobileQuery.addEventListener('change', () => window.location.reload());   // switch layouts cleanly
  const DESIGN_W = MOBILE ? 375 : 1280, DESIGN_H = MOBILE ? 812 : 800;
  // mobile moons: the overlay glow is baked for the mobile layout (1:209 / 1:1440)
  if (MOBILE) document.querySelectorAll('.moon img[src$="-ov.png"]').forEach(img => { img.src = img.getAttribute('src').replace('-ov.png', '-ov-m.png'); });
  let scale = 1;
  function fit() {
    scale = Math.min(window.innerWidth / DESIGN_W, window.innerHeight / DESIGN_H);
    stage.style.setProperty('--scale', scale);
  }
  window.addEventListener('resize', fit);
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
    toggleLabel.textContent = toSouth ? 'Southern Hemisphere' : 'Northern Hemisphere';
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

  // ---------- Stars: gentle drift + pushed away by the cursor ----------
  const stars = [...document.querySelectorAll('.star')].map((el, k) => ({
    el,
    cx: el.offsetLeft + el.offsetWidth / 2,   // star centre in design px
    cy: el.offsetTop + el.offsetHeight / 2,
    // drift: each star gets its own slow, slightly different orbit
    ax: 2 + Math.random() * 2.5,
    ay: 2 + Math.random() * 2.5,
    sx: 0.00035 + Math.random() * 0.00035,
    sy: 0.00030 + Math.random() * 0.00035,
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
  const FLOW_SPEED = 8;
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
})();
