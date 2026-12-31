themePart(["pro"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
(function () {
  const TOWER = 0.45
  const LAMP_X = 0.8
  const LAMP_Y = -0.95
  const WHITE_RGB = '255,244,214'
  const RED_RGB = '255,59,48'
  const LIGHT = {
    1: { rgb: '143,227,255', r: 0.05, a: 0.6 },
    2: { rgb: '255,226,176', r: 0.14, a: 1 },
    3: { rgb: '255,59,48', r: 0.06, a: 0.9 }
  }

  function canvas(w, hh) {
    const c = document.createElement('canvas')
    c.width = Math.ceil(w)
    c.height = Math.ceil(hh)
    return c
  }

  function sprite(w, hh, ox, oy, draw) {
    const c = canvas(w, hh)
    const g = c.getContext('2d')
    g.translate(ox, oy)
    draw(g)
    return { c, ox, oy }
  }

  function blit(ctx, s, foot, alpha) {
    ctx.globalAlpha = alpha
    ctx.drawImage(s.c, foot.x - s.ox, foot.y - s.oy)
    ctx.globalAlpha = 1
  }

  function rgba(rgb, a) {
    return 'rgba(' + rgb + ',' + a + ')'
  }

  function palette(red) {
    return red
      ? { hi: '#ffd6d1', mid: '#d9746c', lo: '#6a2420', dark: '#3a0f0c', edge: '#FF3B30', steel: '#8a4a44' }
      : { hi: '#f6f8fa', mid: '#cfd6dd', lo: '#4a5159', dark: '#22262b', edge: '#ffffff', steel: '#7d8792' }
  }

  function line(g, x0, y0, x1, y1) {
    g.beginPath()
    g.moveTo(x0, y0)
    g.lineTo(x1, y1)
    g.stroke()
  }

  function bellX(i, h) {
    return (i - 4.5) * 0.012 * h
  }

  function bells(foot, h) {
    const out = []
    for (let i = 0; i < 10; i++) out.push({ x: foot.x + bellX(i, h), y: foot.y })
    return out
  }

  function fin(g, h, side, dy, color) {
    const r = 0.05 * h, base = -0.06 * h - dy
    g.fillStyle = color
    g.beginPath()
    g.moveTo(side * r * 0.8, base - 0.12 * h)
    g.lineTo(side * (r + 0.035 * h), base)
    g.lineTo(side * r * 0.8, base)
    g.closePath()
    g.fill()
  }

  function drawFins(g, h, p) {
    fin(g, h, -1, 0.03 * h, p.dark)
    fin(g, h, 1, 0.03 * h, p.dark)
    fin(g, h, -1, 0, p.lo)
    fin(g, h, 1, 0, p.lo)
  }

  function drawBells(g, h, p) {
    for (let i = 0; i < 10; i++) {
      const x = bellX(i, h)
      g.fillStyle = i % 2 ? p.lo : p.mid
      g.beginPath()
      g.moveTo(x - 0.004 * h, -0.06 * h)
      g.lineTo(x + 0.004 * h, -0.06 * h)
      g.lineTo(x + 0.008 * h, 0)
      g.lineTo(x - 0.008 * h, 0)
      g.closePath()
      g.fill()
    }
  }

  function hullPath(g, h) {
    const r = 0.05 * h, s = 0.0475 * h
    g.beginPath()
    g.moveTo(-r, -0.06 * h)
    g.lineTo(-r, -0.63 * h)
    g.lineTo(-s, -0.63 * h)
    g.lineTo(-s, -0.86 * h)
    g.bezierCurveTo(-s, -0.95 * h, -0.25 * s, -0.99 * h, 0, -h)
    g.bezierCurveTo(0.25 * s, -0.99 * h, s, -0.95 * h, s, -0.86 * h)
    g.lineTo(s, -0.63 * h)
    g.lineTo(r, -0.63 * h)
    g.lineTo(r, -0.06 * h)
    g.closePath()
  }

  function shade(g, h, p) {
    const r = 0.05 * h
    const s = g.createLinearGradient(-r, 0, r, 0)
    s.addColorStop(0, p.lo)
    s.addColorStop(0.3, p.mid)
    s.addColorStop(0.42, p.hi)
    s.addColorStop(0.6, p.mid)
    s.addColorStop(1, p.dark)
    return s
  }

  function details(g, h) {
    const r = 0.05 * h
    g.strokeStyle = 'rgba(0,0,0,0.3)'
    g.lineWidth = 0.004 * h
    ;[-0.2, -0.36, -0.5].forEach(f => line(g, -r, f * h, r, f * h))
    line(g, 0.3 * r, -0.06 * h, 0.3 * r, -0.6 * h)
    g.fillStyle = 'rgba(255,255,255,0.18)'
    g.fillRect(-r, -0.42 * h, 2 * r, 0.02 * h)
    g.fillRect(-0.045 * h, -0.78 * h, 0.09 * h, 0.015 * h)
  }

  function rims(g, h, p) {
    const r = 0.05 * h
    g.save()
    g.strokeStyle = p.edge
    g.globalAlpha = 0.6
    g.lineWidth = 0.008 * h
    line(g, -r + 0.004 * h, -0.06 * h, -r + 0.004 * h, -0.63 * h)
    line(g, r - 0.004 * h, -0.06 * h, r - 0.004 * h, -0.63 * h)
    g.restore()
  }

  function ring(g, h, p) {
    const r = 0.05 * h
    g.fillStyle = p.dark
    g.fillRect(-1.04 * r, -0.645 * h, 2.08 * r, 0.03 * h)
  }

  function bodySprite(h, red) {
    const p = palette(red)
    return sprite(0.3 * h, 1.04 * h, 0.15 * h, 1.02 * h, g => {
      drawFins(g, h, p)
      drawBells(g, h, p)
      hullPath(g, h)
      g.fillStyle = shade(g, h, p)
      g.fill()
      ring(g, h, p)
      details(g, h)
      rims(g, h, p)
    })
  }

  function table(g, h) {
    const grad = g.createLinearGradient(0, 0, 0, 0.1 * h)
    grad.addColorStop(0, '#9b9e9b')
    grad.addColorStop(1, '#5d605e')
    g.fillStyle = grad
    g.fillRect(-0.6 * h, 0, 1.2 * h, 0.1 * h)
    g.fillStyle = '#1c1d1f'
    g.fillRect(-0.25 * h, 0, 0.5 * h, 0.05 * h)
  }

  function tower(g, h, p) {
    const x = TOWER * h, w = 0.06 * h, n = 14, step = 1.08 * h / n
    g.strokeStyle = p.steel
    g.lineWidth = 0.01 * h
    line(g, x - w, 0, x - w, -1.08 * h)
    line(g, x + w, 0, x + w, -1.08 * h)
    for (let k = 0; k < n; k++) {
      const y0 = -k * step, y1 = -(k + 1) * step
      line(g, x - w, y0, x + w, y1)
      line(g, x + w, y0, x - w, y1)
      line(g, x - w, y1, x + w, y1)
    }
  }

  function housings(g, h, p) {
    ;[-1, 1].forEach(side => {
      const x = side * LAMP_X * h
      g.strokeStyle = p.steel
      g.lineWidth = 0.01 * h
      line(g, x, 0, x, LAMP_Y * h)
      g.fillStyle = p.hi
      g.fillRect(x - 0.03 * h, LAMP_Y * h - 0.02 * h, 0.06 * h, 0.035 * h)
    })
  }

  function sceneSprite(h, red) {
    const p = palette(red)
    return sprite(2.4 * h, 1.4 * h, 1.2 * h, 1.2 * h, g => {
      table(g, h)
      tower(g, h, p)
      housings(g, h, p)
    })
  }

  function cone(g, h, lx, ly, rgb) {
    const cx = 0, cy = -0.5 * h
    const dx = cx - lx, dy = cy - ly, len = Math.hypot(dx, dy)
    const nx = -dy / len * 0.45 * h, ny = dx / len * 0.45 * h
    const grad = g.createLinearGradient(lx, ly, cx, cy)
    grad.addColorStop(0, rgba(rgb, 0.35))
    grad.addColorStop(1, rgba(rgb, 0.05))
    g.fillStyle = grad
    g.beginPath()
    g.moveTo(lx, ly)
    g.lineTo(cx + nx, cy + ny)
    g.lineTo(cx - nx, cy - ny)
    g.closePath()
    g.fill()
  }

  function conesSprite(h, red) {
    const rgb = red ? RED_RGB : WHITE_RGB
    return sprite(2.4 * h, 1.4 * h, 1.2 * h, 1.2 * h, g => {
      g.filter = 'blur(' + (0.02 * h).toFixed(1) + 'px)'
      ;[-1, 1].forEach(side => {
        cone(g, h, side * LAMP_X * h, LAMP_Y * h, rgb)
        spot(g, { x: side * LAMP_X * h, y: LAMP_Y * h }, h, { rgb, r: 0.08, a: 0.8 })
      })
    })
  }

  function fire(ctx, x, y, w, hh, amount) {
    if (!amount) return
    const g = ctx.createLinearGradient(0, y + hh, 0, y)
    g.addColorStop(0, rgba('255,140,40', 0.5 * amount))
    g.addColorStop(1, rgba('255,140,40', 0))
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.fillStyle = g
    ctx.fillRect(x, y, w, hh)
    ctx.restore()
  }

  function arms(ctx, foot, h, state) {
    const p = palette(state.red)
    const ax = foot.x + TOWER * h - 0.06 * h
    const L = ax - (foot.x + 0.08 * h)
    ctx.strokeStyle = p.steel
    ctx.lineWidth = 0.012 * h
    ;[0.25, 0.5, 0.75].forEach(f => {
      const y = foot.y - f * h, a = 0.6 * state.arms
      ctx.beginPath()
      ctx.moveTo(ax, y)
      ctx.lineTo(ax - L * Math.cos(a), y - L * Math.sin(a))
      ctx.stroke()
    })
  }

  function lamps(ctx, foot, h, state) {
    const on = Math.floor(state.t / 500) % 2 ? 1 : 0.15
    ctx.fillStyle = '#FF3B30'
    ctx.globalAlpha = on
    ;[-0.06, 0.06].forEach(d => {
      ctx.beginPath()
      ctx.arc(foot.x + TOWER * h + d * h, foot.y - 1.08 * h, 0.012 * h, 0, 2 * Math.PI)
      ctx.fill()
    })
    ctx.globalAlpha = 1
  }

  function drawPad(ctx, foot, h, state, s) {
    blit(ctx, s.scene, foot, 1)
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    blit(ctx, s.cones, foot, state.lamps)
    ctx.restore()
    fire(ctx, foot.x + TOWER * h - 0.07 * h, foot.y - 1.08 * h, 0.14 * h, 1.08 * h, state.fire)
    arms(ctx, foot, h, state)
    lamps(ctx, foot, h, state)
  }

  function drawBody(ctx, foot, h, state, s) {
    blit(ctx, s.body, foot, 1)
    fire(ctx, foot.x - 0.06 * h, foot.y - 0.9 * h, 0.12 * h, 0.9 * h, state.fire)
  }

  function spot(ctx, b, h, L) {
    const R = L.r * h, g = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, R)
    g.addColorStop(0, rgba(L.rgb, L.a))
    g.addColorStop(1, rgba(L.rgb, 0))
    ctx.fillStyle = g
    ctx.fillRect(b.x - R, b.y - R, 2 * R, 2 * R)
  }

  function glow(ctx, foot, h, state) {
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    bells(foot, h).forEach((b, i) => {
      const L = LIGHT[state.engines[i]]
      if (L) spot(ctx, b, h, L)
    })
    ctx.restore()
  }

  function make() {
    const cache = {}
    function get(h, red) {
      const k = h + (red ? 'r' : 'w')
      if (!cache[k]) {
        cache[k] = { body: bodySprite(h, red), scene: sceneSprite(h, red), cones: conesSprite(h, red) }
      }
      return cache[k]
    }
    return {
      pad: (ctx, foot, h, state) => drawPad(ctx, foot, h, state, get(h, state.red)),
      body: (ctx, foot, h, state) => drawBody(ctx, foot, h, state, get(h, state.red)),
      bells,
      glow
    }
  }

  window.Rocket = { make }
})()
});
