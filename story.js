(() => {
  const stage = document.getElementById('stage');
  const $ = sel => stage.querySelector(sel);
  const $$ = sel => [...stage.querySelectorAll(sel)];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Always start the story from the top (don't restore an old scroll position)
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  window.scrollTo(0, 0);

  // ---------- Scale the design to fit the window ----------
  // Desktop frames are 1280×800; tall windows (phones) use the mobile frames, 375×812 (story.css @media)
  const mobileQuery = window.matchMedia('(max-aspect-ratio: 4/5)');
  const MOBILE = mobileQuery.matches;
  mobileQuery.addEventListener('change', () => window.location.reload());   // switch layouts cleanly
  const DESIGN_W = MOBILE ? 375 : 1280, DESIGN_H = MOBILE ? 812 : 800;
  const pick = (desktop, mobile) => (MOBILE ? mobile : desktop);

  // ---------- Mobile: fill the screen width ----------
  // The phone is scaled to its full width. When the screen is shorter than the 812px design, the stage
  // gets shorter and each page closes up the gaps between its blocks (never the text itself):
  //   top   — page indicator + title + body of every page (same on all pages)
  //   dy1…5 — how far each page's graphics move up; page 3 and 4 have two blocks (a: upper, b: lower)
  // Very short screens (under H_MIN) are scaled down a little instead, so nothing ever overlaps.
  const H_MIN = 638;
  const LAY = { s: 1, H: DESIGN_H, top: 0, f3: 1, f4: 1, dy3p: 0, dy1: 0, dy2: 0, dy3a: 0, dy3n: 0, dy3s: 0, dy3b: 0, dy4a: 0, dy4b: 0, dy5: 0 };
  function viewH() {
    // the smallest viewport height (browser bars shown), so the layout doesn't jump when they hide
    const probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;top:0;left:0;width:1px;height:100vh;height:100svh;visibility:hidden;pointer-events:none';
    document.body.appendChild(probe);
    const h = probe.getBoundingClientRect().height || window.innerHeight;
    probe.remove();
    return Math.min(h, window.innerHeight);
  }
  function computeLayout() {
    const vw = window.innerWidth, vh = viewH();
    if (!MOBILE) { LAY.s = Math.min(vw / DESIGN_W, window.innerHeight / DESIGN_H); return; }
    LAY.s = Math.min(vw / DESIGN_W, vh / H_MIN);
    LAY.H = Math.min(DESIGN_H, vh / LAY.s);
    const d = DESIGN_H - LAY.H;
    // pages 3 and 4 also draw their Moon phase, Earth–Moon places and labels a little smaller on short screens (down to 90%)
    const u = 0.1 * Math.min(1, Math.max(0, (d - 60) / (DESIGN_H - H_MIN - 60)));
    LAY.f3 = LAY.f4 = 1 - u;
    LAY.top = -Math.min(30, Math.max(0, d - 60));                // the shared title block lifts first, so page 3's artwork keeps clear of it
    const dd = d + LAY.top;                                      // what the pages close up themselves
    const share = (amount, caps) => {                            // take `amount` from gaps in order: first cap fully, rest proportionally
      const first = Math.min(amount, caps[0]);
      const rest = amount - first, tot = caps.slice(1).reduce((a, b) => a + b, 0);
      return caps.slice(1).map(c => (tot ? rest * c / tot : 0));
    };
    LAY.dy1 = LAY.top - 0.4 * dd;                                // page 1: graphics up a little, the Earth's bottom is cropped
    LAY.dy2 = LAY.top - 0.4 * dd;                                // page 2: same
    {   // p3, top to bottom: title (ends at 206) · gap A · Moon phase 120 · 15 · name 35 · gap B · Earth–Moon places 210.3 ·
        // day 35 · 14 · prompt 39 · gap C (Figma 16:796: A 54, B 52, C 30). Everything but the gaps scales with f3.
        // When even the 90% version can't keep the gaps at 40 / 36 / 28, it shrinks further, down to 81%.
      const T = 206 + LAY.top, ART = 468.3, MINS = 104, DES = [54, 52, 30], MIN = [40, 36, 28];
      let f = Math.min(LAY.f3, (LAY.H - T - 1.7 - MINS) / ART);
      f = Math.max(0.81, Math.min(1, f));
      const free = LAY.H - T - 1.7 - ART * f;
      let gA, gB, gC;
      if (free >= MINS) {                                         // room to spare: open the gaps back towards Figma
        const k = Math.min(1, (free - MINS) / (136 - MINS));
        [gA, gB, gC] = DES.map((v, i) => MIN[i] + (v - MIN[i]) * k);
        const extra = free - gA - gB - gC;                        // anything beyond Figma's gaps goes to the bottom
        gC += Math.max(0, extra);
      } else {                                                    // very short screens: keep ≥ 24px under the prompt
        gC = Math.max(24, 28 * free / MINS);
        gA = (free - gC) * 40 / 76; gB = (free - gC) * 36 / 76;
      }
      LAY.f3 = f;
      const moonTop = T + gA;
      const nameTop = moonTop + 135 * f;
      const centre = nameTop + 35 * f + gB + 100.5 * f;
      const dayTop = centre + 109.8 * f + 1.7;
      LAY.dy3a = moonTop - 260; LAY.dy3n = nameTop - 395; LAY.dy3s = centre - 582.5;
      LAY.dy3b = dayTop - 694; LAY.dy3p = dayTop + 49 * f - 743;
    }
    {   // p4: bottom margin (the captions keep ≥ 24px under them), title→systems, systems→captions;
        // the smaller systems (u) give back 62u at the top and 50u at the bottom; they stay 118px apart
      const [g1, g2] = share(Math.max(0, dd - 112 * u), [60, 37, 37]);
      LAY.dy4a = LAY.top - g1 - 62 * u;
      LAY.dy4b = LAY.dy4a - g2 - 50 * u;
    }
    LAY.dy5 = LAY.top;                                           // page 5 has room below
    stage.style.height = `${LAY.H.toFixed(1)}px`;
    [['--f3', LAY.f3], ['--f4', LAY.f4], ['--dy3p', LAY.dy3p], ['--dy-top', LAY.top], ['--dy1', LAY.dy1], ['--dy2', LAY.dy2], ['--dy3a', LAY.dy3a], ['--dy3n', LAY.dy3n], ['--dy3s', LAY.dy3s], ['--dy3b', LAY.dy3b],
     ['--dy4a', LAY.dy4a], ['--dy4b', LAY.dy4b], ['--dy5', LAY.dy5]].forEach(([k, v]) => stage.style.setProperty(k, k.startsWith('--f') ? v.toFixed(4) : `${v.toFixed(1)}px`));
  }
  computeLayout();

  // ---------- Stars of each page, from the revised Figma layouts: [left, top, size] ----------
  // (desktop 14:240 / 14:420 / 16:652 / 18:4901, mobile 14:299 / 14:496 / 16:796 / 18:4988)
  const STARS = pick({
    1: [[606,288,20],[636.6,428.6,20],[536,189,20],[568,364,10],[688,568,10],[549,617,10],[623,108,10],[684.6,213.6,10],[813,220,10],[611,526,15],[761,106,15],[511.4,425,20]],
    2: [[894,73,15],[746,222,15],[575,130,15],[970,135,20],[815.6,158.6,15],[1183,130,15],[1097,76,10],[492,259,10],[693,314,10],[555,321,20],[646,212,10],[803,38,10],[603,489,10],[713.6,96.6,20]],
    3: [[1199,197,20],[805,202,10],[931,49,10],[630,249,10],[639,79,10],[697,155,15],[1068,197,15],[841,115,10],[1219,290,15],[987,118,15],[1160,342,15],[1144,54,10],[1241,108,10],[1134,160,10],[724,307,20],[762,76,20]],
    5: [[736,247,10],[733,568,10],[549,285,10],[609,501,10],[675,479,15],[1182,566,15],[1240,515,15],[647,320,15],[703,173,15],[1087,597,10],[1194,451,10],[1106,199,10],[1218,280,10],[568,379,15],[1151,328,15],[1113,526,20],[1194,152,20],[614,237,20],[660,613,20]],
  }, {
    1: [[183,429,5],[69,464,10],[121,443,5],[48,392,10],[23,447,5],[172,503,5],[161,381,5],[38,514,5],[129,353,7],[95,402,7],[208,315,7]],
    2: [[250,293,10],[192.8,323.8,7],[136,451,7],[84,407,5],[354,382,5],[333.8,311.8,5],[20,450,5],[119,364,7],[171,380,10],[278,333,5],[39,338,7]],
    3: [[292,522,5],[267,482,13.6],[61,462,10],[333.8,529.8,7],[56,537,5],[88,505,7],[316,452,10],[29,570,10]],
    5: [[110,579,7],[296,670,7],[287.8,566.8,5],[51,574,5],[86,371,10],[310,409,10],[258,635,7],[203,311,7],[35,412,7],[277,361,5],[54,308,5],[122,329,5],[177,670,5],[63,640,10],[338,578,10],[320,329,7]],
  });
  Object.entries(STARS).forEach(([ch, list]) => {
    const box = document.getElementById(ch === '1' ? 'starsFront' : 'starsBack');
    list.forEach(([x, y, size]) => {
      const e = document.createElement('span');
      e.className = 'star';
      e.dataset.ch = ch;
      e.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size}px;--tw:${(2.4 + Math.random() * 2.2).toFixed(2)}s;--td:${(-Math.random() * 4).toFixed(2)}s`;
      box.appendChild(e);
    });
  });
  function fit() {
    stage.style.setProperty('--scale', LAY.s);
    const h = MOBILE ? LAY.H : DESIGN_H;
    stage.style.setProperty('--sx', `${((window.innerWidth - DESIGN_W * LAY.s) / 2).toFixed(2)}px`);
    stage.style.setProperty('--sy', `${Math.max(0, (window.innerHeight - h * LAY.s) / 2).toFixed(2)}px`);
  }
  // phones: re-layout only when the width changes (rotation), not when the browser bars slide in and out
  let lastW = window.innerWidth;
  window.addEventListener('resize', () => {
    if (MOBILE) { if (Math.abs(window.innerWidth - lastW) > 2) window.location.reload(); else fit(); return; }
    computeLayout(); fit();
  });
  fit();

  // ---------- Helpers ----------
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const ease = t => t * t * t * (t * (6 * t - 15) + 10);        // smootherstep: starts and ends softly, so nothing pops in
  const easeInOut = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const seg = (p, a, b) => ease(clamp((p - a) / (b - a)));     // progress of p inside [a, b] → 0…1
  const lerp = (a, b, t) => a + (b - a) * t;
  const angDiff = (from, to) => ((to - from) % 360 + 540) % 360 - 180;   // shortest turn, degrees
  const rad = d => (d * Math.PI) / 180;
  const deg = r => (r * 180) / Math.PI;
  const scrollMax = () => Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

  // ---------- Where each chapter sits on the scroll (0 = top, 1 = bottom) ----------
  // Lengths in "screens" of scrolling (1 = one window height). The track height in story.css
  // must be (sum of these + 1) × 100vh. Pages 2→3 and 3→4 are short: one flick of the wheel
  // starts them and the glide below carries the rest (see "Chapter glide").
  const LEN = { ch1: 4.86, gap: 0.34, ch2: 3.87, hold2: 0.4, ch3: 1.5, hold3: 0.3, ch4: 1.7, hold4: 0.3, ch5: 3.74 };
  const TOTAL = Object.values(LEN).reduce((a, b) => a + b, 0);
  let acc = 0;
  const span = n => { const a = acc / TOTAL; acc += LEN[n]; return [a, acc / TOTAL]; };
  const CH1 = span('ch1');     // chapter 1
  span('gap');
  const CH2 = span('ch2');     // chapter 2: zoom out to the Sun
  const HOLD2 = span('hold2'); // resting on page 2: the Earth/Moon orbit loops here
  const CH3 = span('ch3');     // chapter 3: zoom in on the (moving) Earth
  const HOLD3 = span('hold3'); // resting on page 3
  const CH4 = span('ch4');     // chapter 4: the Earth system moves left; three positions + the face we see
  const HOLD4 = span('hold4'); // resting on page 4
  const CH5 = span('ch5');     // chapter 5: the Earth comes back to the middle; the Moon's orbit seen from the front
  CH5[1] = 1;

  // ---------- Page indicator ----------
  // Pages 1–3 are chapters of this scroll story ({ at: scroll position 0…1 }).
  // Later pages can be other files ('page-4.html'); null = not built yet.
  const PAGES = [{ at: 0 }, { at: MOBILE ? CH2[0] + (CH2[1] - CH2[0]) * 0.92 : (HOLD2[0] + HOLD2[1]) / 2 }, { at: (HOLD3[0] + HOLD3[1]) / 2 }, { at: (HOLD4[0] + HOLD4[1]) / 2 }, { at: 1 }];

  const pager = document.getElementById('pager');
  const dots = PAGES.map((page, i) => {
    const n = i + 1;
    if (i > 0) {
      const line = document.createElement('span');
      line.className = 'pager-line';
      pager.appendChild(line);
    }
    const dot = document.createElement(page ? 'a' : 'span');
    dot.className = 'pager-dot';
    dot.textContent = n;
    if (page) {
      dot.setAttribute('aria-label', `${n}페이지`);
      if (typeof page === 'string') {
        dot.href = page;
        dot.addEventListener('click', e => {
          e.preventDefault();
          document.body.classList.add('is-leaving');
          setTimeout(() => { window.location.href = page; }, 600);
        });
      } else {
        dot.href = `#page-${n}`;
        dot.addEventListener('click', e => {
          e.preventDefault();
          window.scrollTo({ top: page.at * scrollMax(), behavior: reduceMotion ? 'auto' : 'smooth' });
        });
      }
    } else {
      dot.setAttribute('aria-disabled', 'true');
      dot.title = '준비 중인 페이지';
    }
    pager.appendChild(dot);
    return dot;
  });
  let currentPage = 0;
  function setPage(n) {
    if (n === currentPage) return;
    currentPage = n;
    dots.forEach((d, i) => (i + 1 === n ? d.setAttribute('aria-current', 'page') : d.removeAttribute('aria-current')));
  }

  // ---------- Chapter 1 map (p1: 0…1 inside CH1) ----------
  //  0.05–0.38  "달은 스스로 빛나지 않습니다."              → Earth, haze, Moon, stars
  //  0.40–0.72  "태양으로부터 온 빛을 반사시켜 …"            → sunlight + rays, Moon lit, light reflected to Earth
  //  0.74–0.92  "지구에 있는 우리는 … 달의 형태를 파악합니다." → Earth lit by the reflected light
  const S = {
    cue:     [0.00, 0.04],
    line1:   [0.05, 0.13],
    earth:   [0.08, 0.20],
    haze:    [0.16, 0.30],
    moon:    [0.17, 0.29],
    stars:   [0.24, 0.38],
    line2:   [0.40, 0.48],
    sun:     [0.42, 0.56],
    rays:    [0.46, 0.62],
    moonlit: [0.56, 0.65],
    beam:    [0.62, 0.73],
    line3:   [0.74, 0.80],
    line4:   [0.78, 0.84],
    earthlit:[0.80, 0.92],
  };

  // ---------- Chapter 2 map (q: 0…1 inside CH2) ----------
  const S2 = {
    out:     [0.00, 0.22],   // chapter 1 text, Moon, light and stars fade away
    zoom:    [0.08, 0.62],   // Earth zooms out and flies to its spot on the orbit
    swap:    [0.30, 0.55],   // (inside zoom) big Earth cross-fades into the small orbit Earth
    sun:     [0.28, 0.78],   // the Sun appears where the Earth was, settling in from larger
    title:   [0.24, 0.42],
    lines:   [[0.42, 0.52], [0.50, 0.60], [0.58, 0.68], [0.64, 0.74]],
    orbit:   [0.50, 0.80],   // Earth's orbit line
    system:  [0.58, 0.84],   // Moon, Moon orbit, Earth glow
    stars:   [0.55, 0.92],
    release: [0.86, 1.00],   // hand over to the free-running orbit loop
  };

  // ---------- Chapter 3 map (r: 0…1 inside CH3) ----------
  const S3 = {
    out:    [0.00, 0.30],    // page 2 text, Sun, orbit line and stars fall away
    zoom:   [0.00, 0.92],    // camera moves in on the Earth (wherever it is on its orbit)
    // everything on page 3 arrives together in one soft wave (small stagger, long overlap)
    world:  [0.40, 0.90],    // page 3 orbit line + sunlight from below
    phase:  [0.50, 0.94],    // left: Moon phase, its name; right: the day
    title:  [0.52, 0.96],
    slots:  [0.54, 0.98],    // the 8 places the Moon can be
    stars:  [0.45, 1.00],
  };

  // ---------- Chapter 3: the 8 places of the Moon (hover one) ----------
  // angle: screen degrees around the Earth (0 = right, 90 = below/toward the Sun, -90 = top)
  // img:   the phase as seen from the Earth (home-page phase artwork); day: shown above the Earth
  // Names / days from the Figma phase pages (16:652, 16:942, 16:1240, 16:1538, 16:1836, 16:2114, 16:2412, 16:2710)
  const PHASES = [
    { angle:  90,  name: '삭',     day: '29.5일', img: 'assets/v3-moon-new.png' },              // 16:1836
    { angle:  45,  name: '초승달', day: '3일',    img: 'assets/v3-moon-n1.png' },        // 16:2114
    { angle:   0,  name: '상현달', day: '8일',    img: 'assets/v3-moon-n3.png' },        // 16:2412
    { angle: -45,  name: '상현망', day: '12일',   img: 'assets/v3-moon-n4.png' },        // 16:2710
    { angle: -90,  name: '보름달', day: '15일',   img: 'assets/v3-moon-full.png' },     // 16:652
    { angle: -135, name: '하현망', day: '18일',   img: 'assets/v3-moon-n6.png' },        // 16:942
    { angle: 180,  name: '하현달', day: '22일',   img: 'assets/v3-moon-n7.png' },        // 16:1240
    { angle: 135,  name: '그믐달', day: '27일',   img: 'assets/v3-moon-n9.png' },        // 16:1538
  ];
  const START_PHASE = 4;                        // 보름달, as in the design

  // (mobile values from the Figma "Mobile" frames 16:796 etc.)
  const EARTH3 = pick({ x: 942.23, y: 424.53 }, { x: 185.65, y: 582.52 });   // page 3 Earth centre (16:659 / mobile 16:804, raised 30px)
  const K3 = pick(191.886, 98.405) / 125 * LAY.f3;   // page 3 Earth size vs the Earth artwork (125px); f3 < 1 on short phones
  const MOON_R3 = pick(154.7, 85.7) * LAY.f3;   // page 3 Moon distance from the Earth
  const SUN3 = pick({ x: 941, y: 1038 }, { x: 188, y: 957 });   // page 3 orbit centre (16:655) — the Sun, below the screen
  // haze moves (and on mobile shrinks) to its page 3 place (16:653)
  // the warm haze has its own page 2 place on mobile (14:497): it moves from there to page 3's (16:797)
  const HAZE3W = pick({ x: 250 - 492, y: 371 - 220, s: 1 }, { x: -139.5 + 156, y: 596 - 380, s: 655 / 858 });
  const HAZE3 = pick({ x: 250 - 492, y: 371 - 220, s: 1 }, { x: -139.5 + 102, y: 626 - 447, s: 655 / 808 });
  const PIN_R3 = pick(99, 48.5) * LAY.f3;        // observer pin: distance above the Earth centre

  // ---------- Chapter 4 map (r4: 0…1 inside CH4) ----------
  const S4 = {
    out:   [0.00, 0.40],              // page 3's orbit, sunlight, Moon places, pin, phase, text fall away
    move:  [0.00, 1.00],              // the Earth system glides to position 1 (left) and shrinks (follows the scroll)
  };
  // Page 4's own reveal runs on a clock (seconds), not on the scroll: once the Earth system has
  // settled on the left, the rest comes in one after another at its own calm pace.
  const T4 = pick({
    start: 0.92,                      // r4 at which the clock starts (Earth system has moved to the left)
    title: [0.0, 0.9],                // 1. title
    sys:   [[0.7, 1.7], [2.1, 3.1]],  // 2. second Earth–Moon  … 4. third Earth–Moon
    cap1:  [1.4, 2.3],                // 3. "29.5일"
    cap2:  [2.8, 3.7],                // 5. "같은 관측면"
    phase: [3.5, 4.6],                // 6. the face we see (right)
    dim:   [4.6, 5.6],                // inactive positions settle to 30%
    end:   5.6,
  }, {
    // mobile: the Earth–Moon positions first, then "29.5일", the face we see, and "같은 관측면"
    start: 0.92,
    title: [0.0, 0.9],
    sys:   [[0.6, 1.6], [1.2, 2.2]],
    cap1:  [2.0, 2.9],
    phase: [2.7, 3.8],
    cap2:  [3.6, 4.5],
    dim:   [4.5, 5.5],
    end:   5.5,
  });
  let p4Clock = 0;
  // Page 5 likewise: once the Earth is back in the middle, title, text, polar light and the
  // hemisphere pins come in by themselves — no extra scroll needed.
  const T5 = {
    start: 0.6,                       // r5 at which the clock starts
    title: [0.0, 0.9],
    lines: [[0.5, 1.4], [0.8, 1.7], [1.1, 2.0]],
    poles: [1.4, 2.6],                // light at the north / south pole
    pins:  [[1.8, 2.8], [2.2, 3.2]],  // north, south (with their labels)
    end:   3.2,
  };
  let p5Clock = 0;
  // Earth–Moon positions on page 4 (17:4222 / 17:4236 / 17:4250): Earth centre + Moon angle
  const P4 = pick([
    { x: 181.41, y: 330.04, moon: -90 },     // 1: Moon at the top
    { x: 455.41, y: 330.03, moon: 182.0 },   // 2: Moon on the left
    { x: 719.41, y: 330.03, moon: -2.0 },    // 3: Moon on the right
  ], [                                       // mobile (17:4287): stacked top → bottom
    { x: 92.54, y: 268.87, moon: -90 },        // (positions sit 118px apart instead of 125, leaving room above the captions)
    { x: 94.34, y: 386.87, moon: 175 },
    { x: 96.13, y: 504.87, moon: 4.4 },
  ]);
  const K4 = pick(148.024, 60.57) / 125 * LAY.f4;   // page 4 Earth size vs the Earth artwork (f4 < 1 on short phones)
  const MOON_R4 = pick(119.3, 51.2) * LAY.f4;
  // positions 2–3 are built from the desktop-sized pieces; mobile scales each piece down
  const P4S = pick({ orbit: 1, glow: 1, earth: 1, moon: 1, beam: 1, lit: 1 },
                   { orbit: 103.83 / 238.83, glow: 100.37 / 296.85, earth: 62.4 / 154.03, moon: 21.63 / 41.447, beam: 60.57 / 148.024, lit: 60.57 / 148.024 });
  if (MOBILE) Object.keys(P4S).forEach(k => { P4S[k] *= LAY.f4; });
  const P4_HIT = pick(125, 62);      // radius of the hover / tap area around each position
  const P4_AUTO = 2;                 // seconds between positions when nobody is hovering
  // "같은 관측면" body — one text for every position (17:4221)
  const P4_BODY = pick('지구 어디에서 봐도 달의<br />일정한 관측면을 보게 됩니다.<br />따라서, 달의 뒷면을 관측할 수 없습니다',
                       '따라서,<br />지구 어디에서 봐도<br />달의 일정한 관측면을<br />보게 됩니다.');   // mobile 17:4296

  // ---------- Chapter 5 map (r5: 0…1 inside CH5) ----------
  const S5 = {
    out:   [0.00, 0.22],              // page 4's positions 2–3, captions, the face we see, title fall away
    move:  [0.06, 0.62],              // the Earth system glides back to the middle and grows
    tilt:  [0.18, 0.70],              // the Moon's orbit turns from the top view to the front view
    poles: [0.50, 0.80],              // light at the north / south pole
    title: [0.45, 0.70],
    lines: [[0.60, 0.76], [0.65, 0.81], [0.70, 0.86]],
    pins:  [[0.72, 0.90], [0.76, 0.94]],   // north, south (with their labels)
    stars: [0.55, 0.92],
  };
  const EARTH5 = pick({ x: 921.29, y: 401.18 }, { x: 186.9, y: 485.0 });   // page 5 Earth centre (18:4904 / 18:4991)
  const K5 = pick(243.15, 131.83) / 125;     // page 5 Earth size vs the Earth artwork
  const ORBIT5 = pick({ dx: 0.21, dy: 4.62, rx: 194.5, ry: 31 }, { dx: 0.1, dy: 1.67, rx: 113, ry: 17.33 });   // dotted front-view orbit, from the Earth centre
  const MOON5_DY = pick(-6.83, 5.54);        // where the Moon rides relative to the dotted line (18:4908 / 18:4995)
  // light at the poles: offsets from the Earth centre at page 5 size
  const BEAM5 = pick([{ dx: 0.56, dy: -97.39 }, { dx: 0.21, dy: 105.62 }], [{ dx: 0, dy: -53.6 }, { dx: 0, dy: 58.7 }]);
  const ORBIT5_DOTS = pick(64, 40);          // dots on each half of the front-view orbit
  const ORBIT_STROKE = pick([2.36, 2], [1.6, 1.6]);
  const MOON5_LIGHT = -21.95;                // its bright side faces up-right, like the glow 18:4915
  const MOON5_START = -180;                  // rests on the left of the Earth, as in the design
  const MOON5_SPEED = 24;                    // degrees per second, counter-clockwise (seen from the north)

  // Haze sweep (chapter 1): centre = the Earth's centre in the haze layer's own coordinates
  const HAZE_CX = pick(619.5, 403.5), HAZE_CY = pick(505, 327.5);
  const HAZE_START = 135;   // where the sweep begins (0° = top, clockwise)
  const HAZE_FEATHER = 40;  // softness of the moving edge, in degrees

  // ---------- Orbit geometry (from the Figma frame 14:420) ----------
  const SUN = pick({ x: 1111.5, y: 724.5 }, { x: 315, y: 775 });   // centre of the Earth's orbit = centre of the Sun
  const ORBIT_R = pick(443.5, 334);      // Earth's orbit radius
  const EARTH_START = pick(-91, -93.4);  // first Earth position (upper right, 14:443), screen degrees
  const ORBIT_ENTER = pick(-45, -62);    // loop: Earth re-enters from just off the right edge …
  const ORBIT_EXIT = pick(-210, -200);   // … and leaves past the bottom-left edge (counter-clockwise)
  const EARTH_SPEED = 3.12;              // degrees per second around the Sun (slow; 1.2× the first version)
  const MOON_R = pick(98, 62.5);         // Moon's distance from the Earth
  const MOON_START = 90;                 // Moon starts below the Earth (between Earth and Sun, as in 14:443)
  const MOON_SPEED = 28;                 // degrees per second around the Earth (counter-clockwise)
  const MOON_LIGHT_DIR = 50.3;           // direction of the bright spot in the Moon artwork (radial gradient at 23.2, 24.3 of 35px)
  const EARTH1 = pick({ x: 1111.5, y: 725, size: 597 }, { x: 301.5, y: 774.5, size: 389 });   // chapter 1 Earth (centre, diameter)
  const EARTH2_SIZE = pick(125, 70);                  // chapter 2 Earth diameter
  const K2 = EARTH2_SIZE / 125;                       // chapter 2 Earth vs the Earth artwork
  // sizes (px) of the pieces on each page: [page 2, page 3, page 4, page 5]
  const MOON_PX  = pick([35, 53.73, 41.447, 68.08], [25, 29.58, 21.63, 47.08]);    // Moon
  const ORBIT_PX = pick([202, 309, 238.83], [120, 168.69, 103.83]);               // Moon's orbit (top view)
  const GLOW2_PX = pick(260, 144);                                                 // page 2 Earth glow
  const GLOW_PX  = pick([367, 296.85, 389.04], [163.07, 100.37, 218.47]);          // pages 3–5 Earth glow
  const EARTH_PX = pick([197.87, 154.03, 243.15], [101.4, 62.4, 135.8]);           // pages 3–5 Earth artwork box
  MOON_PX[1] *= LAY.f3; ORBIT_PX[1] *= LAY.f3; GLOW_PX[0] *= LAY.f3; EARTH_PX[0] *= LAY.f3;   // page 3, short phones
  MOON_PX[2] *= LAY.f4; ORBIT_PX[2] *= LAY.f4; GLOW_PX[1] *= LAY.f4; EARTH_PX[1] *= LAY.f4;   // page 4, short phones
  const SHIFT = pick(1, 0.45);           // chapter 1 sunlight / rays slide in from this far (× desktop distance)

  const orbitPoint = a => ({ x: SUN.x + ORBIT_R * Math.cos(rad(a)), y: SUN.y + ORBIT_R * Math.sin(rad(a)) });

  // mobile fitted to a shorter screen: each page's graphics sit a little higher (see computeLayout)
  const EARTH1_Y0 = EARTH1.y;                    // the big Earth's own CSS place
  if (MOBILE) {
    EARTH1.y += LAY.dy1;
    SUN.y += LAY.dy2;
    EARTH3.y += LAY.dy3s; SUN3.y += LAY.dy3s;
    P4.forEach(c => { c.y += LAY.dy4a; });
    EARTH5.y += LAY.dy5;
  }
  const E0 = orbitPoint(EARTH_START);

  const el = {
    cue: document.getElementById('scrollCue'),
    text1: $('.text[data-ch="1"]'),
    text2: $('.text[data-ch="2"]'),
    lines1: $$('.text[data-ch="1"] .line'),
    title2: $('.text[data-ch="2"] .headline'),
    lines2: $$('.text[data-ch="2"] .line'),
    haze: $('.earth-haze:not(.haze-warm)'),
    hazeWarm: $('.haze-warm'),
    earth: $('.earth'),
    moon: $('.moon'),
    stars1: $$('.star[data-ch="1"]'),
    stars2: $$('.star[data-ch="2"]'),
    sun: $('.sun'),
    rays: $$('.ray-line'),
    moonlit: $('.moon-lit'),
    beam: $('.beam'),
    beamInner: $('.beam-inner'),
    earthGlow: $('.earth-glow'),
    // chapter 2
    c2orbit: $('.c2-orbit'),
    c2sunParts: [$('.c2-flare'), $('.c2-sun'), $('.c2-sunglow')],
    esGlow: $('.es-glow'),
    esGlow3: $('.es-glow3'),
    esEarth3: $('.es-earth3'),
    esOrbit: $('.es-orbit'),
    esLit: $('.es-lit'),
    esEarth: $('.es-earth'),
    esBeam: $('.es-beam'),
    esMoon: $('.es-moon'),
    esMoonGlow: $('.es-moonglow'),
    // chapter 3
    text3: $('.text[data-ch="3"]'),
    stars3: $$('.star[data-ch="3"]'),
    c3orbit: $('.c3-orbit'),
    c3sunglow: $('.c3-sunglow'),
    c3pin: $('.c3-pin'),
    c3prompt: document.getElementById('c3Prompt'),
    slotsWrap: document.getElementById('slots'),
    phaseView: document.getElementById('phaseView'),
    phaseImgs: $$('.c3-phase-img'),
    phaseGlow: $('.c3-phase-glow'),
    phaseName: document.getElementById('phaseName'),
    phaseDay: document.getElementById('phaseDay'),
    title3: $('.c3-title'),
    // chapter 4
    text4: $('.text[data-ch="4"]'),
    p4Phase: document.getElementById('p4Phase'),
    p4Glow: $('.p4-phase-glow'),
    p4DarkR: $('.p4-dark.right'),
    p4DarkL: $('.p4-dark.left'),
    p4Caps: $$('.p4-cap'),
    p4Body2: document.getElementById('p4Body2'),
    p4Title: $('.p4-title'),
    p4Systems: document.getElementById('p4Systems'),
    p4Hits: document.getElementById('p4Hits'),
    // chapter 5
    text5: $('.text[data-ch="5"]'),
    title5: $('.p5-title'),
    lines5: $$('.text[data-ch="5"] .line'),
    stars5: $$('.star[data-ch="5"]'),
    p5Beams: [$('.p5-beam.top'), $('.p5-beam.bottom')],
    p5Back: document.getElementById('p5OrbitBack'),
    p5Front: document.getElementById('p5OrbitFront'),
    p5Pins: [$('.p5-pin.north'), $('.p5-pin.south')],
    p5Labels: [$('.p5-label.north'), $('.p5-label.south')],
  };
  const p5BackPath = el.p5Back.querySelector('path');
  const [p5FrontPath, p5Hit] = el.p5Front.querySelectorAll('path');
  [p5BackPath, p5FrontPath].forEach(n => n.setAttribute('pathLength', ORBIT5_DOTS));

  // ---------- Mobile: star positions of the mobile frames, and the mobile reflected-light artwork ----------
  if (MOBILE) {
    // page 1 reflected light (14:314) is its own diagonal artwork on mobile
    const beamImg = document.querySelector('#beamInner img');
    beamImg.onerror = () => { beamImg.onerror = null; beamImg.src = 'assets/p2-beam.svg'; };
    beamImg.src = 'assets/m-beam.svg';
    // sun rays (14:315–14:317): each starts at (x, y) and runs up to the right
    [[215, 107], [227, 175], [312, 174]].forEach(([x, y], i) => {
      const r = $$('.ray')[i];
      if (r) { r.style.left = `${x}px`; r.style.top = `${y}px`; }
    });
  }

  // The Sun "zooms out" around its own centre: give each Sun layer that transform origin
  el.c2sunParts.forEach(node => {
    const L = parseFloat(getComputedStyle(node).left), T = parseFloat(getComputedStyle(node).top);
    node.style.transformOrigin = `${SUN.x - L}px ${SUN.y - LAY.dy2 - T}px`;   // (SUN already includes the mobile shift; the layer's own box doesn't)
  });

  // place an element (left/top 0) so its centre is at (x, y), optionally rotated / scaled
  const sizeOf = new Map();
  function place(node, x, y, rot = 0, sc = 1) {
    let s = sizeOf.get(node);
    if (!s) { s = { w: node.offsetWidth, h: node.offsetHeight }; sizeOf.set(node, s); }
    node.style.transform = `translate(${(x - s.w / 2).toFixed(2)}px, ${(y - s.h / 2).toFixed(2)}px) rotate(${rot.toFixed(2)}deg) scale(${sc.toFixed(4)})`;
  }
  const setOp = (node, v) => { node.style.opacity = v.toFixed(3); };

  // ---------- Orbit clock: only runs once the story has fully arrived at chapter 2 ----------
  let orbitTime = 0;          // seconds of free-running orbit
  let orbitRun = 0;           // 0…1: the orbit starts by itself once page 2's graphics are all in
  let lastT = null;

  function earthLoopAngle() {
    const span = ORBIT_ENTER - ORBIT_EXIT;                       // 165°
    const travelled = (ORBIT_ENTER - EARTH_START) + orbitTime * EARTH_SPEED;
    return ORBIT_ENTER - (travelled % span);
  }
  const moonLoopAngle = () => MOON_START - ((orbitTime * MOON_SPEED) % 360);
  let moon5Time = 0;          // seconds of the page 5 front-view orbit
  const moon5Angle = () => MOON5_START - ((moon5Time * MOON5_SPEED) % 360);
  let moonBehind = false;     // is the Moon currently drawn behind the Earth?

  // ---------- Chapter 3: Moon places + phase switching ----------
  const moon3 = { angle: PHASES[START_PHASE].angle, target: PHASES[START_PHASE].angle, index: -1, hovering: false, autoClock: 0 };
  const AUTO_STEP = 2;     // seconds between phases when nobody is hovering (counter-clockwise = next in PHASES)
  const slots = PHASES.map((ph, i) => {
    const node = document.createElement('button');
    node.type = 'button';
    node.className = 'slot';
    node.setAttribute('aria-label', `${ph.name} (${ph.day})`);
    node.innerHTML = '<img src="assets/baked/c2-moon.png" alt="" />';
    const pick = () => { moon3.hovering = true; moon3.autoClock = 0; choosePhase(i); };
    const leave = () => { moon3.hovering = false; moon3.autoClock = 0; };   // resume from here
    node.addEventListener('pointerenter', pick);
    node.addEventListener('pointerleave', leave);
    node.addEventListener('focus', pick);
    node.addEventListener('blur', leave);
    node.addEventListener('click', pick);
    el.slotsWrap.appendChild(node);
    return node;
  });

  let phaseFront = 0;   // which of the two stacked images is showing
  function choosePhase(i, instant = false) {
    if (i === moon3.index) return;
    moon3.index = i;
    moon3.target = PHASES[i].angle;
    if (instant) moon3.angle = moon3.target;
    slots.forEach((n, k) => n.classList.toggle('is-active', k === i));

    // cross-fade the big phase image
    const [a, b] = el.phaseImgs;
    const show = phaseFront === 0 ? b : a, hide = phaseFront === 0 ? a : b;
    show.src = PHASES[i].img;
    show.classList.remove('is-out');
    hide.classList.add('is-out');
    phaseFront = 1 - phaseFront;
    if (instant) { a.style.transition = b.style.transition = 'none'; requestAnimationFrame(() => { a.style.transition = b.style.transition = ''; }); }

    // swap the name and the day with a quick fade
    [[el.phaseName, PHASES[i].name], [el.phaseDay, PHASES[i].day]].forEach(([node, text]) => {
      if (instant) { node.textContent = text; return; }
      node.classList.add('is-changing');
      setTimeout(() => { node.textContent = text; node.classList.remove('is-changing'); }, 180);
    });
  }
  PHASES.forEach(ph => { const im = new Image(); im.src = ph.img; });   // ready before the first change
  el.phaseImgs.forEach(img => img.classList.add('is-out'));
  choosePhase(START_PHASE, true);

  // ---------- Chapter 4: positions 2–3, hover areas, state ----------
  const p4 = { index: 0, act: [1, 0.3, 0.3], hovering: false, clock: 0 };
  function buildSystem(cfg) {
    const mk = (tag, cls, src) => {
      const n = document.createElement(tag);
      n.className = cls;
      if (src) { if (tag === 'img') n.src = src; else n.innerHTML = `<img src="${src}" alt="" style="position:absolute;inset:0;width:100%;height:100%" />`; }
      if (tag === 'img') n.alt = '';
      el.p4Systems.appendChild(n);
      return n;
    };
    // Figma order: Moon orbit, glow, Earth, Moon, Moon glow, reflected light, sunlit side
    const orbit = mk('img', 'p4-orbit', 'assets/c3-orbit-moon.svg');
    const glow = mk('img', 'p4-glow', MOBILE ? 'assets/m-c3-earth-glow.png' : 'assets/v2-c3-earth-glow.png');
    const earth = mk('img', 'p4-earth', MOBILE ? 'assets/m-c3-earth.png' : 'assets/v2-c3-earth.png');
    const mx = cfg.x + MOON_R4 * Math.cos(rad(cfg.moon)), my = cfg.y + MOON_R4 * Math.sin(rad(cfg.moon));
    const moon = mk('div', 'p4-moon', 'assets/baked/c2-moon.png');
    moon.style.overflow = 'hidden';
    const moonglow = mk('img', 'p4-moonglow', 'assets/c2-moon-glow.svg');
    const beam = mk('div', 'p4-beam', 'assets/c2-beam.svg');
    const lit = mk('div', 'p4-lit', 'assets/c2-earth-lit-90.svg');
    // Sun is below (90°): Moon's lit side and the Earth's sunlit side face down, as in Figma
    const f = P4S.earth;
    place(orbit, cfg.x, cfg.y, 0, P4S.orbit);
    place(glow, cfg.x, cfg.y, 0, P4S.glow);
    place(earth, cfg.x, cfg.y, 0, P4S.earth);
    place(moon, mx, my, 90 - MOON_LIGHT_DIR, P4S.moon);
    place(moonglow, mx + 0.6 * P4S.moon, my + 7.7 * P4S.moon, 0, P4S.moon);
    place(beam, cfg.x + 0.35 * f, cfg.y - 59.3 * f, 90, P4S.beam);
    place(lit, cfg.x + 0.6 * f, cfg.y + 25 * f, 90, P4S.lit);
    return [orbit, glow, earth, moon, moonglow, beam, lit];
  }
  const p4Parts = [buildSystem(P4[1]), buildSystem(P4[2])];
  // a stand-in for position 1: when the chosen (bright) Earth–Moon is position 2 or 3, the main system
  // leaves for page 5 from there, and this copy stays behind at position 1 and fades with the rest
  const p4Home = buildSystem(P4[0]);

  function chooseP4(i, instant = false) {
    if (i === p4.index && !instant) return;
    p4.index = i;
    el.p4DarkR.classList.toggle('is-on', i === 1);   // Moon on the left  → right half dark (17:4364)
    el.p4DarkL.classList.toggle('is-on', i === 2);   // Moon on the right → left half dark  (17:4518)
    if (instant) el.p4Body2.innerHTML = P4_BODY;
  }
  const p4Hits = P4.map((cfg, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'p4-hit';
    b.setAttribute('aria-label', ['달이 위에 있을 때', '달이 왼쪽에 있을 때', '달이 오른쪽에 있을 때'][i]);
    b.style.left = `${cfg.x - P4_HIT}px`;
    b.style.top = `${cfg.y - P4_HIT}px`;
    b.style.width = b.style.height = `${P4_HIT * 2}px`;
    const pick = () => { p4.hovering = true; p4.clock = 0; chooseP4(i); };
    const leave = () => { p4.hovering = false; p4.clock = 0; };
    b.addEventListener('pointerenter', pick);
    b.addEventListener('pointerleave', leave);
    b.addEventListener('focus', pick);
    b.addEventListener('blur', leave);
    b.addEventListener('click', pick);
    el.p4Hits.appendChild(b);
    return b;
  });
  chooseP4(0, true);

  // ---------- Render ----------
  function render(p) {
    const p1 = clamp((p - CH1[0]) / (CH1[1] - CH1[0]));
    const q = clamp((p - CH2[0]) / (CH2[1] - CH2[0]));
    const r3 = clamp((p - CH3[0]) / (CH3[1] - CH3[0]));
    const out = 1 - seg(q, ...S2.out);                          // chapter 1 extras fade away
    const out2 = 1 - seg(r3, ...S3.out);                        // chapter 2 extras fade away
    const z3 = clamp((r3 - S3.zoom[0]) / (S3.zoom[1] - S3.zoom[0]));   // linear: the page glide already eases in and out
    const r4 = clamp((p - CH4[0]) / (CH4[1] - CH4[0]));
    const out3 = 1 - seg(r4, ...S4.out);                        // chapter 3 extras fade away
    const z4 = clamp((r4 - S4.move[0]) / (S4.move[1] - S4.move[0]));   // linear: the page glide already eases in and out
    const dimIn = seg(p4Clock, ...T4.dim);
    const r5 = clamp((p - CH5[0]) / (CH5[1] - CH5[0]));
    const out4 = 1 - seg(r5, ...S5.out);                        // chapter 4 extras fade away
    const z5 = easeInOut(clamp((r5 - S5.move[0]) / (S5.move[1] - S5.move[0])));
    const tilt = easeInOut(clamp((r5 - S5.tilt[0]) / (S5.tilt[1] - S5.tilt[0])));   // 0 = top view, 1 = front view
    const live5 = r5 > 0.7;                                     // page 5 has arrived: grab / click
    const a1 = lerp(lerp(1, p4.act[r5 > 0 ? p4.index : 0], dimIn), 1, seg(r5, 0, 0.3));   // position 1 brightness (full again on page 5)

    setPage(p < (CH1[1] + CH2[0]) / 2 ? 1 : r3 < 0.35 ? 2 : r4 < 0.35 ? 3 : r5 < 0.35 ? 4 : 5);

    // ===== Chapter 1 =====
    el.cue.classList.toggle('is-gone', p > 0.004);
    el.text1.style.opacity = out;
    [S.line1, S.line2, S.line3, S.line4].forEach((w, i) => {
      const t = seg(p1, ...w);
      el.lines1[i].style.opacity = t;
      el.lines1[i].style.transform = `translateY(${lerp(14, 0, t)}px)`;
    });

    // Haze: circular sweep around the Earth (stays for chapter 2)
    const th = seg(p1, ...S.haze);
    el.haze.style.opacity = th > 0 ? 1 : 0;
    const sweep = lerp(0, 360 + HAZE_FEATHER, th);
    const from = HAZE_START - sweep;
    const m = th >= 1 ? 'none'
      : `conic-gradient(from ${from - HAZE_FEATHER}deg at ${HAZE_CX}px ${HAZE_CY}px, ` +
        `transparent 0deg, #000 ${HAZE_FEATHER}deg, #000 ${HAZE_FEATHER + sweep}deg, transparent ${HAZE_FEATHER + sweep + 0.5}deg)`;
    el.haze.style.webkitMaskImage = m;
    el.haze.style.maskImage = m;
    el.haze.style.transform = z3 > 0 ? `translate(${(HAZE3.x * z3).toFixed(2)}px, ${(HAZE3.y * z3).toFixed(2)}px) scale(${lerp(1, HAZE3.s, z3).toFixed(4)})` : '';
    // pages 2–3 (14:421 / 16:653): the lavender haze turns into the warm sunlit haze
    // as the camera zooms out to the Sun, and stays warm through page 3
    const warm = Math.max(easeInOut(clamp((q - S2.zoom[0]) / (S2.zoom[1] - S2.zoom[0]))), z3);
    if (th > 0) el.haze.style.opacity = (1 - warm).toFixed(3);
    setOp(el.hazeWarm, warm * out3);
    el.hazeWarm.style.transform = z3 > 0 ? `translate(${(HAZE3W.x * z3).toFixed(2)}px, ${(HAZE3W.y * z3).toFixed(2)}px) scale(${lerp(1, HAZE3W.s, z3).toFixed(4)})` : '';

    // Moon (chapter 1)
    const tm = seg(p1, ...S.moon) * out;
    const lit = seg(p1, ...S.moonlit);
    setOp(el.moon, tm);
    el.moon.style.pointerEvents = tm > 0.6 && q === 0 ? 'auto' : 'none';
    el.moon.style.transform = `translate(${grab.moon.x}px, ${grab.moon.y}px) scale(${lerp(0.82, 1, seg(p1, ...S.moon)) * grab.moon.s})`;
    el.moon.style.filter = `brightness(${lerp(1, 1.1, lit)})`;

    // Stars (chapter 1 out, chapter 2 in) — float + cursor push for both
    const [sa, sb] = S.stars, sStep = (sb - sa) / (el.stars1.length + 2);
    el.stars1.forEach((s, i) => {
      const t = seg(p1, sa + i * sStep, sa + i * sStep + sStep * 3);
      starStyle(s, t * out, t);
    });
    const [ta, tb2] = S2.stars, tStep = (tb2 - ta) / (el.stars2.length + 2);
    el.stars2.forEach((s, i) => {
      const t = seg(q, ta + i * tStep, ta + i * tStep + tStep * 3);
      starStyle(s, t * out2, t);
    });
    const [ua, ub] = S3.stars, uStep = (ub - ua) / (el.stars3.length + 2);
    el.stars3.forEach((s, i) => {
      const t = seg(r3, ua + i * uStep, ua + i * uStep + uStep * 3);
      starStyle(s, t * out3, t);
    });
    const [va, vb] = S5.stars, vStep = (vb - va) / (el.stars5.length + 2);
    el.stars5.forEach((s, i) => {
      const t = seg(r5, va + i * vStep, va + i * vStep + vStep * 3);
      starStyle(s, t, t);
    });

    // Sunlight + rays (chapter 1)
    const ts = seg(p1, ...S.sun);
    setOp(el.sun, ts * out);
    el.sun.style.transform = `translate(${lerp(240 * SHIFT, 0, ts)}px, ${lerp(-160 * SHIFT, 0, ts)}px)`;
    const [ra, rb] = S.rays, rStep = (rb - ra) / 4;
    el.rays.forEach((r, i) => {
      const t = seg(p1, ra + i * rStep, ra + i * rStep + rStep * 2);
      setOp(r, t * out);
      const d = lerp(260 * SHIFT, 0, t);   // slide in along the ray (artwork is already tilted -40.56°)
      r.style.transform = `translate(${(d * 0.7598).toFixed(2)}px, ${(-d * 0.6501).toFixed(2)}px)`;
    });
    setOp(el.moonlit, lit * out);
    el.moonlit.style.transform = `translate(${grab.moon.x}px, ${grab.moon.y}px) scale(${lerp(0.7, 1, lit)})`;
    const tb = seg(p1, ...S.beam);
    setOp(el.beam, (tb > 0 ? 1 : 0) * out);
    const pos = `${lerp(100, 0, tb)}% 0`;
    el.beamInner.style.webkitMaskPosition = pos;
    el.beamInner.style.maskPosition = pos;
    const tl = seg(p1, ...S.earthlit);
    setOp(el.earthGlow, tl * out);

    // ===== Earth: chapter 1 → zoom out → chapter 2 orbit =====
    const te = seg(p1, ...S.earth);
    const z = easeInOut(clamp((q - S2.zoom[0]) / (S2.zoom[1] - S2.zoom[0])));
    const swap = clamp((z - 0.3) / 0.35);                         // 0 = big Earth, 1 = orbit Earth
    const release = Math.max(seg(q, ...S2.release), easeInOut(orbitRun));

    // where the Earth is now: on the way from chapter 1's spot to its orbit spot,
    // then (once released) travelling around the Sun
    const loopA = earthLoopAngle();
    const earthA = lerp(EARTH_START, loopA, release);
    const onOrbit = orbitPoint(earthA);
    let ex = lerp(EARTH1.x, onOrbit.x, z);
    let ey = lerp(EARTH1.y, onOrbit.y, z);
    const earthSize = lerp(EARTH1.size, EARTH2_SIZE, z);

    // big Earth (chapter 1 artwork)
    const k1 = earthSize / EARTH1.size;
    setOp(el.earth, te * (1 - swap));
    el.earth.style.pointerEvents = te > 0.6 && q === 0 ? 'auto' : 'none';
    el.earth.style.transform =
      `translate(${lerp(60, 0, te) + grab.earth.x + (ex - EARTH1.x)}px, ${lerp(90, 0, te) + grab.earth.y + (ey - EARTH1_Y0)}px) ` +
      `scale(${(grab.earth.s * k1).toFixed(4)})`;
    el.earth.style.filter = `brightness(${lerp(1, 1.12, tl)})`;

    // chapter 3: the camera moves in — the Earth system glides to its page 3 place and grows
    ex = lerp(ex, EARTH3.x, z3);
    ey = lerp(ey, EARTH3.y, z3);
    const k3 = lerp(K2, K3, z3);
    // chapter 4: the Earth system glides to position 1 and gets a little smaller;
    // going on to page 5 it sets off from whichever position is chosen (the bright one)
    const P4m = r5 > 0 ? P4[p4.index] : P4[0];
    ex = lerp(ex, P4m.x, z4);
    ey = lerp(ey, P4m.y, z4);
    // chapter 5: back to the middle, bigger
    ex = lerp(ex, EARTH5.x, z5);
    ey = lerp(ey, EARTH5.y, z5);
    const kk = lerp(lerp(k3, K4, z4), K5, z5);
    const sun = { x: lerp(SUN.x, SUN3.x, z3), y: lerp(SUN.y, SUN3.y, z3) };
    if (z4 > 0) { sun.x = lerp(sun.x, ex, z4); sun.y = lerp(sun.y, ey + 600, z4); }   // Sun stays below

    // small orbit Earth (chapter 2 artwork), same centre and size during the swap
    setOp(el.esEarth, swap * (1 - z3));
    place(el.esEarth, ex + grab.earth2.x, ey + grab.earth2.y, 0, (earthSize / EARTH2_SIZE) * kk * grab.earth2.s);

    // ===== Sun appears where the Earth was =====
    const tsun = seg(q, ...S2.sun);
    el.c2sunParts.forEach(node => {
      setOp(node, tsun * out2);
      node.style.transform = `scale(${(lerp(1.6, 1, tsun) * lerp(1, 1.5, z3)).toFixed(4)})`;
    });
    const tor = seg(q, ...S2.orbit);
    setOp(el.c2orbit, tor * out2);
    el.c2orbit.style.transform = z3 > 0 ? `scale(${lerp(1, 1.35, z3).toFixed(4)})` : '';

    // ===== Chapter 3 world: closer orbit line + sunlight from below =====
    const tw = seg(r3, ...S3.world);
    setOp(el.c3orbit, tw * out3);
    el.c3orbit.style.transform = `scale(${lerp(0.8, 1, tw).toFixed(4)})`;
    setOp(el.c3sunglow, tw * out3);
    el.c3sunglow.style.transform = `scale(${lerp(0.85, 1, tw).toFixed(4)})`;

    // ===== Earth system: glow, sunlit side, Moon orbit, Moon, reflected light =====
    const tsys = seg(q, ...S2.system);
    // chapter 2 Earth can be hovered / dragged once it has arrived; the whole system follows the drag
    el.esEarth.style.pointerEvents = tsys > 0.6 && r4 === 0 ? 'auto' : 'none';
    if (tsys <= 0.6 && grab.earth2.drag) { grab.earth2.drag = false; grab.earth2.tx = grab.earth2.ty = 0; }
    ex += grab.earth2.x + grab.earth5.x; ey += grab.earth2.y + grab.earth5.y;
    if (!live5) releaseGrab(grab.earth5, el.esEarth3), releaseGrab(grab.moon5, el.esMoon), releaseGrab(grab.orbit5, p5Hit);
    [el.esEarth3, el.esMoon].forEach(n => { n.style.pointerEvents = live5 ? 'auto' : 'none'; n.classList.toggle('is-grab', live5); });
    p5Hit.style.pointerEvents = live5 ? 'stroke' : 'none';
    const toSun = Math.atan2(sun.y - ey, sun.x - ex);               // radians, Earth → Sun
    place(el.esGlow, ex, ey, 0, lerp(GLOW2_PX, GLOW_PX[0], z3) / 260);
    setOp(el.esGlow, tsys * (1 - z3));
    const sysOp = tsys * a1;
    // page 3 has its own (brighter) Earth + glow artwork: cross-fade to it as the camera moves in
    place(el.esGlow3, ex, ey, 0, lerp(lerp(GLOW_PX[0] * k3 / K3, GLOW_PX[1], z4), GLOW_PX[2], z5) / 367);
    setOp(el.esGlow3, sysOp * z3);
    place(el.esEarth3, ex, ey, 0, lerp(lerp(EARTH_PX[0] * k3 / K3, EARTH_PX[1], z4), EARTH_PX[2], z5) / 197.87 * grab.earth2.s * grab.earth5.s);
    setOp(el.esEarth3, sysOp * z3);
    place(el.esOrbit, ex, ey, 0, lerp(lerp(ORBIT_PX[0], ORBIT_PX[1], z3), ORBIT_PX[2], z4) / 202);
    const orbitIn = seg(r5, 0.02, 0.14);                          // page 5: the drawn orbit takes over from the artwork
    setOp(el.esOrbit, sysOp * (1 - orbitIn));
    const noSun = 1 - seg(r5, 0.05, 0.35);                         // page 5 has no Sun: its light fades away
    place(el.esLit, ex + Math.cos(toSun) * 26 * kk, ey + Math.sin(toSun) * 26 * kk, deg(toSun), kk);
    setOp(el.esLit, sysOp * noSun);
    // page 5: light at both poles
    const tpo = seg(p5Clock, ...T5.poles), kp = kk / K5;
    place(el.p5Beams[0], ex + BEAM5[0].dx * kp, ey + BEAM5[0].dy * kp, 90, kp * grab.earth5.s);
    place(el.p5Beams[1], ex + BEAM5[1].dx * kp, ey + BEAM5[1].dy * kp, 90, kp * grab.earth5.s);
    el.p5Beams.forEach(n => setOp(n, sysOp * tpo));

    // Moon: page 2 loop angle → (chapter 3) the chosen place, by the short way round
    const moonA2 = lerp(MOON_START, moonLoopAngle(), release);
    const moonA3 = moonA2 + angDiff(moonA2, moon3.angle) * z3;
    const moonA4 = moonA3 + angDiff(moonA3, P4m.moon) * z4;       // page 4: Moon goes to the top
    const moonA = moonA4 + angDiff(moonA4, moon5Angle()) * z5;      // page 5: on round to the left, then keeps orbiting
    const moonR = lerp(lerp(MOON_R, MOON_R3, z3), MOON_R4, z4);
    // the orbit: a circle seen from above that tips over into a flat ellipse seen from the front
    const rxBase = lerp(moonR, ORBIT5.rx, z5);
    const rx = rxBase * grab.orbit5.s;
    const ry = lerp(rxBase, ORBIT5.ry, tilt) * grab.orbit5.s;
    const ocx = ex + ORBIT5.dx * tilt + grab.orbit5.x, ocy = ey + ORBIT5.dy * tilt + grab.orbit5.y;
    const sinA = Math.sin(rad(moonA));
    const mx = ocx + rx * Math.cos(rad(moonA)) + grab.moon5.x;
    const my = ocy + (MOON5_DY - ORBIT5.dy) * tilt + ry * sinA + grab.moon5.y;
    const moonToSun0 = deg(Math.atan2(sun.y - my, sun.x - mx));
    const moonToSun = rad(moonToSun0 + angDiff(moonToSun0, MOON5_LIGHT) * z5);
    const near = 1 + 0.07 * sinA * tilt;                            // a touch bigger on the near side
    const km = lerp(lerp(lerp(MOON_PX[0], MOON_PX[1], z3), MOON_PX[2], z4), MOON_PX[3], z5) / 35 * near;   // Moon artwork is 35px
    place(el.esMoon, mx, my, deg(moonToSun) - MOON_LIGHT_DIR, km * grab.moon5.s);   // turn the artwork's bright side toward the light
    setOp(el.esMoon, sysOp);
    place(el.esMoonGlow, mx + Math.cos(moonToSun) * 9 * km, my + Math.sin(moonToSun) * 9 * km, 0, km * grab.moon5.s);
    setOp(el.esMoonGlow, sysOp);
    // far half of the front-view orbit: the Moon slips behind the Earth, and comes out again
    const behind = tilt > 0.3 && sinA < 0;
    if (behind !== moonBehind && !grab.moon5.drag) {          // (never while held: moving it would drop the drag)
      moonBehind = behind;
      const ref = behind ? (el.esEarth.closest('picture') || el.esEarth) : el.p4Systems;   // (the Earth img sits in a <picture>)
      stage.insertBefore(el.esMoon, ref);
      stage.insertBefore(el.esMoonGlow, ref);
    }
    // dotted orbit, drawn as two halves: the far one behind the Earth, the near one in front
    const f = v => v.toFixed(2);
    p5BackPath.setAttribute('d', `M${f(ocx - rx)} ${f(ocy)} A${f(rx)} ${f(ry)} 0 0 1 ${f(ocx + rx)} ${f(ocy)}`);
    p5FrontPath.setAttribute('d', `M${f(ocx + rx)} ${f(ocy)} A${f(rx)} ${f(ry)} 0 0 1 ${f(ocx - rx)} ${f(ocy)}`);
    p5Hit.setAttribute('d', `M${f(ocx - rx)} ${f(ocy)} A${f(rx)} ${f(ry)} 0 1 1 ${f(ocx + rx)} ${f(ocy)} A${f(rx)} ${f(ry)} 0 1 1 ${f(ocx - rx)} ${f(ocy)}`);
    const sw = lerp(ORBIT_STROKE[0], ORBIT_STROKE[1], z5).toFixed(2);
    p5BackPath.style.strokeWidth = p5FrontPath.style.strokeWidth = sw;
    setOp(el.p5Back, sysOp * orbitIn);
    setOp(el.p5Front, sysOp * orbitIn);

    // reflected light Moon → Earth: strongest when the Moon is on the far side from the Sun (full moon)
    const toMoon = rad(moonA);
    const facing = Math.max(0, -Math.cos(toMoon - toSun));
    place(el.esBeam, (mx + ex) / 2, (my + ey) / 2, deg(Math.atan2(ey - my, ex - mx)), kk);
    setOp(el.esBeam, sysOp * Math.pow(facing, 1.5) * noSun);

    // ===== Chapter 3: Moon places, observer pin, phase view, text =====
    const tsl = seg(r3, ...S3.slots);
    el.slotsWrap.style.pointerEvents = 'none';
    slots.forEach((node, i) => {
      const a = rad(PHASES[i].angle);
      const sx = ex + MOON_R3 * Math.cos(a), sy = ey + MOON_R3 * Math.sin(a);   // follow the Earth (and its drag)
      const toS = deg(Math.atan2(SUN3.y - sy, SUN3.x - sx));
      place(node, sx, sy, toS - MOON_LIGHT_DIR, LAY.f3);
      node.style.opacity = (tsl * out3).toFixed(3);
      node.style.pointerEvents = tsl * out3 > 0.6 ? 'auto' : 'none';
    });
    // observer pin: fixed on top of the Earth (same viewing spot) — only the Moon moves (16:744)
    const pinR = PIN_R3 * k3 / K3;
    place(el.c3pin, ex, ey - pinR);
    setOp(el.c3pin, tsl * out3);
    setOp(el.c3prompt, tsl * out3);        // "달의 위치를 클릭해보세요!" comes in with the Moon places

    el.text3.style.opacity = r3 > 0 ? 1 : 0;
    const tph = seg(r3, ...S3.phase);
    el.phaseView.style.opacity = (tph * out3).toFixed(3);
    el.phaseView.style.transform = `scale(${lerp(0.9, 1, tph).toFixed(4)})`;
    el.phaseGlow.style.opacity = (tph * out3).toFixed(3);
    el.phaseName.style.opacity = el.phaseDay.style.opacity = (tph * out3).toFixed(3);
    const tt3 = seg(r3, ...S3.title);
    el.title3.style.opacity = tt3 * out3;
    el.title3.style.transform = `translateY(${lerp(14, 0, tt3)}px)`;

    // ===== Chapter 4: positions 2–3, captions, the face we see =====
    p4Parts.forEach((parts, i) => {
      const t = seg(p4Clock, ...T4.sys[i]);
      const gone = r5 > 0 && p4.index === i + 1;                   // the main system has taken its place: hand over softly
      const op = t * lerp(1, p4.act[i + 1], dimIn) * (gone ? 1 - seg(r5, 0, 0.12) : out4);
      parts.forEach(n => { n.style.opacity = (op * (n.dataset.base ? +n.dataset.base : 1)).toFixed(3); });
    });
    {
      const op = r5 > 0 && p4.index !== 0 ? lerp(1, p4.act[0], dimIn) * out4 : 0;
      p4Home.forEach(n => { n.style.opacity = (op * (n.dataset.base ? +n.dataset.base : 1)).toFixed(3); });
    }
    el.text4.style.opacity = r4 > 0 ? 1 : 0;
    const tc1 = seg(p4Clock, ...T4.cap1), tc2 = seg(p4Clock, ...T4.cap2), tp4 = seg(p4Clock, ...T4.phase), tt4 = seg(p4Clock, ...T4.title);
    [[el.p4Caps[0], tc1], [el.p4Caps[1], tc2], [el.p4Title, tt4]].forEach(([n, t]) => {
      n.style.opacity = (t * out4).toFixed(3);
      n.style.transform = `translateY(${lerp(14, 0, t).toFixed(2)}px)`;
    });
    el.p4Phase.style.opacity = (tp4 * out4).toFixed(3);
    el.p4Phase.style.transform = `scale(${lerp(0.9, 1, tp4).toFixed(4)})`;
    el.p4Glow.style.opacity = (tp4 * out4).toFixed(3);
    p4Hits.forEach(h => { h.style.pointerEvents = r4 > 0.9 && r5 === 0 ? 'auto' : 'none'; });

    // ===== Chapter 5: title, body, hemisphere pins =====
    el.text5.style.opacity = r5 > 0 ? 1 : 0;
    const tt5 = seg(p5Clock, ...T5.title);
    el.title5.style.opacity = tt5.toFixed(3);
    el.title5.style.transform = `translateY(${lerp(14, 0, tt5).toFixed(2)}px)`;
    T5.lines.forEach((w, i) => {
      const t = seg(p5Clock, ...w);
      el.lines5[i].style.opacity = t.toFixed(3);
      el.lines5[i].style.transform = `translateY(${lerp(14, 0, t).toFixed(2)}px)`;
    });
    T5.pins.forEach((w, i) => {
      const t = seg(p5Clock, ...w);
      const pin = el.p5Pins[i], label = el.p5Labels[i];
      const dir = i === 0 ? -1 : 1;                                 // pins drop in toward the Earth
      pin.style.opacity = label.style.opacity = t.toFixed(3);
      pin.style.transform = `translate(${(ex - EARTH5.x).toFixed(2)}px, ${(ey - EARTH5.y + dir * lerp(18, 0, t)).toFixed(2)}px)`;
      label.style.transform = `translate(-50%, ${(dir * lerp(10, 0, t)).toFixed(2)}px)`;
      pin.style.pointerEvents = label.style.pointerEvents = t > 0.6 ? 'auto' : 'none';
    });

    // ===== Chapter 2 text =====
    el.text2.style.opacity = out2;
    const tt = seg(q, ...S2.title);
    el.title2.style.opacity = tt;
    el.title2.style.transform = `translateY(${lerp(14, 0, tt)}px)`;
    S2.lines.forEach((w, i) => {
      const t = seg(q, ...w);
      el.lines2[i].style.opacity = t;
      el.lines2[i].style.transform = `translateY(${lerp(14, 0, t)}px)`;
    });
  }

  function starStyle(s, opacity, revealT) {
    const f = starFx.get(s);
    s.style.opacity = opacity.toFixed(3);
    s.style.transform = `translate(${(f.x + f.fx).toFixed(2)}px, ${(f.y + f.fy).toFixed(2)}px) scale(${lerp(0.3, 1, revealT).toFixed(3)})`;
  }

  // ---------- Pointer position in design px ----------
  let scale = 1;
  const pointer = { x: -9999, y: -9999 };
  const toDesign = e => {
    const r = stage.getBoundingClientRect();
    scale = r.width / DESIGN_W;
    return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale };
  };
  window.addEventListener('pointermove', e => Object.assign(pointer, toDesign(e)));
  document.addEventListener('mouseleave', () => { pointer.x = pointer.y = -9999; });
  // touch: a finger on the screen pushes the stars too (also while the page scrolls)
  const fromTouch = e => { const p = e.touches[0]; if (p) Object.assign(pointer, toDesign(p)); };
  window.addEventListener('touchstart', fromTouch, { passive: true });
  window.addEventListener('touchmove', fromTouch, { passive: true });
  window.addEventListener('touchend', e => { if (!e.touches.length) pointer.x = pointer.y = -9999; }, { passive: true });

  // ---------- Stars: same floating + cursor push as the home page ----------
  const PUSH_RADIUS = 150, PUSH_MAX = 15, STIFFNESS = 0.045, DAMPING = 0.84;
  const starFx = new Map($$('.star').map((s, k) => [s, {
    cx: parseFloat(s.style.left) + s.offsetWidth / 2, cy: parseFloat(s.style.top) + s.offsetHeight / 2,
    ax: (MOBILE ? 5 : 8) + Math.random() * (MOBILE ? 5 : 8), ay: (MOBILE ? 5 : 8) + Math.random() * (MOBILE ? 5 : 8),   // a lively wander (twice the old range)
    sx: 0.0006 + Math.random() * 0.0006, sy: 0.0005 + Math.random() * 0.0006,
    ph: Math.random() * Math.PI * 2 + k,
    x: 0, y: 0, vx: 0, vy: 0, fx: 0, fy: 0,
  }]));
  function stepStars(t) {
    for (const f of starFx.values()) {
      let tx = 0, ty = 0;
      const dx = f.cx + f.x - pointer.x, dy = f.cy + f.y - pointer.y;
      const dist = Math.hypot(dx, dy);
      if (dist < PUSH_RADIUS && dist > 0.001) {
        const k = Math.pow(1 - dist / PUSH_RADIUS, 2) * PUSH_MAX;
        tx = (dx / dist) * k; ty = (dy / dist) * k;
      }
      f.vx = (f.vx + (tx - f.x) * STIFFNESS) * DAMPING;
      f.vy = (f.vy + (ty - f.y) * STIFFNESS) * DAMPING;
      f.x += f.vx; f.y += f.vy;
      f.fx = Math.sin(t * f.sx + f.ph) * f.ax;
      f.fy = Math.cos(t * f.sy + f.ph * 1.3) * f.ay;
    }
  }

  // ---------- Moon & Earth (chapter 1) and Earth (chapter 2): grow 5% on hover; heavy drag that springs back ----------
  const HOVER_SCALE = 1.05;
  const DRAG_LIMIT = 70;      // px — the most an object can be pulled away (soft limit)
  const DRAG_GIVE = 0.45;     // how much of the pointer movement gets through (lower = heavier)
  const DRAG_FOLLOW = 0.06;   // how quickly the object catches up while held (lower = heavier)
  const RETURN_K = 0.05, RETURN_DAMP = 0.86;   // spring back after release (slight overshoot)

  const rubber = d => Math.sign(d) * DRAG_LIMIT * (1 - 1 / (Math.abs(d) * DRAG_GIVE / DRAG_LIMIT + 1));

  // Touch: a quick up/down swipe that starts on an object still scrolls the story;
  // holding it (or moving sideways) grabs it.
  const HOLD_MS = 180, SLOP = 6;
  function makeGrabbable(node, state) {
    let touch = null;   // { x, y, t, scrollY, mode: 'wait' | 'scroll' | 'drag', timer }
    const beginDrag = (e, from) => {
      state.drag = true;
      state.hover = true;
      state.start = from;
      state.tx = state.ty = 0;
      node.classList.add('is-grabbed');
    };
    node.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') state.hover = true; });
    node.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') state.hover = false; });
    node.addEventListener('pointerdown', e => {
      e.preventDefault();
      node.setPointerCapture(e.pointerId);
      if (e.pointerType === 'mouse') { beginDrag(e, toDesign(e)); return; }
      const from = toDesign(e);
      touch = { x: e.clientX, y: e.clientY, t: performance.now(), scrollY: window.scrollY, mode: 'wait', from };
      state.hover = true;   // grows a little under the finger
      touch.timer = setTimeout(() => { if (touch && touch.mode === 'wait') { touch.mode = 'drag'; beginDrag(e, touch.from); } }, HOLD_MS);
    });
    node.addEventListener('pointermove', e => {
      if (touch && touch.mode !== 'drag') {
        const dx = e.clientX - touch.x, dy = e.clientY - touch.y;
        if (touch.mode === 'wait' && (Math.abs(dx) > SLOP || Math.abs(dy) > SLOP)) {
          clearTimeout(touch.timer);
          if (Math.abs(dy) > Math.abs(dx)) { touch.mode = 'scroll'; state.hover = false; }
          else { touch.mode = 'drag'; beginDrag(e, touch.from); }
        }
        if (touch.mode === 'scroll' && !glide) window.scrollTo(0, touch.scrollY - dy);
        if (touch.mode !== 'drag') return;
      }
      if (!state.drag) return;
      const p = toDesign(e);
      state.tx = rubber(p.x - state.start.x);
      state.ty = rubber(p.y - state.start.y);
    });
    const release = e => {
      if (touch) { clearTimeout(touch.timer); touch = null; state.hover = false; }
      if (!state.drag) return;
      state.drag = false;
      state.tx = state.ty = 0;
      if (e && e.pointerType !== 'mouse') state.hover = false;
      node.classList.remove('is-grabbed');
    };
    node.addEventListener('pointerup', release);
    node.addEventListener('pointercancel', release);
  }
  const grab = {
    moon:  { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, s: 1, hover: false, drag: false },
    earth: { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, s: 1, hover: false, drag: false },
    earth2:{ x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, s: 1, hover: false, drag: false },   // chapter 2 Earth
    earth5:{ x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, s: 1, hover: false, drag: false },   // page 5 Earth (moves the whole system)
    orbit5:{ x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, s: 1, hover: false, drag: false },   // page 5 Moon orbit (+ the Moon on it)
    moon5: { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, s: 1, hover: false, drag: false },   // page 5 Moon
  };
  makeGrabbable(el.moon, grab.moon);
  makeGrabbable(el.earth, grab.earth);
  makeGrabbable(el.esEarth, grab.earth2);
  makeGrabbable(el.esEarth3, grab.earth5);
  makeGrabbable(el.esMoon, grab.moon5);
  makeGrabbable(p5Hit, grab.orbit5);
  function releaseGrab(state, node) {
    if (!state.drag && !state.hover) return;
    state.drag = state.hover = false;
    state.tx = state.ty = 0;
    node.classList.remove('is-grabbed');
  }

  // ---------- Page 5: the hemisphere pins lead back to the home page (북반구 / 남반구) ----------
  [...el.p5Pins, ...el.p5Labels].forEach(a => {
    const twin = $$(`[data-hemi="${a.dataset.hemi}"]`);
    a.addEventListener('pointerenter', () => twin.forEach(n => n.classList.add('is-hot')));
    a.addEventListener('pointerleave', () => twin.forEach(n => n.classList.remove('is-hot')));
    a.addEventListener('click', e => {
      e.preventDefault();
      document.body.classList.add('is-leaving');
      setTimeout(() => { window.location.href = a.getAttribute('href'); }, 600);
    });
  });

  function stepGrab() {
    for (const g of Object.values(grab)) {
      if (g.drag) {
        g.x += (g.tx - g.x) * DRAG_FOLLOW;
        g.y += (g.ty - g.y) * DRAG_FOLLOW;
        g.vx = g.vy = 0;
      } else {
        g.vx = (g.vx + (0 - g.x) * RETURN_K) * RETURN_DAMP;
        g.vy = (g.vy + (0 - g.y) * RETURN_K) * RETURN_DAMP;
        g.x += g.vx; g.y += g.vy;
      }
      const goal = g.hover || g.drag ? HOVER_SCALE : 1;
      g.s += (goal - g.s) * 0.15;
    }
  }

  // ---------- Follow the scroll with a little smoothing; run the orbit clock ----------
  const target = () => {
    const max = scrollMax();
    return max > 0 ? clamp(window.scrollY / max) : 0;
  };
  let shown = target();
  let shownVel = 0;
  // Scroll inertia: the story follows the scroll bar like a weighted object (critically damped spring),
  // so it keeps gliding a little after the wheel stops instead of moving in steps.
  const SMOOTH_TIME = 0.42;   // seconds to (almost) catch up
  function smoothDamp(cur, goal, dt) {
    const omega = 2 / SMOOTH_TIME, x = omega * dt;
    const k = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
    const change = cur - goal, temp = (shownVel + omega * change) * dt;
    shownVel = (shownVel - omega * temp) * k;
    return goal + (change + temp) * k;
  }
  render(shown);

  // ---------- Chapter glide (pages 2→3 and 3→4) ----------
  // One flick of the wheel / one swipe into a transition is enough: the page then glides
  // smoothly to the next (or previous) page by itself, and extra wheel input is held back
  // until it has arrived, so a hard flick can't overshoot page 3 or 4.
  const mid = h => (h[0] + h[1]) / 2;
  // zones between two resting points (page 2 ↔ 3, page 3 ↔ 4)
  // on mobile page 2 counts as "arrived" as soon as all its graphics are in (the orbit then runs by
  // itself), so one swipe from there goes on to page 3 instead of first scrolling through the rest of it
  const PAGE2_REST = MOBILE ? CH2[0] + (CH2[1] - CH2[0]) * 0.92 : mid(HOLD2);
  const ZONES = [[PAGE2_REST, mid(HOLD3)], [mid(HOLD3), mid(HOLD4)]];
  let glide = null;            // { from, to, t0, ms }
  let lockUntil = 0;           // after a glide: swallow the trackpad's leftover momentum
  let lockLong = false;
  let lastTouch = false;       // was the last input a finger (phone / tablet)?
  window.addEventListener('touchstart', () => { lastTouch = true; }, { passive: true });
  window.addEventListener('wheel', () => { lastTouch = false; }, { passive: true });
  let navigating = false;      // a page-dot click is scrolling the page; don't interfere
  let navTimer = 0, idleTimer = 0;
  let lastP = target(), lastDir = 0;
  const px = n => n / Math.max(1, scrollMax());        // pixels → 0…1
  const easeGlide = t => 0.5 - 0.5 * Math.cos(Math.PI * t);   // gentle ease-in-out (no rush in the middle)
  function startGlide(to, arrive = false) {
    const from = target();
    const dist = Math.abs(to - from) * scrollMax();
    if (dist < 1) return;
    if (reduceMotion) { window.scrollTo(0, to * scrollMax()); lastP = to; return; }
    // a full page change takes 2.4 s; a short settle back onto a page is quicker
    glide = { from, to, arrive, t0: performance.now(), ms: Math.max(500, Math.min(2400, dist * 1.5)) };
    // phones: stop the finger's leftover fling so it can't fight the glide (the glide itself still scrolls)
    if (lastTouch) document.documentElement.style.overflowY = 'hidden';
  }
  function stepGlide(now) {
    if (!glide) return;
    const k = Math.min(1, (now - glide.t0) / glide.ms);
    window.scrollTo(0, lerp(glide.from, glide.to, easeGlide(k)) * scrollMax());
    if (k >= 1) {
      // arriving on a page while still scrolling: hold there a little longer, so the page can be seen
      lockLong = glide.arrive;
      lockUntil = now + (lockLong ? 1200 : 700);
      glide = null; lastP = target(); document.documentElement.style.overflowY = '';
    }
  }
  function checkGlide() {
    if (glide || navigating) return;
    const p = target();
    const dir = p > lastP ? 1 : p < lastP ? -1 : 0;
    if (!dir) return;
    lastDir = dir;
    // a deliberate scroll is needed to leave a page (about a tenth of the screen), so a light touch on the trackpad doesn't flip it
    const rest = px(3), nudge = px(Math.max(80, window.innerHeight * (MOBILE ? 0.12 : 0.1)));
    for (const [a, b] of ZONES) {
      if (dir > 0) {
        if (lastP < a - rest && p >= a) { startGlide(a, true); break; }            // arriving at page 2 / 3 from above: stop on it
        if (lastP >= a - rest && lastP < b - rest && p > a + nudge) { startGlide(b); break; }   // leaving it: glide to the next page
      } else {
        if (lastP > b + rest && p <= b) { startGlide(b, true); break; }            // arriving at page 4 / 3 from below: stop on it
        if (lastP <= b + rest && lastP > a + rest && p < b - nudge) { startGlide(a); break; }   // glide back to the previous page
      }
    }
    if (!glide) lastP = p;
    // fallback (scroll bar drag, keyboard): if the scrolling stops half-way, finish the move
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => {
      if (glide || navigating) return;
      const q = target();
      const nd = px(Math.max(80, window.innerHeight * (MOBILE ? 0.12 : 0.1)));
      for (const [a, b] of ZONES) {
        if (!(q > a + rest && q < b - rest)) continue;
        // only a little way off a page: settle back onto it; otherwise carry on in the direction of travel
        if (lastDir > 0) startGlide(q - a < nd ? a : b);
        else startGlide(b - q < nd ? b : a);
        break;
      }
    }, 200);
  }
  window.addEventListener('scroll', () => {
    if (navigating) { clearTimeout(navTimer); navTimer = setTimeout(() => { navigating = false; lastP = target(); }, 200); return; }
    checkGlide();
  }, { passive: true });
  // hold back extra wheel / swipe input while a glide is running
  const holdInput = e => {
    const now = performance.now();
    if (glide) { e.preventDefault(); return; }
    if (now < lockUntil) {
      e.preventDefault();
      // momentum keeps sending wheel events: keep the lock while they keep coming (max 1.6 s)
      if (e.type === 'wheel') lockUntil = Math.max(lockUntil, Math.min(now + (lockLong ? 420 : 220), now + 2500));
    }
  };
  window.addEventListener('wheel', holdInput, { passive: false });
  window.addEventListener('touchmove', holdInput, { passive: false });
  window.addEventListener('keydown', e => {
    if (glide && ['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', ' ', 'Home', 'End'].includes(e.key)) e.preventDefault();
  });
  // page dots: scroll straight there, without gliding in between
  pager.addEventListener('click', () => {
    glide = null; navigating = true; document.documentElement.style.overflowY = '';
    clearTimeout(navTimer); navTimer = setTimeout(() => { navigating = false; lastP = target(); }, 1200);
  }, true);

  function tick(t) {
    stepGlide(performance.now());
    const dt = lastT == null ? 0 : Math.min(0.1, (t - lastT) / 1000);
    lastT = t;
    if (!reduceMotion) stepStars(t || 0);
    stepGrab();
    const goal = target();
    shown = reduceMotion ? goal : smoothDamp(shown, goal, Math.max(dt, 1 / 120));
    if (Math.abs(goal - shown) < 0.00015 && Math.abs(shownVel) < 0.0005) { shown = goal; shownVel = 0; }
    // the orbit runs only while resting on page 2 (after its last scroll step, before page 3 starts)
    // page 2: as soon as all its graphics are in (no more scrolling needed), the Earth and Moon
    // start going round by themselves, easing into their speed
    {
      const qs = (shown - CH2[0]) / (CH2[1] - CH2[0]);
      if (qs >= 0.84 && shown <= CH3[0] + 0.001) orbitRun = Math.min(1, orbitRun + dt / 1.2);
      else if (qs < 0.84) orbitRun = Math.max(0, orbitRun - dt / 0.8);
      if (!reduceMotion && orbitRun > 0 && shown <= CH3[0] + 0.001) orbitTime += dt * orbitRun;
    }
    // chapter 3: every 2.5 s the Moon moves on counter-clockwise to the next phase (paused while hovering)
    const onPage3 = shown >= CH3[0] + (CH3[1] - CH3[0]) * 0.9 && shown < CH4[0] + 0.005;
    if (!reduceMotion && onPage3 && !moon3.hovering) {
      moon3.autoClock += dt;
      if (moon3.autoClock >= AUTO_STEP) {
        moon3.autoClock = 0;
        choosePhase((moon3.index + 1) % PHASES.length);
      }
    } else if (!onPage3) {
      moon3.autoClock = 0;
    }
    // the Moon glides to its new place
    moon3.angle += angDiff(moon3.angle, moon3.target) * (reduceMotion ? 1 : 0.07);

    // chapter 4: its reveal clock runs forward while on page 4, and rewinds (twice as fast) when leaving
    {
      const r4s = clamp((shown - CH4[0]) / (CH4[1] - CH4[0]));
      const r5s = clamp((shown - CH5[0]) / (CH5[1] - CH5[0]));
      if (reduceMotion) p4Clock = r4s >= T4.start ? T4.end : 0;
      else if (r4s >= T4.start && r5s < 0.3) p4Clock = Math.min(T4.end, p4Clock + dt);
      else if (r5s < 0.3) p4Clock = Math.max(0, p4Clock - dt * 5);   // leaving: page 4's parts clear away quickly
      if (reduceMotion) p5Clock = r5s >= T5.start ? T5.end : 0;
      else if (r5s >= T5.start) p5Clock = Math.min(T5.end, p5Clock + dt);
      else p5Clock = Math.max(0, p5Clock - dt * 4);
    }
    // chapter 4: every 2 s the next Earth–Moon position lights up (paused while hovering)
    const onPage4 = shown >= CH4[0] + (CH4[1] - CH4[0]) * 0.95 && shown < CH5[0] + 0.005;
    // chapter 5: the Moon keeps going round the Earth (front view) once page 5 has arrived
    if (!reduceMotion && shown >= CH5[0] + (CH5[1] - CH5[0]) * 0.72) moon5Time += dt;
    if (!reduceMotion && onPage4 && p4Clock >= T4.end && !p4.hovering) {
      p4.clock += dt;
      if (p4.clock >= P4_AUTO) { p4.clock = 0; chooseP4((p4.index + 1) % P4.length); }
    } else if (!onPage4 && !p4.hovering && shown < CH4[0] + (CH4[1] - CH4[0]) * 0.5 && p4.index !== 0) {
      p4.clock = 0; chooseP4(0);     // start again from position 1 next time
    }
    p4.act = p4.act.map((a, i) => a + ((i === p4.index ? 1 : 0.3) - a) * (reduceMotion ? 1 : 0.12));
    render(shown);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
})();
