themePart(["pro"], function (window, document, requestAnimationFrame, cancelAnimationFrame, setTimeout, clearTimeout, setInterval, clearInterval, addEventListener, removeEventListener, matchMedia, IntersectionObserver, ResizeObserver, MutationObserver) {
window.Digits = (function () {
  var FACE = "'Helvetica Neue', 'Inter', Arial, sans-serif";
  var STEEL = '#1B2A3D';
  var COLD = [[0, '#FFFFFF'], [0.45, '#BFD6EA'], [0.55, '#5F7F9E'], [1, '#DCEBF7']];
  var HOT = [[0, '#FFFFFF'], [0.45, '#FFE28A'], [0.7, '#FF8A3D'], [1, '#FF8A3D']];
  var RED = [[0, '#FFD9D2'], [1, '#FF3B30']];
  var EDGE = [[0, 'rgba(255,255,255,0.95)'], [1, 'rgba(255,255,255,0)']];
  var measurer = canvas(1, 1).getContext('2d');
  var scratch = canvas(1, 1);
  var digitCache = {};
  var wordCache = {};

  function canvas(w, h) {
    var c = document.createElement('canvas');
    c.width = Math.ceil(w);
    c.height = Math.ceil(h);
    return c;
  }

  function pad(h) {
    return Math.ceil(0.6 * h);
  }

  function numberFont(h) {
    return '800 ' + h + 'px ' + FACE;
  }

  function cell(h) {
    measurer.font = numberFont(h);
    measurer.letterSpacing = '0px';
    return Math.max.apply(null, '0123456789'.split('').map(function (d) {
      return measurer.measureText(d).width;
    }));
  }

  function pitch(h) {
    return cell(h) - 0.03 * h;
  }

  function gradient(g, y, h, stops) {
    var grad = g.createLinearGradient(0, y, 0, y + h);
    stops.forEach(function (s) {
      grad.addColorStop(s[0], s[1]);
    });
    return grad;
  }

  function sprite(w, h, font, spacing, paint) {
    var c = canvas(w, h);
    var g = c.getContext('2d');
    g.font = font;
    g.letterSpacing = spacing;
    g.textBaseline = 'alphabetic';
    paint(g);
    return c;
  }

  function solid(color) {
    return function (g, x, y, ch) {
      g.fillStyle = color;
      g.fillText(ch, x, y);
    };
  }

  function face(h, stops) {
    return function (g, x, y, ch) {
      g.fillStyle = gradient(g, y, h, stops);
      g.fillText(ch, x, y);
      g.strokeStyle = gradient(g, y, 0.25 * h, EDGE);
      g.lineWidth = Math.max(1, 0.012 * h);
      g.strokeText(ch, x, y);
    };
  }

  function halo(color, blur) {
    return function (g, x, y, ch) {
      var off = g.canvas.width;
      g.shadowColor = color;
      g.shadowBlur = blur;
      g.shadowOffsetX = off;
      g.fillText(ch, x - off, y);
    };
  }

  function makeDigit(ch, h) {
    var p = pad(h);
    var w = cell(h) + 2 * p;
    var font = numberFont(h);
    function make(paint) {
      return sprite(w, h + 2 * p, font, '0px', function (g) {
        g.textAlign = 'center';
        g.textBaseline = 'top';
        paint(g, w / 2, p, ch);
      });
    }
    return {
      shade: make(halo('rgba(0,0,0,0.7)', 0.15 * h)),
      depth: make(solid(STEEL)),
      cold: make(face(h, COLD)),
      hot: make(face(h, HOT)),
      red: make(face(h, RED)),
      heat: make(halo('rgba(255,138,61,0.9)', 0.5 * h)),
      redGlow: make(halo('rgba(255,59,48,0.9)', 0.5 * h))
    };
  }

  function digitSet(ch, h) {
    var key = ch + '|' + h;
    if (!digitCache[key]) digitCache[key] = makeDigit(ch, h);
    return digitCache[key];
  }

  function makeWord(text, size, red) {
    var p = pad(size);
    var font = '700 ' + size + 'px ' + FACE;
    var spacing = 0.22 * size + 'px';
    measurer.font = font;
    measurer.letterSpacing = spacing;
    var w = measurer.measureText(text).width + 2 * p;
    var h = 1.3 * size + 2 * p;
    function make(paint) {
      return sprite(w, h, font, spacing, function (g) {
        paint(g, p, p + size, text);
      });
    }
    return {
      w: Math.ceil(w),
      h: Math.ceil(h),
      glow: make(halo(red ? 'rgba(255,59,48,0.9)' : '#8FE3FF', 0.5 * size)),
      front: make(solid(red ? '#FF6B5E' : '#FFFFFF'))
    };
  }

  function wordSet(text, size, red) {
    var key = text + '|' + size + '|' + red;
    if (!wordCache[key]) wordCache[key] = makeWord(text, size, red);
    return wordCache[key];
  }

  function put(g, img, x, y, alpha) {
    g.globalAlpha = alpha;
    g.drawImage(img, x, y);
    g.globalAlpha = 1;
  }

  function stage(w, h) {
    if (scratch.width !== Math.ceil(w) || scratch.height !== Math.ceil(h)) {
      scratch.width = Math.ceil(w);
      scratch.height = Math.ceil(h);
    }
    return scratch.getContext('2d');
  }

  function band(g, r, h, sweep) {
    var half = 0.4 * h;
    var x = r.x + sweep * r.w;
    var grad = g.createLinearGradient(x - half, 0, x + half, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.85)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    g.globalCompositeOperation = 'source-atop';
    g.fillStyle = grad;
    g.fillRect(r.x, r.y, r.w, r.h);
    g.globalCompositeOperation = 'source-over';
  }

  function compose(ctx, r, h, state, paint) {
    if (state.sweep < 0) {
      paint(ctx);
      return;
    }
    var g = stage(r.w, r.h);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, r.w, r.h);
    g.setTransform(1, 0, 0, 1, -r.x, -r.y);
    paint(g);
    band(g, r, h, state.sweep);
    ctx.drawImage(scratch, r.x, r.y);
  }

  function drawBehind(ctx, set, x, y, h, state) {
    var p = pad(h);
    var d = 0.03 * h;
    put(ctx, set.shade, x - p, y - p, 1);
    put(ctx, set.depth, x - p + d, y - p + d, 1);
    if (state.red) {
      put(ctx, set.redGlow, x - p, y - p, state.power);
    } else {
      put(ctx, set.heat, x - p, y - p, state.heat);
    }
  }

  function drawFront(g, set, x, y, h, state) {
    var p = pad(h);
    if (state.red) {
      put(g, set.red, x - p, y - p, 1);
    } else {
      put(g, set.cold, x - p, y - p, 1);
      put(g, set.hot, x - p, y - p, state.heat);
    }
  }

  function width(text, h) {
    var n = text.length;
    return n ? (n - 1) * pitch(h) + cell(h) + 0.03 * h : 0;
  }

  function number(ctx, text, box, state) {
    var h = box.h;
    var p = pad(h);
    var step = pitch(h);
    var sets = text.split('').map(function (ch) {
      return digitSet(ch, h);
    });
    var r = { x: box.x - p, y: box.y - p, w: width(text, h) + 2 * p, h: h + 2 * p };
    sets.forEach(function (set, i) {
      drawBehind(ctx, set, box.x + i * step, box.y, h, state);
    });
    compose(ctx, r, h, state, function (g) {
      sets.forEach(function (set, i) {
        drawFront(g, set, box.x + i * step, box.y, h, state);
      });
    });
  }

  function word(ctx, text, x, y, size, state) {
    var set = wordSet(text, size, state.red);
    var p = pad(size);
    var r = { x: x - p, y: y - size - p, w: set.w, h: set.h };
    put(ctx, set.glow, r.x, r.y, state.power);
    compose(ctx, r, size, state, function (g) {
      put(g, set.front, r.x, r.y, 1);
    });
  }

  return {
    make: function () {
      return { number: number, word: word, width: width };
    }
  };
})();
});
