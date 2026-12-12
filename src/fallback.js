// Low-cost landscape for browsers with unavailable or lost WebGL contexts.
// Paths are periodic, measured in a 900-unit high viewport. The sky, distant
// cloud banks, railway and foreground travel at different apparent speeds.
(() => {
  'use strict';

  const period = 2304;
  const half = period / 2;
  let cached, grain, curtain;

  // A low-resolution strip keeps the moving northern lights soft without
  // requiring compositing filters or a gradient for every ray of the curtain.
  function northernSky(ctx, w, h, time, amount) {
    ctx.save();
    ctx.fillStyle = '#effbff';
    for (let i = 1; i < w * .14; i++) {
      const x = w * (i * .618034 % 1), y = h * .48 * (i * .493213 % 1);
      const r = i % 13 === 0 ? 2.1 : 1.1;
      ctx.globalAlpha = amount * (.57 + .32 * Math.sin(time * .87 + 5.76 * i));
      ctx.fillRect(x, y, r, r);
      if (r > 2) {
        ctx.fillRect(x + .6, y - 3, .9, 8);
        ctx.fillRect(x - 2, y + .6, 6, .9);
      }
    }
    if (!curtain) {
      const tile = document.createElement('canvas');
      tile.width = 320;
      tile.height = 128;
      const g = tile.getContext('2d');
      const band = g.createLinearGradient(0, -1, 0, 0);
      band.addColorStop(0, '#7d66ff00');
      band.addColorStop(.43, '#428eed50');
      band.addColorStop(.79, '#37edd9a4');
      band.addColorStop(.9, '#81ffcbcf');
      band.addColorStop(1, '#38cdff00');
      curtain = {tile, g, band};
    }
    const {tile, g, band} = curtain;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, tile.width, tile.height);
    g.fillStyle = band;
    const t = time * .21;
    for (let x = 0; x < tile.width; x++) {
      const u = x / tile.width;
      const a = u * 8.2 - t + .57 * Math.sin(14 * u + t);
      const bottom = 67 + 18 * Math.sin(a) + 9 * Math.cos(2.2 * a - t)
        + 3 * Math.sin(27 * u + 1.2 * Math.cos(4 * a));
      const length = 71 + 17 * Math.sin(3 * a + t) + 6 * Math.sin(x * 2.12 + t);
      g.setTransform(1, 0, 0, length, x, bottom);
      g.globalAlpha = .54 + .2 * Math.sin(2 * a) + .08 * Math.cos(x * 1.61 + t + 1.3 * Math.cos(x));
      g.fillRect(0, -1, 1, 1);
    }
    ctx.globalAlpha = .87 * amount;
    ctx.globalCompositeOperation = 'screen';
    ctx.drawImage(tile, 0, 0, w, h * .48);
    ctx.restore();
  }

  function halo(ctx, x, y, r, color, alpha) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, color);
    glow.addColorStop(.4, color + '80');
    glow.addColorStop(1, color + '00');
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = glow;
    ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
    ctx.restore();
  }

  function sunlight(ctx, scene) {
    const {sunX: x, discY: y, discRadius: r, colors: c, weights, height, time} = scene;
    const [spring,summer,autumn,winter] = weights;
    ctx.save();
    ctx.translate(x, y);
    if (summer) {
      ctx.globalAlpha = summer;
      const reach = height * .62;
      const beam = ctx.createRadialGradient(0, 0, r, 0, 0, reach);
      beam.addColorStop(0, '#fffdeb56');
      beam.addColorStop(.47, '#fffdeb14');
      beam.addColorStop(1, '#fffdeb00');
      ctx.fillStyle = beam;
      ctx.rotate(.14 * Math.sin(time * .29));
      for (let i = 0; i < 19; i++) {
        ctx.rotate(.33 + .06 * Math.sin(i * 2.1));
        const radius = reach * (.015 + (i % 4) * .023);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(-radius, reach);
        ctx.lineTo(radius, reach);
        ctx.fill();
      }
    }
    ctx.restore();
    if (winter) halo(ctx, x, y, r * 6.4, '#9acbff', .39 * winter);
    if (spring) halo(ctx, x, y, r * 6.4, '#ffb087', .72 * spring);
    if (summer+autumn) halo(ctx, x, y, r * 6.4, c[2], .72 * (summer+autumn));
    halo(ctx, x, y, r * 2.7, c[3], .44);
    ctx.fillStyle = c[3];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  function grainTexture(ctx) {
    if (grain) return grain;
    const tile = document.createElement('canvas');
    tile.width = tile.height = 128;
    const g = tile.getContext('2d');
    const pixels = g.createImageData(128, 128);
    let seed = 393;
    for (let i = 0; i < pixels.data.length; i += 4) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = seed >>> 24;
      pixels.data[i + 3] = 255;
    }
    g.putImageData(pixels, 0, 0);
    return grain = ctx.createPattern(tile, 'repeat');
  }

  // Build each continuous path once. Independent displacements along x and y
  // let the sunlit rims curl back on themselves as detail is turned up.
  function makeBank(seed, roughness, detail, distant = false) {
    function random() {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      return seed / 2147483648 - 1;
    }
    const count = period / 2;
    const x = new Float32Array(count);
    const y = new Float32Array(count);
    for (let octave = 0; octave < 9; octave++) {
      const n = 4 << octave;
      const amp = roughness * Math.pow(0.64, octave) *
        Math.min(1, Math.max(0, detail + 1 - octave));
      if (amp <= 0) break;
      const a = Float32Array.from({ length: n }, random);
      const b = Float32Array.from({ length: n }, random);
      for (let i = 0; i < count; i++) {
        const t = i * n / count;
        const j = t | 0, next = (j + 1) % n, u = t - j;
        const f = u * u * (3 - 2 * u);
        x[i] += (a[j] + (a[next] - a[j]) * f) * amp * (octave < 3 ? 0.52 : 1.28);
        const h = b[j] + (b[next] - b[j]) * f;
        y[i] += (h + (h * h - 0.33) * 0.37) * amp;
      }
    }
    const p = new Path2D();
    const start = x[0] - half;
    p.moveTo(start, 12000);
    for (let i = 0; i <= count; i++) {
      const j = i % count, d = i * 2 - half;
      let h = y[j];
      if (distant) {
        // Leave a valley of clear sky around the sun, with two tall,
        // differently shaped cumulus towers framing the light.
        const rise = 1 - Math.exp(-d * d / 161000);
        h = h * (0.28 + rise * 0.92) - rise * 252
          - 152 * Math.exp(-Math.pow((d + 409) / 107, 2))
          - 119 * Math.exp(-Math.pow((d - 492) / 142, 2));
      }
      p.lineTo(d + x[j] + (i === count ? 1 : 0), h);
    }
    p.lineTo(start + period, 12000);
    p.closePath();
    return p;
  }

  function paths(detail) {
    if (!cached || cached.detail !== detail) {
      cached = {
        detail,
        high: makeBank(1137, 129, detail, true),
        lit: makeBank(2098, 94, detail, true),
        amber: makeBank(6357, 98, detail, true),
        dusk: makeBank(554, 94, detail, true),
        far: makeBank(876, 75, detail),
        low: makeBank(286, 59, detail),
        mist: makeBank(23, 61, detail),
        near: makeBank(1479, 85, detail),
        shade: makeBank(8743, 75, detail),
        deep: makeBank(673, 86, detail)
      };
    }
    return cached;
  }

  window.drawCloudFallback = function drawCloudFallback(ctx, scene) {
    const { width: w, height, sunX: sx, discY, discRadius, railY: track,
      weights, travel, drift, time, colors: c, params } = scene;
    const [spring,summer,autumn,winter] = weights;
    const shapes = paths(params.detail);
    const intensity = params.clouds;
    ctx.save();

    function vertical(top, bottom, ...stops) {
      const gradient = ctx.createLinearGradient(0, top, 0, bottom);
      stops.forEach((color, i) => gradient.addColorStop(i / (stops.length - 1), color));
      return gradient;
    }
    function bank(path, anchor, y, amplitude, fill, breadth = 1) {
      ctx.save();
      ctx.fillStyle = fill;
      ctx.translate(0, y);
      ctx.scale(breadth, amplitude);
      anchor /= breadth;
      let offset = anchor - Math.floor((anchor + half + 180) / period) * period;
      ctx.translate(offset, 0);
      for (; offset < w / breadth + half + 160; offset += period) {
        ctx.fill(path);
        ctx.translate(period, 0);
      }
      ctx.restore();
    }

    ctx.fillStyle = vertical(0, Math.max(discY * 2, track * .89), c[0], c[1], c[2]);
    ctx.fillRect(0, 0, w, height);
    if (winter) northernSky(ctx, w, height, time, winter);
    sunlight(ctx, scene);
    const shift = travel * 0.016 + drift * 0.34;
    const center = sx - 42 * Math.sin(shift / 42);
    const altitude = .42*spring + .36*summer + .39*autumn + .48*winter;
    const level = Math.max(discY + discRadius + 23, track + height * (altitude - .716));
    const rise = (.22 + .78 * intensity) * (.60*spring + .9*summer + .76*autumn + .43*winter)
      * height / 900;
    const breadth = Math.min(1, Math.max(.64, w / 1100)) * (1 - .16*summer + .24*winter);
    bank(shapes.high, center, level, rise, c[4], breadth);
    bank(shapes.high, center - 11, level + 18, rise, c[5], breadth);
    bank(shapes.lit, center + 44, level + 69, rise, c[4], breadth);
    bank(shapes.lit, center + 25, level + 79, rise, c[5], breadth);
    bank(shapes.lit, center + 24, level + 121, rise, c[6], breadth);
    bank(shapes.amber, center - 73, level + 126, rise, c[5], breadth);
    bank(shapes.amber, center - 71, level + 161, rise, c[7], breadth);
    bank(shapes.amber, center - 46, level + 193, rise, c[8], breadth);

    const motion = travel * 0.14 + drift;
    bank(shapes.dusk, center + 46, level + 82, rise * .61, c[6], breadth);
    const shadow = vertical(-370, 256, c[6], c[7], c[8]);
    bank(shapes.dusk, center + 33, level + 132, rise * .61, shadow, breadth);
    bank(shapes.far, -motion * 0.54, track - 68, intensity, c[6]);
    bank(shapes.far, -motion * 0.54 + 18, track - 43, intensity, c[5]);
    bank(shapes.low, -motion, track + 2, intensity, c[4]);
    bank(shapes.mist, -motion * 1.5, track + 48, intensity, vertical(-125, 180, c[5], c[9], c[10]));
    halo(ctx, sx, discY, discRadius * 5.7, c[2], .18 - .06*winter);
    ctx.drawImage(scene.railCanvas, 0, 0, w, height);

    const near = -(travel * 1.18 + drift * 1.4);
    const lift = Math.min(1.12, intensity);
    bank(shapes.near, near, track + 119, lift, c[4]);
    bank(shapes.near, near + 11, track + 141, lift, c[5]);
    bank(shapes.shade, near * 1.06, track + 168, lift, c[9]);
    bank(shapes.deep, near * 1.19, track + 210, lift, c[10]);
    bank(shapes.deep, near * 1.19 + 43, track + 264, lift, c[11]);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = grainTexture(ctx);
    ctx.globalAlpha = scene.grain * .054;
    ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
    ctx.restore();
  };
})();
