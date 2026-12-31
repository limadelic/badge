themePart(["matrix"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(function () {
  const PASS_GAP = 6000
  const FAIL_GAP = 5000
  const PULSE_LEN = 700
  const BEAT_LEN = 150
  const BEAT_GAP = 300
  const TEAR_LEN = 120
  const TEAR_STRIPS = 12
  const DIVE_LEN = 350
  const DIVE_PACE = -8
  const DIVE_POWER = 90
  const BURST_POWER = 40
  const PUSH_POWER = 60
  const BURST_GAP = 900
  const SCROLL_BACK = 400
  const SCROLL_SCALE = 10
  const IDLE_FIRST = 20000
  const IDLE_NEXT = 60000
  const RABBIT_LEN = 3600
  const HOP_LEN = 180
  const CELL = 9
  const COLS = 14
  const ROWS = 12
  const RABBIT_COLOR = '#E8FFEE'
  const RED = '#FF4D4D'
  const GREEN = '#00FF41'
  const LIME = '#D7FF6B'
  const PASSIVE = { passive: true }

  const RABBIT_STAND = [
    '......#.#.....',
    '......#.#.....',
    '......#.#.....',
    '......###.....',
    '......####....',
    '......#####...',
    '..#..#######..',
    '.###.########.',
    '#############.',
    '.###########..',
    '..#.#...#.#...',
    '..#.#...#.#...'
  ]
  const RABBIT_HOP_LEGS = [
    '.#.....#.#....',
    '##.....#..#...'
  ]

  function cells(rows) {
    const out = []
    rows.forEach(function (row, y) {
      for (let x = 0; x < row.length; x++) {
        if (row[x] === '#') out.push([x, y])
      }
    })
    return out
  }

  const FRAMES = [
    cells(RABBIT_STAND),
    cells(RABBIT_STAND.slice(0, 10).concat(RABBIT_HOP_LEGS))
  ]

  const POSE = { dx: 0, dy: 0, scale: 1, light: 0 }
  const full = () => (window.Calm ?? { move: 'calm' }).move === 'full'

  const state = {
    failed: false,
    now: 0,
    primed: false,
    fireAt: 0,
    beatAt: null,
    tearUntil: 0,
    diveEnd: null,
    burstAt: -Infinity,
    lastInput: 0,
    lastY: 0,
    speed: 1,
    scrollAt: -Infinity,
    light: 0,
    rabbit: null,
    runs: 0
  }
  let started = false

  function clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v))
  }

  function visible(geo) {
    return geo.band.y < geo.height && geo.band.y + geo.band.height > 0
  }

  function pulse(t, len, peak) {
    if (t < 0 || t >= len) return 0
    return peak * (1 - Math.abs(t / (len / 2) - 1))
  }

  function gap() {
    return state.failed ? FAIL_GAP : PASS_GAP
  }

  function idleGap() {
    return state.runs ? IDLE_NEXT : IDLE_FIRST
  }

  function prime(now) {
    state.primed = true
    state.lastInput = now
    state.fireAt = now + gap()
  }

  function sparkle(geo) {
    const b = geo.band
    const x = b.x + Math.random() * b.width
    const y = b.y + Math.random() * b.height
    window.Show.sparks(x, y, 40, Math.random() < 0.5 ? LIME : GREEN)
  }

  function fire(now, geo) {
    state.beatAt = now
    if (state.failed) {
      state.tearUntil = now + TEAR_LEN
    } else {
      sparkle(geo)
    }
  }

  function lightAt(now, shown) {
    if (!shown || state.beatAt === null) return 0
    const t = now - state.beatAt
    if (state.failed) {
      return Math.max(pulse(t, BEAT_LEN, 0.5), pulse(t - BEAT_GAP, BEAT_LEN, 0.5))
    }
    return pulse(t, PULSE_LEN, 1)
  }

  function setLight(v) {
    if (v === state.light) return
    state.light = v
    POSE.light = v
    window.Rain.pose(POSE)
  }

  function setPace(now) {
    if (state.diveEnd !== null) {
      window.Rain.pace(DIVE_PACE)
    } else {
      const k = Math.min(1, (now - state.scrollAt) / SCROLL_BACK)
      window.Rain.pace(state.speed + (1 - state.speed) * k)
    }
  }

  function finishDive(geo) {
    state.diveEnd = null
    const x = geo.width / 2
    const y = geo.height / 2
    window.Rain.push(x, y, DIVE_POWER)
    window.Show.sparks(x, y, 60, RED)
  }

  function startRabbit(now) {
    const chars = []
    for (let i = 0; i < COLS * ROWS; i++) chars.push(window.Rain.glyphs())
    state.rabbit = { start: now, chars: chars }
    state.runs++
  }

  function drawRabbit(ctx, now, geo) {
    const r = state.rabbit
    const t = now - r.start
    const frame = Math.floor(t / HOP_LEN) % 2
    const span = COLS * CELL
    const left = geo.band.x - span + (t / RABBIT_LEN) * (geo.band.width + span)
    const top = geo.band.y + geo.band.height / 2 - ROWS * CELL / 2 - (frame ? 2 * CELL : 0)
    const pts = FRAMES[frame]
    for (let i = 0; i < pts.length; i++) {
      const x = pts[i][0]
      const y = pts[i][1]
      window.Rain.glyph(ctx, r.chars[y * COLS + x], left + x * CELL, top + y * CELL, CELL, RABBIT_COLOR, 1)
    }
  }

  function updateRabbit(ctx, now, shown, geo) {
    if (state.rabbit && now - state.rabbit.start >= RABBIT_LEN) {
      state.rabbit = null
      state.lastInput = now
    }
    if (!state.rabbit && shown && now - state.lastInput >= idleGap()) startRabbit(now)
    if (state.rabbit && shown) drawRabbit(ctx, now, geo)
  }

  function frame(ctx, now, dt, geo) {
    if (document.hidden || !full()) return
    state.now = now
    if (!state.primed) prime(now)
    const shown = visible(geo)
    if (state.diveEnd !== null && now >= state.diveEnd) finishDive(geo)
    if (now >= state.fireAt) {
      state.fireAt = now + gap()
      if (shown) fire(now, geo)
    }
    if (shown && now < state.tearUntil) window.Rain.tear(TEAR_STRIPS, geo.width < 600 ? 7 : 14)
    setLight(lightAt(now, shown))
    setPace(now)
    updateRabbit(ctx, now, shown, geo)
  }

  function touch() {
    state.lastInput = state.now
  }

  function onMove(e) {
    window.Rain.pointer(e.clientX, e.clientY)
    touch()
  }

  function onLeave() {
    window.Rain.pointer(null)
  }

  function accent() {
    return state.failed ? RED : GREEN
  }

  function onDown(e) {
    touch()
    if (!full()) return
    window.Rain.push(e.clientX, e.clientY, PUSH_POWER)
    window.Show.sparks(e.clientX, e.clientY, 40, accent())
  }

  function onScroll() {
    const y = window.scrollY
    state.speed = clamp((y - state.lastY) / SCROLL_SCALE, -4, 6)
    state.lastY = y
    state.scrollAt = state.now
    touch()
  }

  function start(opts) {
    if (window.Rain.reduced || started) return
    started = true
    state.failed = !!(opts && opts.failed)
    state.lastY = window.scrollY
    window.addEventListener('pointermove', onMove, PASSIVE)
    window.addEventListener('pointerdown', onDown, PASSIVE)
    window.addEventListener('scroll', onScroll, PASSIVE)
    document.documentElement.addEventListener('pointerleave', onLeave, PASSIVE)
    window.onUnmount(() => document.documentElement.removeEventListener('pointerleave', onLeave, PASSIVE))
    window.Rain.layer('over', frame)
  }

  function dive() {
    if (window.Rain.reduced) return
    state.diveEnd = state.now + DIVE_LEN
  }

  function burst(x, y) {
    if (window.Rain.reduced || !full() || state.now - state.burstAt < BURST_GAP) return
    state.burstAt = state.now
    window.Rain.push(x, y, BURST_POWER)
    window.Show.sparks(x, y, 60, accent())
  }

  window.Live = { start: start, dive: dive, burst: burst }
})()
});
