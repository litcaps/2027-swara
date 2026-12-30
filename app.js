(() => {
  'use strict';

  // Swara Fest 2027: 31 January 2027, 00:00:00 WITA (UTC+8) = 30 January 2027, 16:00:00 UTC.
  // WITA has no daylight saving, so a fixed UTC instant is exact in every time zone.
  const TARGET = Date.UTC(2027, 0, 30, 16, 0, 0);
  const BASE_VOLUME = 0.72;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const $ = (sel, root = document) => root.querySelector(sel);
  const body = document.body;
  const stage = $('#stage');
  const main = $('#main');
  const intro = $('#intro');
  const introKicker = $('#introKicker');
  const startBtn = $('#startBtn');
  const countdown = $('#countdown');
  const summary = $('#countdownSummary');
  const zeroEl = $('#zero');
  const zeroTitle = $('#zero-title');
  const audio = $('#music');
  const dock = $('#audioDock');
  const playBtn = $('#playToggle');
  const muteBtn = $('#muteToggle');

  let entered = false;
  let isZero = false;
  let zeroIn = false;

  /* ---------------- Countdown ---------------- */
  const units = {};
  for (const name of ['days', 'hours', 'minutes', 'seconds']) {
    const el = $(`[data-unit="${name}"]`, countdown);
    units[name] = { valueEl: $('[data-value]', el), columns: [] };
  }

  // Reels are three descending cycles (0, 9, 8 … 1) so a countdown step, including 0 → 9,
  // always rolls exactly one place; the middle cycle is home base.
  const baseIndex = d => 10 + ((10 - d) % 10);

  function makeColumn(d) {
    const digit = document.createElement('span');
    digit.className = 'digit';
    const reel = document.createElement('span');
    reel.className = 'reel';
    for (let i = 0; i < 30; i++) {
      const glyph = document.createElement('i');
      glyph.textContent = String((10 - (i % 10)) % 10);
      reel.append(glyph);
    }
    const idx = baseIndex(d);
    reel.style.setProperty('--d', idx);
    digit.append(reel);
    return { el: reel, wrap: digit, digit: d, idx, timer: 0 };
  }

  function jump(col, idx) {
    col.el.classList.add('is-reset');
    col.idx = idx;
    col.el.style.setProperty('--d', idx);
    void col.el.offsetWidth;
    col.el.classList.remove('is-reset');
  }

  function setDigit(col, d) {
    const steps = (col.digit - d + 10) % 10;
    if (!steps) return;
    clearTimeout(col.timer);
    col.timer = 0;
    if (steps > 4) {
      col.digit = d;
      jump(col, baseIndex(d));
      return;
    }
    col.idx += steps;
    col.digit = d;
    col.el.style.setProperty('--d', col.idx);
    if (col.idx >= 20) {
      col.timer = setTimeout(() => {
        col.timer = 0;
        if (col.idx >= 20) jump(col, col.idx - 10);
      }, 700);
    }
  }

  function buildUnit(unit, str) {
    unit.valueEl.textContent = '';
    unit.columns = [];
    for (const ch of str) {
      const col = makeColumn(+ch);
      unit.valueEl.append(col.wrap);
      unit.columns.push(col);
    }
  }

  function setUnit(unit, value) {
    const str = String(value).padStart(2, '0');
    if (unit.columns.length !== str.length) {
      buildUnit(unit, str);
      return;
    }
    for (let i = 0; i < str.length; i++) setDigit(unit.columns[i], +str[i]);
  }

  function renderCountdown(diffMs) {
    const total = Math.max(0, Math.ceil(diffMs / 1000));
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;
    setUnit(units.days, days);
    setUnit(units.hours, hours);
    setUnit(units.minutes, minutes);
    setUnit(units.seconds, seconds);
    summary.textContent = `${days} days, ${hours} hours, ${minutes} minutes, ${seconds} seconds until 31 January 2027, 00:00 WITA.`;
  }

  let tickTimer = 0;
  function scheduleTick() {
    clearTimeout(tickTimer);
    tickTimer = setTimeout(tick, 1000 - (Date.now() % 1000) + 15);
  }

  function tick() {
    const diff = TARGET - Date.now();
    if (diff <= 0) {
      renderCountdown(0);
      setZeroState();
      return;
    }
    renderCountdown(diff);
    scheduleTick();
  }

  /* ---------------- Zero state ---------------- */
  function setZeroState() {
    if (isZero) return;
    isZero = true;
    clearTimeout(tickTimer);
    body.classList.add('is-zero');
    zeroEl.hidden = false;
    if (!entered) introKicker.textContent = '31 January 2027 · Samarinda, WITA';
    document.title = 'Swara Fest 2027! · Countdown';
    $('#announcer').textContent = 'Swara Fest 2027! May this night bring new memories, new music, and endless happiness.';
    requestAnimationFrame(() => {
      zeroIn = true;
      body.classList.add('zero-in');
    });
    if (entered) onZeroRevealed();
  }

  function focusZero() {
    setTimeout(() => {
      const active = document.activeElement;
      if (isZero && entered && (!active || active === body || active === main)) {
        zeroTitle.focus({ preventScroll: true });
      }
    }, 450);
  }

  function onZeroRevealed() {
    // The music continues (or resumes) so the new year arrives with its backsound.
    if (!audioError) {
      wantPlay = true;
      applyAudio(1000);
    }
    focusZero();
    if (!document.hidden) startCelebration();
    else celebratePending = true;
  }

  /* ---------------- Entering the scene ---------------- */
  function enter() {
    if (entered) return;
    entered = true;
    setupAudio();
    intro.classList.add('is-leaving');
    intro.setAttribute('aria-hidden', 'true');
    intro.inert = true;
    main.inert = false;
    body.classList.add('is-entered');
    if (isZero) {
      focusZero();
      if (!document.hidden) startCelebration();
    }
    wantPlay = true;
    applyAudio(1100);
    main.focus({ preventScroll: true });
    setTimeout(() => { intro.hidden = true; }, 950);
  }

  startBtn.addEventListener('click', enter);

  /* ---------------- Audio with smooth fades ---------------- */
  let wantPlay = false;
  let muted = false;
  let audioError = false;
  let audioCtx = null;
  let gainNode = null;
  let webAudio = false;
  let fallbackRaf = 0;
  let pauseTimer = 0;

  function setupAudio() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AC();
        const source = audioCtx.createMediaElementSource(audio);
        gainNode = audioCtx.createGain();
        gainNode.gain.value = 0;
        source.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        webAudio = true;
        audio.volume = 1;
      } catch (err) {
        webAudio = false;
        gainNode = null;
        audioCtx = null;
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  }

  function targetGain() {
    return wantPlay && !muted ? BASE_VOLUME : 0;
  }

  function fadeGain(target, ms) {
    if (webAudio && gainNode && audioCtx) {
      const now = audioCtx.currentTime;
      const param = gainNode.gain;
      try {
        if (typeof param.cancelAndHoldAtTime === 'function') param.cancelAndHoldAtTime(now);
        else {
          const current = param.value;
          param.cancelScheduledValues(now);
          param.setValueAtTime(current, now);
        }
        param.linearRampToValueAtTime(target, now + Math.max(0.02, ms / 1000));
      } catch (err) {
        param.value = target;
      }
      return;
    }
    cancelAnimationFrame(fallbackRaf);
    const from = audio.volume;
    if (ms <= 0) {
      audio.volume = Math.min(1, Math.max(0, target));
      return;
    }
    const t0 = performance.now();
    const step = now => {
      const p = Math.min(1, (now - t0) / ms);
      const eased = p * p * (3 - 2 * p);
      audio.volume = Math.min(1, Math.max(0, from + (target - from) * eased));
      if (p < 1) fallbackRaf = requestAnimationFrame(step);
    };
    fallbackRaf = requestAnimationFrame(step);
  }

  function syncAudioUI() {
    dock.classList.toggle('is-playing', wantPlay);
    dock.classList.toggle('is-muted', muted);
    playBtn.setAttribute('aria-label', wantPlay ? 'Pause music' : 'Play music');
    muteBtn.setAttribute('aria-label', muted ? 'Unmute music' : 'Mute music');
  }

  function applyAudio(ms = 500) {
    clearTimeout(pauseTimer);
    pauseTimer = 0;
    if (audioError) {
      wantPlay = false;
      syncAudioUI();
      return;
    }
    syncAudioUI();

    if (!wantPlay) {
      const fade = Math.min(ms, 240);
      fadeGain(0, fade);
      pauseTimer = setTimeout(() => {
        pauseTimer = 0;
        if (!wantPlay) audio.pause();
      }, fade + 30);
      return;
    }

    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});

    if (audio.paused) {
      fadeGain(0, 0);
      if (!webAudio) audio.volume = 0;
      const started = audio.play();
      if (started && typeof started.then === 'function') {
        started.then(() => {
          if (wantPlay) {
            fadeGain(targetGain(), ms);
            syncAudioUI();
          }
        }).catch(() => {
          // Autoplay outside a tap: keep the controls ready for a direct click.
          wantPlay = false;
          fadeGain(0, 0);
          if (!webAudio) audio.volume = 0;
          syncAudioUI();
        });
      }
    } else {
      fadeGain(targetGain(), ms);
    }
  }

  function handleAudioError() {
    audioError = true;
    wantPlay = false;
    clearTimeout(pauseTimer);
    dock.classList.add('is-error');
    const title = $('#trackTitle');
    if (title) title.textContent = 'Music unavailable';
    syncAudioUI();
  }

  audio.addEventListener('error', handleAudioError);
  playBtn.addEventListener('click', () => {
    if (audioError) return;
    if (!audioCtx) setupAudio();
    wantPlay = !wantPlay;
    applyAudio(480);
  });
  muteBtn.addEventListener('click', () => {
    if (audioError) return;
    muted = !muted;
    if (wantPlay) applyAudio(340);
    else syncAudioUI();
  });

  /* ---------------- Celebration: restrained fireworks + confetti ---------------- */
  const canvas = $('#celebration');
  let celebrated = false;
  let celebratePending = false;

  function startCelebration() {
    if (celebrated || reduceMotion.matches) return;
    const ctx = canvas.getContext ? canvas.getContext('2d') : null;
    if (!ctx) return;
    celebrated = true;
    celebratePending = false;

    let W = 0, H = 0, DPR = 1;
    function resize() {
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      W = window.innerWidth;
      H = window.innerHeight;
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    }
    resize();
    window.addEventListener('resize', resize, { passive: true });

    const isPortrait = () => W <= 760 || H > W;
    const rnd = (a, b) => a + Math.random() * (b - a);
    const palette = ['#e7bd82', '#d49a5e', '#b4475a', '#8c2f42', '#2f7a68', '#f1d9b8', '#e59b90', '#f6e7d2'];
    const burstSets = [
      ['#b9793d', '#d6a45c', '#f0d2a0'],
      ['#b4475a', '#d98a86', '#8c2f42'],
      ['#2f7a68', '#6fa894', '#d6a45c'],
      ['#8c2f42', '#c98452', '#f0d2a0'],
      ['#c08445', '#e3b87a', '#a34a55'],
      ['#b4475a', '#e7bd82', '#2f7a68'],
      ['#b9793d', '#f0d2a0', '#8c2f42']
    ];
    const planLandscape = [
      [0.82, 0.22, 0.15, 0], [0.58, 0.14, 0.65, 1], [0.92, 0.44, 1.2, 4],
      [0.7, 0.3, 1.75, 2], [0.15, 0.24, 2.3, 0], [0.4, 0.11, 2.85, 1], [0.87, 0.18, 3.5, 3]
    ];
    const planPortrait = [
      [0.72, 0.15, 0.15, 0], [0.86, 0.3, 0.65, 1], [0.48, 0.09, 1.2, 4],
      [0.75, 0.42, 1.75, 2], [0.3, 0.17, 2.3, 0], [0.66, 0.11, 2.85, 5], [0.84, 0.5, 3.5, 3]
    ];
    const plan = (isPortrait() ? planPortrait : planLandscape).map(b => ({ fx: b[0], fy: b[1], at: b[2], set: b[3] }));
    let burstIndex = 0;

    const sparks = [];
    const confetti = [];

    function spawnBurst(b) {
      const portrait = isPortrait();
      const colors = burstSets[b.set % burstSets.length];
      const cx = b.fx * W, cy = b.fy * H;
      const count = Math.round(rnd(portrait ? 26 : 34, portrait ? 36 : 46));
      const reach = portrait ? Math.min(W * 0.17, H * 0.055) : Math.min(H * 0.34, W * 0.14);
      const ring = count > 20 ? 0.72 : 0;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + rnd(-0.16, 0.16);
        const speed = reach * rnd(0.42, 1.05) * (i % 2 && ring ? 0.7 : 1);
        sparks.push({
          x: cx, y: cy, px: cx, py: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 0,
          max: rnd(0.85, 1.65),
          color: colors[i % colors.length],
          size: rnd(1.1, 2.1)
        });
      }
    }

    function seedConfetti() {
      const portrait = isPortrait();
      const drizzle = portrait ? 34 : 58;
      for (let i = 0; i < drizzle; i++) {
        const w = rnd(6, 11);
        confetti.push({
          x: rnd(-0.02, 1.02) * W,
          y: rnd(-0.12, 0.04) * H,
          vx: rnd(-18, 18), vy: rnd(25, 95), g: rnd(38, 68),
          drag: 0.985, w, h: rnd(3.2, 5.4),
          rot: rnd(0, Math.PI * 2), spin: rnd(-1.6, 1.6),
          flip: rnd(0, Math.PI * 2), flipSpeed: rnd(2.2, 5.2),
          sway: rnd(12, 30), swayFreq: rnd(1.1, 2.1), swayPhase: rnd(0, Math.PI * 2),
          color: palette[Math.floor(rnd(0, palette.length))],
          round: i % 6 === 0,
          delay: rnd(0, 2.3), age: 0, max: rnd(9.5, 12.5), yStop: H + 50
        });
      }
      const poppers = portrait ? 14 : 26;
      for (let i = 0; i < poppers; i++) {
        const fromLeft = i % 2 === 0;
        const side = portrait ? 0.05 : (fromLeft ? 0.31 : 0.985);
        const x = fromLeft ? side * W : side * W;
        const dir = fromLeft ? 1 : -1;
        const speedX = rnd(120, portrait ? 300 : 420) * dir;
        const speedY = -rnd(portrait ? 380 : 480, portrait ? 640 : 820);
        confetti.push({
          x, y: H * rnd(0.78, 0.94),
          vx: speedX, vy: speedY, g: rnd(300, 380),
          drag: 0.62, w: rnd(7, 12), h: rnd(3.4, 6),
          rot: rnd(0, Math.PI * 2), spin: rnd(-5, 5),
          flip: rnd(0, Math.PI * 2), flipSpeed: rnd(4, 9),
          sway: rnd(8, 22), swayFreq: rnd(1.4, 2.6), swayPhase: rnd(0, Math.PI * 2),
          color: palette[Math.floor(rnd(0, palette.length))],
          round: i % 7 === 0,
          delay: rnd(0, 0.45), age: 0, max: rnd(7.5, 10), yStop: H + 50
        });
      }
    }
    seedConfetti();

    const startTime = performance.now();
    let last = startTime;

    function frame(now) {
      const dt = Math.min(0.045, Math.max(0.001, (now - last) / 1000));
      last = now;
      const t = (now - startTime) / 1000;

      while (burstIndex < plan.length && t >= plan[burstIndex].at) {
        spawnBurst(plan[burstIndex]);
        burstIndex++;
      }

      ctx.clearRect(0, 0, W, H);

      // Firework embers
      ctx.lineCap = 'round';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.max) { sparks.splice(i, 1); continue; }
        const drag = Math.pow(0.34, dt);
        s.px = s.x; s.py = s.y;
        s.vx *= drag;
        s.vy = s.vy * drag + 46 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        const fade = 1 - s.life / s.max;
        const alpha = Math.pow(fade, 1.35);
        ctx.globalAlpha = alpha * 0.26;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * 2.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = alpha * 0.92;
        ctx.strokeStyle = s.color;
        ctx.lineWidth = s.size;
        ctx.beginPath();
        ctx.moveTo(s.px, s.py);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();
        ctx.globalAlpha = alpha;
        ctx.fillStyle = s.color;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * 0.62, 0, Math.PI * 2);
        ctx.fill();
      }

      // Confetti and ribbon pieces
      let confettiAlive = 0;
      for (let i = 0; i < confetti.length; i++) {
        const p = confetti[i];
        p.age += dt;
        if (p.age < p.delay) { confettiAlive++; continue; }
        const age = p.age - p.delay;
        if (age > p.max || p.y > p.yStop) continue;
        const localDt = dt;
        const drag = Math.pow(p.drag, localDt);
        p.vx *= drag;
        p.vy += p.g * localDt;
        p.x += (p.vx + Math.sin(p.swayPhase + age * p.swayFreq) * p.sway) * localDt;
        p.y += p.vy * localDt;
        p.rot += p.spin * localDt;
        p.flip += p.flipSpeed * localDt;
        if (p.x < -30) p.x = -30;
        if (p.x > W + 30) p.x = W + 30;
        confettiAlive++;

        const alpha = Math.min(1, age / 0.22) * Math.min(1, Math.max(0, (p.max - age) / 0.9));
        if (alpha <= 0.01) continue;
        ctx.save();
        ctx.globalAlpha = alpha * 0.94;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.scale(Math.cos(p.flip), 1);
        ctx.fillStyle = p.color;
        if (p.round) {
          ctx.beginPath();
          ctx.arc(0, 0, p.w * 0.42, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        ctx.restore();
      }
      ctx.globalAlpha = 1;

      if (t < 13 && (sparks.length || confettiAlive || burstIndex < plan.length)) {
        requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, W, H);
        window.removeEventListener('resize', resize);
      }
    }
    requestAnimationFrame(frame);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return;
    if (celebratePending && entered && isZero) startCelebration();
    if (!isZero) {
      clearTimeout(tickTimer);
      tick();
    }
  });

  /* ---------------- Ambient light dust + parallax ---------------- */
  function seedDust() {
    if (reduceMotion.matches) return;
    const dust = $('#dust');
    const count = window.innerWidth < 700 ? 11 : 18;
    for (let i = 0; i < count; i++) {
      const p = document.createElement('i');
      p.style.setProperty('--x', (Math.random() * 100).toFixed(2) + '%');
      p.style.setProperty('--s', (2.2 + Math.random() * 3.6).toFixed(1) + 'px');
      p.style.setProperty('--d', (20 + Math.random() * 22).toFixed(1) + 's');
      p.style.setProperty('--dl', (-Math.random() * 40).toFixed(1) + 's');
      p.style.setProperty('--dx', (Math.random() * 140 - 70).toFixed(0) + 'px');
      p.style.setProperty('--o', (0.24 + Math.random() * 0.42).toFixed(2));
      dust.append(p);
    }
  }

  function initParallax() {
    if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    let tx = 0, ty = 0, cx = 0, cy = 0, rafId = 0;
    function step() {
      cx += (tx - cx) * 0.075;
      cy += (ty - cy) * 0.075;
      stage.style.setProperty('--px', cx.toFixed(4));
      stage.style.setProperty('--py', cy.toFixed(4));
      if (Math.abs(tx - cx) > 0.0008 || Math.abs(ty - cy) > 0.0008) rafId = requestAnimationFrame(step);
      else rafId = 0;
    }
    window.addEventListener('pointermove', e => {
      if (reduceMotion.matches || document.hidden) return;
      tx = e.clientX / window.innerWidth - 0.5;
      ty = e.clientY / window.innerHeight - 0.5;
      if (!rafId) rafId = requestAnimationFrame(step);
    }, { passive: true });
  }

  /* ---------------- Boot ---------------- */
  seedDust();
  initParallax();

  if (Date.now() >= TARGET) {
    renderCountdown(0);
    setZeroState();
  } else {
    tick();
  }

  startBtn.focus({ preventScroll: true });
})();
