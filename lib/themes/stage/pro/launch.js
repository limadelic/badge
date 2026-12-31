themePart(["pro"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(function () {
  const rocket = window.Rocket.make();
  const fire = window.Fire.make();
  const digits = window.Digits.make();
  const st = {
    lamps: 1, lampsT: 1, fire: 0, fireT: 0, red: false, arms: 0,
    engines: Array(10).fill(1), heat: 0, word: null, text: '',
    sweepAt: -1, lift: 0, fly: false, push: 0, alt: 0, shakeAt: -1, last: 0
  };
  const queue = [];
  let sky = null, canvas = null, ctx = null, opts = null, dpr = 1, running = false, stopped = false, failed = false, opened = 0;

  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const phone = () => innerWidth < 600;
  const now = () => performance.now();
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const toward = (v, target, dt, ms) => v + (target - v) * (1 - Math.exp(-3 * dt / ms));
  const kick = () => { if (reduce()) frame(now()); };
  const call = fn => (ctx ? fn() : queue.push(fn));
  const OPENING = 7000;
  const move = () => (window.Calm && window.Calm.move) || 'calm';
  const rest = () => move() === 'off' || (move() === 'calm' && now() - opened > OPENING);
  const calmChanged = () => {
    if (stopped) return;
    if (rest()) { if (!running) frame(now()); } else go();
  };

  function layout() {
    const b = opts.band();
    const W = innerWidth, H = innerHeight, p = phone();
    const left = p ? 16 : 32;
    const maxW = p ? W - 32 : W * 0.56;
    let nh = b.height * (p ? 0.42 : 0.66);
    while (nh > 1 && digits.width(st.text, nh) > maxW) nh *= 0.97;
    const width = digits.width(st.text, nh);
    const top = p ? b.top + b.height * 0.08 : b.top + (b.height - nh) / 2;
    const num = { left, top, right: left + width, bottom: top + nh, width, height: nh };
    return {
      b, W, H, p, num,
      rh: b.height * (p ? 0.5 : 0.86),
      foot: { x: W * (p ? 0.76 : 0.78), y: b.bottom - b.height * 0.06 }
    };
  }

  const rocketAt = L => ({ x: L.foot.x, y: L.foot.y - st.lift * st.lift * (L.foot.y + L.rh) });
  const sweepVal = t => (st.sweepAt >= 0 && t - st.sweepAt < 700 ? (t - st.sweepAt) / 700 : -1);
  const shakeOffset = t => {
    if (st.shakeAt < 0 || t - st.shakeAt >= 900) return 0;
    const k = (t - st.shakeAt) / 900;
    return 8 * (1 - k) * Math.sin(k * 60);
  };
  const state = t => ({ lamps: st.lamps, red: st.red, arms: st.arms, engines: st.engines, fire: st.fire, t });
  const dstate = t => ({ heat: st.heat, red: st.red, sweep: sweepVal(t), power: st.fire, t });

  function step(L, dt) {
    st.lamps = toward(st.lamps, st.lampsT, dt, 120);
    st.fire = toward(st.fire, st.fireT, dt, 150);
    const max = document.documentElement.scrollHeight - innerHeight;
    st.alt = toward(st.alt, max > 0 ? scrollY / max : 0, dt, 200);
    st.push *= 0.94;
    const f = rocketAt(L);
    fire.step(dt, { x: f.x, y: f.y, power: st.fire, red: st.red });
  }

  function word(L, t) {
    const { num, p } = L;
    const size = num.height * 0.3;
    const x = p ? num.left : num.right + size * 0.6;
    const y = p ? num.bottom + size * 1.2 : num.top + size;
    digits.word(ctx, st.word, x, y, size, dstate(t));
  }

  function flames(f, L, t) {
    if (st.fire <= 0.01) return;
    fire.flame(ctx, f, 0.108 * L.rh, st.fire * (1 + 2 * st.lift), t);
    rocket.bells(f, L.rh).forEach((b, i) => {
      if (st.engines[i] === 2) fire.flame(ctx, b, 0.014 * L.rh, st.fire, t);
    });
  }

  function smallRocket(L, t) {
    const h = Math.max(90, 0.16 * L.H);
    const power = Math.min(1, (1 + st.push) / 3);
    const at = { x: L.W * 0.88 + 6 * Math.sin(t / 1000), y: L.H * 0.6 };
    fire.flame(ctx, at, h * (0.5 + power), power, t);
    rocket.body(ctx, at, h, { lamps: 1, red: false, arms: 1, engines: st.engines, fire: power, t });
  }

  function draw(L, t) {
    const { W, H, p, num, rh, foot, b } = L;
    const f = rocketAt(L);
    const visible = b.bottom > 0 && b.top < H;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.save();
    ctx.translate(shakeOffset(t), 0);
    sky.paint(ctx, { alt: st.alt, t, glow: st.fire, red: st.red, speed: 1 + st.push });
    rocket.pad(ctx, foot, rh, state(t));
    flames(f, L, t);
    rocket.body(ctx, f, rh, state(t));
    rocket.glow(ctx, f, rh, state(t));
    fire.draw(ctx);
    if (visible) {
      digits.number(ctx, st.text, { x: num.left, y: num.top, h: num.height }, dstate(t));
      if (st.word) word(L, t);
    }
    if (st.fly && !p) smallRocket(L, t);
    ctx.restore();
  }

  function frame(t) {
    if (!ctx) return;
    const dt = reduce() ? 1000 : clamp(t - st.last, 0, 50);
    st.last = t;
    const L = layout();
    step(L, dt);
    draw(L, t);
  }

  function loop(t) {
    if (stopped || document.hidden) { running = false; return; }
    try {
      frame(t);
    } catch (e) {
      if (!failed) console.error(e);
      failed = true;
    }
    if (rest()) { running = false; return; }
    requestAnimationFrame(loop);
  }

  function go() {
    if (reduce() || running || stopped || document.hidden) return;
    running = true;
    requestAnimationFrame(loop);
  }

  function resize() {
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr;
    canvas.height = innerHeight * dpr;
    canvas.style.width = innerWidth + 'px';
    canvas.style.height = innerHeight + 'px';
    sky = window.Sky.make(innerWidth, innerHeight);
    kick();
  }

  window.Pro = { rest };

  window.Rain = {
    start(c, o) {
      canvas = c;
      ctx = c.getContext('2d');
      opts = o;
      st.text = o.number;
      st.red = !!o.failed;
      resize();
      addEventListener('resize', resize);
      addEventListener('scroll', kick, { passive: true });
      document.addEventListener('visibilitychange', go);
      stopped = false;
      opened = now();
      addEventListener('calm', calmChanged);
      queue.splice(0).forEach(fn => fn());
      st.last = now();
      if (reduce() || rest()) frame(now()); else go();
      return {
        numberRect: () => layout().num,
        unmount() {
          stopped = true;
          removeEventListener('resize', resize);
          removeEventListener('scroll', kick);
          removeEventListener('calm', calmChanged);
          document.removeEventListener('visibilitychange', go);
        }
      };
    }
  };

  window.Launch = {
    lamps(level) { call(() => { st.lampsT = level; kick(); }); },
    number(text, o) {
      const opt = o || {};
      call(() => { st.text = text; st.red = !!opt.red; st.heat = opt.heat || 0; kick(); });
    },
    engines(list) { call(() => { st.engines = list.slice(); kick(); }); },
    arms(v) { call(() => { st.arms = v; kick(); }); },
    fire(level) { call(() => { st.fireT = level; kick(); }); },
    ignite() {
      call(() => {
        const L = layout();
        const at = rocketAt(L);
        fire.burst(L.W, L.H, at, 1);
        fire.sparks(at, 200);
        fire.ring(at, '#FFE28A');
        st.shakeAt = now();
        kick();
      });
    },
    lift(share) { call(() => { st.lift = share; kick(); }); },
    red(v) { call(() => { st.red = v; kick(); }); },
    word(text) { call(() => { st.word = text; kick(); }); },
    sweep() { call(() => { st.sweepAt = now(); kick(); }); },
    mist() { call(() => { fire.puff(layout().foot, 3, 'cold'); kick(); }); },
    push(speed) { call(() => { st.push += speed; kick(); }); },
    fly(v) { call(() => { st.fly = v; if (v) st.alt = 0.06; kick(); }); }
  };
})();
});
