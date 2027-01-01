themePart(["classic"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(function () {
  const ALL = Array(10).fill(true)
  const FLIGHT = 700
  const GREEN_END = 8000
  const RED_END = 7000
  const HUES = [330, 270, 210, 180, 120, 60, 40]
  const now = () => performance.now()
  const reduced = () => Boolean(window.matchMedia) && window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const standing = n => ALL.map((_, i) => i < n)
  const allStand = () => standing(10)
  const pick = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1))
  const knock = n => {
    const down = new Set()
    while (down.size < n) down.add(Math.floor(Math.random() * 10))
    return ALL.map((_, i) => !down.has(i))
  }
  const skips = ['click', 'keydown', 'wheel', 'touchstart']
  const loop = (ms, fn) => ({ ms, fn, next: 0, n: 0 })
  const eased = (keys, p) => {
    const x = p * (keys.length - 1)
    const i = Math.min(keys.length - 2, Math.floor(x))
    const e = 0.5 - 0.5 * Math.cos(Math.PI * (x - i))
    return keys[i] + (keys[i + 1] - keys[i]) * e
  }
  const restDeg = count => [10, 7, 5][Math.min(String(count).length, 3) - 1]

  function start({ cukes, lamps, verdict, onEnd, onWave, move }) {
    const alley = window.Alley
    const opening = window.Opening === true
    let still, calm, full
    const setMode = m => {
      const v = reduced() ? 'off' : m
      still = v === 'off'
      calm = !still && v !== 'full'
      full = !still && !calm
    }
    setMode(move || (window.Calm && window.Calm.move) || 'calm')
    const total = cukes.length
    const failures = cukes.filter(c => !c.passed).length
    const rest = restDeg(failures)
    const strike = failures === 0
    const reds = standing(Math.min(failures, 10))
    const redStripes = strike ? standing(0) : allStand()
    const lit = new Set()
    const light = i => {
      if (lit.has(i)) return
      lit.add(i)
      lamps(i)
    }
    const t0 = now()
    let events = []
    let spans = []
    let ended = false
    let alive = true
    let afterglow = false
    let frameId = 0
    let loops = []

    const at = (t, fn) => events.push({ t, fn })
    const during = (t, ms, fn) => spans.push({ t, ms, fn })
    const swell = p => {
      try {
        onWave(p * window.innerHeight)
      } catch (e) {
        console.error(e)
      }
    }
    const wave = t => onWave && during(t, 700, swell)

    function settle() {
      alley.power(1)
      alley.number(String(strike ? total : failures), { red: !strike })
      alley.red(redStripes)
      alley.pins(strike ? allStand() : reds)
      alley.numScale(1)
      alley.signScale(1)
      alley.rainbow(false)
      alley.giant(null)
      alley.drop(1)
      verdict.removeAttribute('hidden-run')
    }

    function jump(t, n) {
      at(t, () => {
        for (let i = 0; i < n; i++) light(i)
        alley.number(String(n), { red: !strike })
      })
      during(t, 150, p => alley.numScale(1.25 - 0.25 * p))
    }

    function throws() {
      for (let k = 0; k < 7; k++) {
        const s = 1000 + 267 * k
        at(s, () => alley.throwAll())
        jump(s + FLIGHT, Math.ceil((k + 1) * total / 7))
        if (k < 5) at(s + FLIGHT, () => alley.countHit(k === 4 ? 550 : 1200))
      }
    }

    function burst(t) {
      const x = window.innerWidth * Math.random()
      const y = window.innerHeight * (0.05 + 0.55 * Math.random())
      at(t, () => alley.burst(x, y, Math.floor(Math.random() * 6)))
    }

    function cycle(t, c) {
      const kind = c % 3
      if (kind === 0) {
        at(t, () => { alley.numScale(0); alley.sign('STRIKE') })
        at(t + 700, () => { alley.sign(null); alley.numScale(1) })
      }
      if (kind === 1) [0, 200, 400].forEach(d => burst(t + d))
      if (kind === 2) at(t, () => alley.shower(150))
      HUES.forEach((h, k) => at(t + 340 * k, () => alley.numHue(h)))
    }

    function showGreen() {
      throws()
      const back = window.innerWidth >= 900 ? 1.15 : 1.5
      at(3000, () => alley.quiet(true))
      at(3600, () => alley.pins(allStand()))
      at(4900, () => alley.quiet(false))
      during(4000, 600, p => alley.giantBall(p))
      ;(calm ? [5000, 6000] : [5000, 6000, 7000]).forEach(burst)
      at(4600, () => {
        alley.hit(1)
        alley.pins(standing(0))
        alley.number(String(total))
        alley.blast()
      })
      for (let k = 0; k < (calm ? 7 : 13); k++) at(4900 + 250 * k, () => alley.shell(k))
      if (calm) during(6700, 800, p => alley.calm(1 - p))
      at(150, () => alley.openBurst(12, 1200))
      at(550, () => alley.sideBurst())
      at(1000, () => alley.cornerBurst())
      at(500, () => alley.spots(true))
      at(4900, () => {
        alley.numScale(0)
        alley.sign('STRIKE')
        alley.signScale(1)
        alley.rainbow(true)
        for (let i = 0; i < total; i++) light(i)
      })
      at(4500, () => {
        alley.words(true)
        verdict.removeAttribute('hidden-run')
      })
      during(4600, 400, f => alley.giantBall(1 + f))
      at(5000, () => alley.giantBall(null))
      at(6400, () => { alley.sign(null); alley.numScale(back); })
      during(6400, 250, p => alley.numScale(back - (back - 1) * p))
      wave(4600)
      at(5000, () => alley.shake(1))
      at(4800, () => alley.shower(200))
    }

    function hitAt(t, value) {
      at(t + 20, () => alley.ball(null))
      at(t, () => {
        alley.pins(standing(0))
        alley.hit(1)
        alley.redBlast()
        alley.number(String(value), { red: true })
        alley.ring()
        alley.breakTube(value % 10)
      })
      at(t + 120, () => alley.pins(allStand()))
      during(t, 150, p => alley.numScale(1.25 - 0.25 * p))
    }

    function showRed() {
      at(0, () => {
        alley.alarm(true)
      })
      at(0, () => alley.lamps())
      at(150, () => alley.openBurst(0))
      const count = Math.min(failures, 8)
      for (let k = 0; k < count; k++) {
        const t = count === 1 ? 900 : 900 + k * 1600 / (count - 1)
        during(t - 200, 196, p => alley.ball({ lane: 0, depth: p, spin: p * 12, contact: true }))
        hitAt(t, Math.round((k + 1) * failures / count))
      }
      redMotions().forEach(([ms, fn]) => every(4000, calm ? 5000 : RED_END, ms, fn))
      if (calm) during(5500, 1300, p => alley.calm(1 - p))
      during(3000, 800, p => alley.giant(p))
      at(3800, () => {
        alley.power(0)
        alley.hit(1)
        alley.breakNumber(failures)
        alley.shake(1)
        alley.waterfall(40)
        alley.shock()
      })
      wave(3800)
      at(3950, () => alley.power(1))
      during(3800, 1200, p => alley.hang(eased([0, 18, 6, 13, rest], p)))
      at(4200, () => alley.giant(null))
    }

    function redMotions() {
      if (reduced()) return []
      return [
        [400, () => alley.spark()],
        [1200, () => alley.shake(0.5)],
        [1600, t => {
          during(t, 1500, p => alley.ball({ lane: 0, depth: p, spin: p * 12, size: window.innerWidth >= 900 ? 120 : 90 }))
          at(t + 1500, () => {
            alley.ball(null)
            alley.pinsFly()
          })
        }],
        [2500, () => alley.bigPin()]
      ]
    }

    function every(from, to, ms, fn) {
      for (let t = from; t < to; t += ms) at(t, () => fn(t))
    }

    function endMode() {
      const wild = full && opening
      alley.haze(!still && !wild)
      alley.calm(wild ? 1 : 0)
      loops = wild ? fullLoops() : []
      loops.forEach(l => { l.next = now() - t0 })
      alley.hold(still || (!opening && !wild))
      if (!still) queue()
    }

    function onMode() {
      setMode((window.Calm && window.Calm.move) || 'calm')
      if (!ended) {
        if (still) finish()
        return
      }
      endMode()
    }

    function finish() {
      if (ended) return
      ended = true
      alley.opening(false)
      events = []
      spans = []
      skips.forEach(e => window.removeEventListener(e, skip))
      cukes.forEach((_, i) => light(i))
      settle()
      onEnd()
      afterglow = true
      endMode()
    }

    function afterglowTo(t) {
      loops.forEach(l => {
        while (l.next <= t) {
          l.fn(l.next, l.n)
          l.n++
          l.next += l.ms
        }
      })
    }

    const skip = e => {
      if (e.target && e.target.closest && e.target.closest('.switch')) return
      if (e.isTrusted && e.timeStamp > t0) finish()
    }

    const touchAt = e => alley.touch(e.clientX, e.clientY)

    let pending = false
    function queue() {
      if (pending || !alive || still) return
      pending = true
      frameId = requestAnimationFrame(frame)
    }

    function frame() {
      pending = false
      const t = now() - t0
      try {
        if (afterglow) afterglowTo(t)
        spans.forEach(s => {
          if (t >= s.t) s.fn(Math.min(1, (t - s.t) / s.ms))
        })
        spans = spans.filter(s => t < s.t + s.ms)
        const due = events.filter(e => e.t <= t).sort((a, b) => a.t - b.t)
        events = events.filter(e => e.t > t)
        due.forEach(e => {
          if (!ended || afterglow) e.fn()
        })
      } catch (e) {
        console.error(e)
        finish()
      }
      if (loops.length || events.length || spans.length) queue()
    }

    const fullLoops = () => strike
      ? [loop(2500, cycle), loop(600, (t, c) => { if (t >= 8000) at(t, () => alley.shell(c)) }), loop(1600, t => { if (t >= 8000) at(t, () => alley.rackHit()) })]
      : [...redMotions().map(([ms, fn]) => loop(ms, fn)), loop(1500, t => at(t, () => alley.waterfall(12)))]
    alley.fit(String(strike ? total : failures))
    alley.opening(true)
    alley.drop(0)
    alley.lit(0)
    alley.power(0)
    alley.pins(allStand())
    alley.red(redStripes)
    at(0, () => {
      alley.number('0', { red: !strike })
      if (strike) {
        verdict.setAttribute('hidden-run', '')
        alley.words(false)
      }
    })
    at(120, () => alley.power(0.5))
    at(330, () => alley.power(0.15))
    at(560, () => alley.power(1))
    during(0, 1000, p => alley.drop(p))
    for (let i = 0; i < 5; i++) at(200 * i, () => alley.lit(i + 1))
    if (strike) showGreen()
    else showRed()
    const end = strike ? (calm ? 7500 : GREEN_END) : RED_END
    at(end, finish)
    skips.forEach(e => window.addEventListener(e, skip, { passive: true }))
    window.addEventListener('pointerdown', touchAt, { passive: true })
    const guard = setTimeout(finish, end)
    window.addEventListener('calm', onMode)
    if (still || !opening) finish()
    else queue()
    current = {
      finish,
      unmount() {
        ended = true
        alive = false
        afterglow = false
        clearTimeout(guard)
        cancelAnimationFrame(frameId)
        skips.forEach(e => window.removeEventListener(e, skip))
        window.removeEventListener('pointerdown', touchAt)
        window.removeEventListener('calm', onMode)
        Live.stop()
      }
    }
    return current
  }

  let current = null
  window.Show = { start, finish: () => current && current.finish() }

  const Live = (() => {
    const TOUCHES = ['wheel', 'keydown', 'touchstart']
    const timers = new Set()
    let failed = false
    let rolling = false
    let quietAt = 0
    let waveAt = -Infinity
    let lastT = 0
    let lastY = 0

    const touch = () => {
      quietAt = now()
    }

    function later(ms, fn) {
      const id = setTimeout(() => {
        timers.delete(id)
        fn()
      }, ms)
      timers.add(id)
    }

    function ramp(ms, step, done) {
      const t0 = now()
      const id = setInterval(() => {
        const p = Math.min(1, (now() - t0) / ms)
        step(p)
        if (p === 1) {
          clearInterval(id)
          timers.delete(id)
          done()
        }
      }, 16)
      timers.add(id)
    }

    function ball() {
      rolling = true
      touch()
      ramp(1100, p => window.Alley.ball({ lane: 0.5, depth: p, gutter: false, spin: 0 }), () => {
        window.Alley.ball(null)
        window.Alley.hit(0.3)
        window.Alley.pins(knock(pick(5, 8)))
        later(2000, () => {
          window.Alley.pins(allStand())
          rolling = false
        })
      })
    }

    function idle() {
      if (!failed && !rolling && now() - quietAt >= 9000) ball()
    }

    function scroll() {
      const t = now()
      const y = window.scrollY
      const speed = Math.min(40, Math.abs(y - lastY) / Math.max(1, t - lastT))
      lastT = t
      lastY = y
      touch()
      window.Alley.roll(speed)
    }

    function click(e) {
      const el = e.target
      if (el.closest('a, button, input, article')) return
      if (el.tagName !== 'CANVAS' && !el.closest('.band')) return
      touch()
      if (!failed && !rolling) ball()
    }

    return {
      start(opts) {
        failed = opts.failed
        if (reduced()) return
        lastT = now()
        lastY = window.scrollY
        touch()
        window.addEventListener('scroll', scroll)
        ;TOUCHES.forEach(e => window.addEventListener(e, touch))
        document.addEventListener('click', click)
        timers.add(setInterval(idle, 1000))
      },
      dive() {
        window.Alley.roll(60)
        window.Alley.power(0.5)
        later(120, () => window.Alley.power(1))
      },
      stop() {
        timers.forEach(id => clearTimeout(id))
        timers.clear()
        rolling = false
        window.removeEventListener('scroll', scroll)
        TOUCHES.forEach(e => window.removeEventListener(e, touch))
        document.removeEventListener('click', click)
      },
      burst() {
        const t = now()
        if (t - waveAt < 1500) return
        waveAt = t
        window.Alley.wave()
      }
    }
  })()

  window.Live = Live
})()
});
