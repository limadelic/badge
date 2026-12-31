themePart(["pro"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
window.Rocket2 = {
  make({ scale = 1 } = {}) {
    const cache = {};
    const bwOf = h => h / 8;
    const noise = (t, k) => 0.6 * Math.sin(t * 0.011 + k * 1.7) + 0.4 * Math.sin(t * 0.0237 + k * 0.9 + 1.3);
    const canvasOf = (w, h) => {
      const c = document.createElement('canvas');
      c.width = Math.ceil(w * scale);
      c.height = Math.ceil(h * scale);
      return c;
    };
    const shade = red => (red
      ? [[0, '#8A1C1C'], [0.5, '#5A1010'], [1, '#2A0606']]
      : [[0, '#F4F8FF'], [0.5, '#C9D2E0'], [1, '#4A5366']]);

    function fin(g, bw, h, side, k, color) {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(side * bw / 2, -0.3 * h);
      g.lineTo(side * bw * k, 0);
      g.lineTo(side * bw / 2, 0);
      g.closePath();
      g.fill();
    }

    function bodySprite(h, red) {
      const key = ['body', h, red].join('|');
      if (cache[key]) return cache[key];
      const bw = bwOf(h), W = bw * 2.6, H = h * 1.1;
      const c = canvasOf(W, H), g = c.getContext('2d');
      g.scale(scale, scale);
      g.translate(W / 2, h);
      const grad = g.createLinearGradient(-bw / 2, 0, bw / 2, 0);
      shade(red).forEach(([o, col]) => grad.addColorStop(o, col));
      const finColor = red ? '#6A1010' : '#8A94A8';
      [-1, 1].forEach(side => fin(g, bw, h, side, 0.7, red ? '#3E0A0A' : '#5C6578'));
      [-1, 1].forEach(side => fin(g, bw, h, side, 0.923, finColor));
      g.fillStyle = grad;
      g.fillRect(-bw / 2, -0.85 * h, bw, 0.85 * h);
      g.beginPath();
      g.moveTo(-bw / 2, -0.85 * h);
      g.lineTo(bw / 2, -0.85 * h);
      g.quadraticCurveTo(bw / 2, -0.97 * h, 0, -h);
      g.quadraticCurveTo(-bw / 2, -0.97 * h, -bw / 2, -0.85 * h);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.7)';
      g.beginPath();
      g.ellipse(-bw * 0.18, -0.92 * h, bw * 0.08, h * 0.015, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = red ? '#2A0808' : '#1A1E28';
      g.fillRect(-bw / 2, -0.52 * h, bw, 0.03 * h);
      for (let i = 0; i < 8; i++) {
        g.fillStyle = i % 2 ? '#111111' : '#F2F2F2';
        g.fillRect(-bw / 2 + i * bw / 8, -0.62 * h, bw / 8, 0.035 * h);
      }
      g.strokeStyle = 'rgba(0,0,0,0.22)';
      g.lineWidth = 0.6;
      [-0.22, 0.25].forEach(k => {
        g.beginPath();
        g.moveTo(k * bw, -0.85 * h);
        g.lineTo(k * bw, -0.04 * h);
        g.stroke();
      });
      g.beginPath();
      g.moveTo(-bw / 2, -0.25 * h);
      g.lineTo(bw / 2, -0.25 * h);
      g.stroke();
      g.fillStyle = 'rgba(255,255,255,0.6)';
      for (let i = 0; i < 14; i++) {
        g.fillRect(bw * ((i * 0.618) % 1 - 0.5), -(0.72 + 0.1 * ((i * 0.382) % 1)) * h, 1.2, 1.2);
      }
      g.fillStyle = 'rgba(230,240,255,0.08)';
      for (let k = 0; k < 3; k++) {
        g.beginPath();
        g.ellipse(0, -0.74 * h, bw * (0.6 + 0.2 * k), 0.012 * h, 0, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = red ? '#3A0A0A' : '#2A2F3A';
      for (let k = 0; k < 5; k++) g.fillRect(bw * (-0.32 + 0.16 * k) - bw * 0.05, 0, bw * 0.1, 0.04 * h);
      return cache[key] = { c, W, H };
    }

    function flameSprite(h, red) {
      const key = ['flame', h, red].join('|');
      if (cache[key]) return cache[key];
      const w = bwOf(h) * 0.2, H = h * 1.5;
      const c = canvasOf(w, H), g = c.getContext('2d');
      g.scale(scale, scale);
      const v = g.createLinearGradient(0, 0, 0, H);
      (red
        ? [[0, '#FF6A4A'], [0.4, '#B81E1E'], [0.8, '#5A0808'], [1, 'rgba(90,8,8,0)']]
        : [[0, '#FFE27A'], [0.35, '#FF9A2E'], [0.7, '#FF3A1A'], [1, 'rgba(255,40,20,0)']]
      ).forEach(([o, col]) => v.addColorStop(o, col));
      g.fillStyle = v;
      g.fillRect(0, 0, w, H);
      g.globalCompositeOperation = 'destination-in';
      const side = g.createLinearGradient(0, 0, w, 0);
      side.addColorStop(0, 'rgba(0,0,0,0)');
      side.addColorStop(0.5, 'rgba(0,0,0,1)');
      side.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = side;
      g.fillRect(0, 0, w, H);
      return cache[key] = { c, w, H };
    }

    function coreSprite(h) {
      const key = ['core', h].join('|');
      if (cache[key]) return cache[key];
      const w = bwOf(h) * 0.14, H = 24;
      const c = canvasOf(w, H), g = c.getContext('2d');
      g.scale(scale, scale);
      const v = g.createLinearGradient(0, 0, 0, H);
      v.addColorStop(0, '#FFFFFF');
      v.addColorStop(0.6, '#FFF6EE');
      v.addColorStop(1, 'rgba(255,246,238,0)');
      g.fillStyle = v;
      g.fillRect(0, 0, w, H);
      return cache[key] = { c, w, H };
    }

    function shock(ctx, h, red, nx, L, t) {
      const d = bwOf(h) * 0.05;
      ctx.fillStyle = red ? 'rgba(255,90,80,0.8)' : 'rgba(150,210,255,0.85)';
      for (let j = 0; j < 3; j++) {
        const y = Math.min(L, 6 + j * 7 + 2 * noise(t, j));
        ctx.beginPath();
        ctx.moveTo(nx, y - d);
        ctx.lineTo(nx + d * 0.6, y);
        ctx.lineTo(nx, y + d);
        ctx.lineTo(nx - d * 0.6, y);
        ctx.closePath();
        ctx.fill();
      }
    }

    function draw(ctx, x, y, h, o) {
      const t = o.t || 0, fire = o.fire || 0, bw = bwOf(h);
      const B = bodySprite(h, o.red);
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate((o.lean || 0) * Math.PI / 180);
      const burning = fire > 0 ? Math.min(5, o.engines || 0) : 0;
      ctx.globalCompositeOperation = 'lighter';
      for (let k = 0; k < burning; k++) {
        const nx = bw * (-0.32 + 0.16 * k);
        const L = fire * h * 1.5 * (1 + 0.05 * noise(t, k));
        const fw = bw * 0.2 * (1 + 0.08 * noise(t * 1.3, k + 3));
        ctx.drawImage(flameSprite(h, o.red).c, nx - fw / 2, 0, fw, L);
        ctx.drawImage(coreSprite(h).c, nx - fw / 2, 0, fw, Math.min(24, L));
        shock(ctx, h, o.red, nx, L, t);
      }
      ctx.globalCompositeOperation = 'source-over';
      ctx.drawImage(B.c, -B.W / 2, -h, B.W, B.H);
      ctx.restore();
    }

    return { draw };
  },
};

});
