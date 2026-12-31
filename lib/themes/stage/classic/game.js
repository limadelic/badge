themePart(["classic"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(function () {
  const ALL = Array(10).fill(true)
  const FLIGHT = 700
  const GREEN_END = 7500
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

  function start({ cukes, lamps, verdict, onEnd, onWave }) {
    const alley = window.Alley
    const total = cukes.length
    const failures = cukes.filter(c => !c.passed).length
    const rest = restDeg(failures)
    const strike = failures === 0
    const reds = standing(Math.min(failures, 10))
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
      alley.red(reds)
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
        const s = 1000 + 300 * k
        at(s, () => alley.throwAll())
        jump(s + FLIGHT, Math.ceil((k + 1) * total / 7))
      }
    }

    function burst(t) {
      const x = window.innerWidth * (0.1 + 0.8 * Math.random())
      const y = window.innerHeight * (0.1 + 0.4 * Math.random())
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
      during(4200, 400, p => alley.giantBall(p))
      at(4600, () => {
        alley.hit(1)
        alley.pins(standing(0))
        alley.number(String(total))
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
      for (let k = 0; k < 10; k++) burst(4700 + 280 * k)
    }

    function hitAt(t, value) {
      at(t, () => {
        alley.ball(null)
        alley.hit(1)
        alley.number(String(value), { red: true })
        alley.breakTube(value % 10)
      })
      during(t, 150, p => alley.numScale(1.25 - 0.25 * p))
    }

    function showRed() {
      const count = Math.min(failures, 8)
      for (let k = 0; k < count; k++) {
        const t = count === 1 ? 900 : 900 + k * 1600 / (count - 1)
        during(t - 400, 400, p => alley.ball({ lane: 0, depth: p, spin: p * 12 }))
        hitAt(t, k === count - 1 ? failures : k + 1)
      }
      during(3000, 800, p => alley.giant(p))
      at(3800, () => {
        alley.power(0)
        alley.hit(1)
        alley.alarm(true)
        alley.shake(1)
        alley.waterfall(40)
        alley.shock()
      })
      wave(3800)
      at(3950, () => alley.power(1))
      during(3800, 1200, p => alley.hang(eased([0, 18, 6, 13, rest], p)))
      at(4200, () => alley.giant(null))
    }

    function redCycle(t, c) {
      during(t, 1200, p => alley.hang(rest + 3 * Math.sin(Math.PI * p)))
      during(t, 2500, p => alley.ball({ lane: 0, depth: p, spin: p * 12 }))
      const kind = c % 4
      if (kind === 0) {
        during(t, 1200, p => alley.giant(p))
        at(t + 1200, () => {
          alley.giant(null)
          alley.hit(1)
        })
      }
      if (kind === 1) {
        at(t, () => alley.alarm(true))
        at(t + 1200, () => alley.alarm(false))
      }
      if (kind === 2) at(t, () => {
        alley.breakTube(c % 10)
        alley.waterfall(40)
      })
      if (kind === 3) at(t, () => alley.throwAll())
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
      loops.forEach(l => { l.next = now() - t0 })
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

    function frame() {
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
      if (alive) frameId = requestAnimationFrame(frame)
    }

    loops = strike
      ? [loop(2500, cycle)]
      : [loop(2500, redCycle), loop(1500, t => at(t, () => alley.waterfall(12)))]
    alley.fit(String(strike ? total : failures))
    alley.opening(true)
    alley.drop(0)
    alley.lit(0)
    alley.power(0)
    alley.pins(allStand())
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
    const end = strike ? GREEN_END : RED_END
    at(end, finish)
    skips.forEach(e => window.addEventListener(e, skip, { passive: true }))
    window.addEventListener('pointerdown', touchAt, { passive: true })
    const guard = setTimeout(finish, end + 500)
    if (reduced()) finish()
    else frameId = requestAnimationFrame(frame)
    return {
      unmount() {
        ended = true
        alive = false
        afterglow = false
        clearTimeout(guard)
        cancelAnimationFrame(frameId)
        skips.forEach(e => window.removeEventListener(e, skip))
        window.removeEventListener('pointerdown', touchAt)
        Live.stop()
      }
    }
  }

  window.Show = { start }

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
