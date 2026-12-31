themePart(["pro"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(function () {
  const now = () => performance.now()
  const reduced = () => window.Calm?.move === 'off' || (Boolean(window.matchMedia) && window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const skips = ['click', 'keydown', 'wheel', 'touchstart']
  const FLOOD = [[150, 0.35], [350, 0.6], [600, 1]]

  function start({ cukes, lamps, verdict, onEnd, onWave }) {
    const L = window.Launch
    const total = cukes.length
    const failures = cukes.filter(c => !c.passed).length
    const strike = failures === 0
    const engines = Array(10).fill(0)
    const lit = new Set()
    const t0 = now()
    let events = []
    let spans = []
    let ended = false
    let frameId = 0

    const at = (t, fn) => events.push({ t, fn })
    const during = (t, ms, fn) => spans.push({ t, ms, fn })
    const sync = () => L.engines(engines.slice())
    const light = i => {
      if (lit.has(i)) return
      lit.add(i)
      lamps(i)
    }
    const count = i => {
      light(i)
      L.number(String(i + 1), { heat: 0.4 * (i + 1) / total })
    }

    function step(k) {
      const s = 700 + 330 * k
      const from = Math.floor(k * total / 10)
      const to = Math.floor((k + 1) * total / 10)
      at(s, () => {
        L.word('T-' + (10 - k))
        engines[k] = 1
        sync()
        if ((k + 1) % 3 === 0) L.mist()
        if (k === 8) L.arms(0.5)
        if (k === 9) L.arms(1)
      })
      for (let i = from; i < to; i++) at(s + 330 * (i - from) / (to - from), () => count(i))
    }

    function liftoff() {
      at(4000, () => {
        L.number(String(total), { heat: 1 })
        engines.fill(2)
        sync()
        L.fire(1)
        L.ignite()
        L.sweep()
        L.word('LIFTOFF')
        verdict.removeAttribute('hidden-run')
      })
      during(4500, 1100, p => L.lift(p))
      during(4500, 900, p => onWave(window.innerHeight * (1 - p)))
      at(5600, () => {
        L.fire(0)
        L.fly(true)
        L.number(String(total), { heat: 0.35 })
      })
    }

    function hold() {
      at(4000, () => {
        engines.fill(2)
        sync()
        L.fire(0.7)
        L.mist()
      })
      at(4350, () => {
        L.fire(0)
        L.lamps(0.15)
        engines.fill(0)
        sync()
        L.word('HOLD')
        L.red(true)
      })
      during(4350, 550, p => L.number(String(Math.round(total + (failures - total) * p))))
      at(4900, endFail)
    }

    const endPass = () => {
      L.number(String(total), { heat: 0.35 })
      engines.fill(2)
      sync()
      L.fire(0)
      L.fly(true)
      L.lift(1)
      L.word('LIFTOFF')
      verdict.removeAttribute('hidden-run')
    }

    function endFail() {
      L.number(String(failures), { red: true })
      L.lamps(1)
      engines.fill(0)
      engines.fill(3, 0, Math.min(failures, 10))
      sync()
      L.arms(0)
      L.fire(0)
      L.red(true)
      L.word('HOLD')
      verdict.removeAttribute('hidden-run')
    }

    function finish() {
      if (ended) return
      ended = true
      cancelAnimationFrame(frameId)
      events = []
      spans = []
      skips.forEach(e => window.removeEventListener(e, skip))
      cukes.forEach((_, i) => light(i))
      if (strike) endPass()
      else endFail()
      onEnd()
    }

    const skip = e => {
      if (e.target && e.target.closest && e.target.closest('.switch')) return
      if (e.isTrusted && e.timeStamp > t0) finish()
    }

    function frame() {
      const t = now() - t0
      spans.forEach(s => {
        if (t >= s.t) s.fn(Math.min(1, (t - s.t) / s.ms))
      })
      spans = spans.filter(s => t < s.t + s.ms)
      const due = events.filter(e => e.t <= t).sort((a, b) => a.t - b.t)
      events = events.filter(e => e.t > t)
      due.forEach(e => {
        if (!ended) e.fn()
      })
      if (!ended) frameId = requestAnimationFrame(frame)
    }

    finishRun = finish
    L.lamps(0)
    sync()
    L.arms(0)
    L.mist()
    at(0, () => {
      L.number('0', { heat: 0 })
      verdict.setAttribute('hidden-run', '')
    })
    FLOOD.forEach(([t, level]) => at(t, () => L.lamps(level)))
    for (let k = 0; k < 10; k++) step(k)
    if (strike) liftoff()
    else hold()
    const end = strike ? 5700 : 5400
    at(end, finish)
    skips.forEach(e => window.addEventListener(e, skip, { passive: true }))
    const guard = setTimeout(finish, end + 500)
    if (reduced()) finish()
    else frameId = requestAnimationFrame(frame)
    return {
      unmount() {
        ended = true
        clearTimeout(guard)
        cancelAnimationFrame(frameId)
        skips.forEach(e => window.removeEventListener(e, skip))
      }
    }
  }

  let finishRun = () => {}
  window.Show = { start, finish: () => finishRun() }

  const Live = (() => {
    const inputs = ['wheel', 'keydown', 'touchstart', 'click']
    let failed = false
    let quietAt = 0
    let waveAt = -Infinity
    let lastT = 0
    let lastY = 0

    const touch = () => {
      quietAt = now()
    }

    function pulse() {
      const L = window.Launch
      ;[[0, 0.4], [150, 0], [300, 0.4], [450, 1]].forEach(([t, v]) => setTimeout(() => L.lamps(v), t))
    }

    function act() {
      touch()
      if (failed) pulse()
      else {
        window.Launch.sweep()
        window.Launch.mist()
      }
    }

    function idle() {
      if (now() - quietAt >= 7000) act()
    }

    function scroll() {
      const t = now()
      const y = window.scrollY
      const speed = Math.min(5, Math.abs(y - lastY) / Math.max(1, t - lastT))
      lastT = t
      lastY = y
      touch()
      window.Launch.push(speed)
    }

    return {
      start(opts) {
        failed = opts.failed
        if (reduced()) return
        lastT = now()
        lastY = window.scrollY
        touch()
        window.addEventListener('scroll', scroll, { passive: true })
        inputs.forEach(e => window.addEventListener(e, touch, { passive: true }))
        setInterval(idle, 1000)
      },
      dive() {
        window.Launch.push(5)
      },
      burst() {
        const t = now()
        if (t - waveAt < 1500) return
        waveAt = t
        window.Launch.sweep()
      }
    }
  })()

  window.Live = Live
})()
});
