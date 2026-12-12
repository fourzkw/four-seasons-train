/* Side elevation, in logical scene pixels. The rail surface is local y = 0.
   All motion depends on the supplied distance and clock, so pausing is exact. */
(() => {
  'use strict';

  const TAU = Math.PI * 2;
  const SPAN = 256;
  const gap = 16;
  const pier = new Path2D(
    'M-47 9 Q-5 11 -4 35 L4 35 Q5 11 47 9Z ' +
    'M-7 1 L-5 -46 L-6 -54 L-4 -56 L-3 -60 L3 -60 L4 -56 L6 -54 L5 -46 L7 1Z ' +
    'M-8 -53h16v3h-16Z M-9 -5h18v7h-18Z'
  );
  const suspension = new Path2D();
  suspension.moveTo(0, -54);
  suspension.quadraticCurveTo(SPAN / 2, 24, SPAN, -54);
  const hangers = new Path2D();
  for (let x = gap; x < SPAN; x += gap) {
    const u = x / SPAN;
    hangers.rect(x - 0.85, -54 + 156 * u * (1 - u), 1.7, 55 - 156 * u * (1 - u));
  }

  function bridge(g, width, depth, distance, colors) {
    const offset = ((distance + 69) % SPAN + SPAN) % SPAN;
    g.fillStyle = g.strokeStyle = colors.ink;
    g.fillRect(-1, 0, width + 2, 10);
    g.fillStyle = colors.edge;
    g.fillRect(-1, 0, width + 2, 1.3);
    g.fillStyle = colors.ink;
    g.lineWidth = 3.7;
    g.save();
    g.translate(-offset, 0);
    for (let x = -offset; x < width + 48; x += SPAN) {
      g.fill(hangers);
      g.stroke(suspension);
      g.fill(pier);
      g.fillRect(-4, 26, 8, Math.max(9, depth - 25));
      g.fillStyle = colors.edge;
      g.fillRect(3.1, -49, 1.5, 40);
      g.fillRect(-3, -60, 6, 1.3);
      g.fillRect(2.5, 30, 1.5, Math.max(4, depth - 29));
      g.fillStyle = colors.ink;
      g.translate(SPAN, 0);
    }
    g.restore();
  }

  // Periodic value noise moves with the steam. The centerline and two edges
  // use distinct spatial frequencies, giving the plume an irregular contour.
  const field = new Float32Array(1024);
  let seed = 19327;
  for (let i = 0; i < field.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    field[i] = seed / 2147483648 - 1;
  }
  function noise(x) {
    const i = Math.floor(x), t = x - i;
    return field[i & 1023] * (1 - t * t * (3 - 2 * t)) +
           field[(i + 1) & 1023] * t * t * (3 - 2 * t);
  }

  const N = 268;
  const x = new Float32Array(N), top = new Float32Array(N), base = new Float32Array(N);
  function steam(g, time, distance, wind, colors) {
    const length = 356 + 164 * wind;
    const height = 99 - 17 * wind;
    const flow = distance * 0.00145 + time * (0.075 + 0.05 * wind);
    for (let i = 0; i < N; i++) {
      const u = i / (N - 1);
      const a = u - flow;
      const start = Math.min(1, u * 14);
      const end = 1 - u;
      const curl = 0.45 * noise(31 * a + 9) + 0.45 * noise(83 * a + 33) + 0.3 * noise(178 * a);
      const dy = 7 * noise(6 * a) + 4 * noise(19 * a + 61) + (8 * u + 2) * curl;
      const billow = 1 + 0.34 * noise(18 * a + 49) + 0.15 * noise(83 * a - 37);
      const r = (3.8 + 9.2 * start) * end * end * billow;
      x[i] = -20 - length * u * (0.54 + 0.46 * u) + start * curl * 7;
      const mid = -46 - height * (0.38 * Math.sqrt(u) + 0.62 * (1 - end * end))
        + start * dy + u * (9 * noise(u * 2.7 - time * 0.17) + 6 * noise(12 * a + 270));
      top[i] = mid - r * (1 + 0.23 * noise(69 * a) + 0.16 * noise(135 * a + 31));
      base[i] = mid + r * (1 + 0.26 * noise(54 * a + 133) + 0.14 * noise(171 * a));
    }
    g.save();
    // The shaded underside and loose eddies separate the white trail from clouds.
    const alpha = g.globalAlpha;
    g.globalAlpha = alpha * 0.8;
    g.beginPath();
    g.moveTo(x[0], top[0]);
    for (let i = 1; i < N; i++) g.lineTo(x[i], top[i]);
    for (let i = N - 1; i >= 0; i--) g.lineTo(x[i], base[i]);
    g.fillStyle = colors.steamShadow;
    g.fill();
    g.globalAlpha = alpha * 0.95;
    g.beginPath();
    g.moveTo(x[0], top[0]);
    for (let i = 1; i < N; i++) g.lineTo(x[i], top[i]);
    for (let i = N - 1; i >= 0; i--) {
      const fraction = 0.76 + 0.14 * noise(49 * (i / (N - 1) - flow));
      g.lineTo(x[i], top[i] + (base[i] - top[i]) * fraction);
    }
    g.fillStyle = colors.steam;
    g.fill();
    g.beginPath();
    for (let n = 0; n < 49; n++) {
      const u = flow + n / 49 - Math.floor(flow + n / 49);
      const i = Math.floor(u * (N - 1));
      const salt = Math.floor((n + 49 * flow) / 49) * 49 - n;
      const size = Math.min(1, u * 16) * (1 - u);
      const r = (2.2 + noise(salt + 117) * 1.65) * size;
      const dx = x[i] + 6 * size * noise(salt + 535);
      const dy = (salt % 3 === 0 ? base[i] + 2 : top[i] - 2) + 8 * size * noise(salt + 378);
      g.moveTo(dx + r, dy);
      g.arc(dx, dy, r, 0, TAU);
    }
    g.globalAlpha = alpha * 0.79;
    g.fill();
    g.restore();
  }

  // The narrow valve behind the chimney vents straight up. Older puffs
  // expand and trail behind the train while the regular exhaust continues.
  function whistleSteam(g, jets, time, speed, wind, colors) {
    if (!jets.length) return;
    g.save();
    g.translate(-30,-22);
    for (const jet of jets) {
      const duration = time - jet.start;
      const released = Math.max(0, time - jet.end);
      const last = Math.floor(duration * 55);
      const first = Math.max(0, last - 90);
      for (let i = first; i <= last; i++) {
        const age = duration - i / 55;
        if (age < released || age >= 1.6) continue;
        const spread = 1 - Math.exp(-age * 3.8);
        const fade = 1 - age / 1.6;
        const x = -(speed * 91 + wind * 50) * age * spread
          + spread * (10 * noise(i * .068) + 5 * noise(i * .21));
        const y = -75 * spread - age * 32 + 13 * spread * noise(i * .11 + 322);
        const r = 2.2 + spread * (15 + 8 * noise(i * .16 + 74));
        g.globalAlpha = .76 * fade * fade;
        g.fillStyle = i % 5 ? colors.steam : colors.steamShadow;
        g.beginPath();
        g.ellipse(x, y, r, 3 + r * .85, -.35, 0, TAU);
        g.fill();
        if (i % 2) {
          g.beginPath();
          g.arc(x + r * noise(i + 73) * 1.8, y - r, r * .31, 0, TAU);
          g.fill();
        }
      }
      if (!released) {
        g.globalAlpha = .94;
        g.fillStyle = colors.steam;
        g.fillRect(-1.6,-6,3.2,6);
      }
    }
    g.restore();
  }

  const coach = new Path2D(
    'M-115 -31 Q-114 -37 -108 -37 H-6 Q0 -37 0 -31Z ' +
    'M-108 -32h101v23h-101Z M-114 -11h112v3h-112Z M-119 -8h119v2h-119Z ' +
    'M-111 -6h26v2h-26Z M-31 -6h26v2h-26Z M-81 -9h46v5h-46Z ' +
    'M-114 -33h1.5v24h-1.5Z M-4 -33h1.5v24h-1.5Z ' +
    'M-106 -36v-2h97v2Z M-84 -37h5v-3h-5Z M-36 -37h5v-3h-5Z'
  );
  const bogie = new Path2D();
  for (const cx of [-105, -92, -25, -12]) {
    bogie.moveTo(cx + 5, -5);
    bogie.arc(cx, -5, 5, 0, TAU);
  }
  const coaches = [
    [1, 2, 2, 1, 0, 2, 2, 1, 2, 2],
    [1, 0, 2, 2, 2, 1, 1, 2, 0, 2],
    [2, 2, 1, 0, 1, 2, 2, 2, 2, 1],
    [0, 1, 2, 2, 1, 1, 2, 2, 1, 2]
  ];
  function passengerCars(g, left, colors) {
    g.save();
    g.translate(-172, 0);
    const alpha = g.globalAlpha;
    for (let car = 0; 172 + car * 119 < left; car++) {
      const windows = coaches[car % coaches.length];
      g.fillStyle = colors.ink;
      g.fill(coach);
      g.fill(bogie);
      g.fillStyle = colors.edge;
      g.fillRect(-108, -37, 101, 1.2);
      g.fillRect(-108, -31, 101, 1);
      g.fillRect(-108, -15.5, 101, 1.1);
      g.fillRect(-101, -29, 1, 19);
      g.fillRect(-15, -29, 1, 19);
      g.fillRect(-106, -27, 3, 9);
      g.fillRect(-12, -27, 3, 9);
      g.fillStyle = colors.light;
      for (let i = 0; i < windows.length; i++) {
        const wx = -97 + 8.3 * i;
        g.globalAlpha = alpha * [0.14, 0.55, 0.96][windows[i]];
        g.fillRect(wx, -27, 5.3, 8.5);
      }
      g.globalAlpha = alpha;
      g.translate(-119, 0);
    }
    g.restore();
  }

  const tender = new Path2D(
    'M-168 -31H-107V-11H-168Z M-170 -31h65v3h-65Z ' +
    'M-167 -30l9 -4l3 1l7 -4l9 2l7 -1l9 4l6 0l6 2Z ' +
    'M-172 -11h70v4h-70Z M-173 -9h77v3h-77Z M-163 -9h51v4h-51Z'
  );
  const engine = new Path2D(
    // Cab, chimney, domes and whistle.
    'M-98 -38H-65V-11H-98Z M-102 -38Q-100 -42 -94 -42H-65L-62 -38Z ' +
    'M-25 -34L-26 -41L-29 -45V-48H-12V-45L-15 -41L-16 -34Z ' +
    'M-59 -31V-38C-59 -45 -48 -45 -48 -38V-31Z ' +
    'M-43 -31V-37C-43 -42 -34 -42 -34 -37V-31Z M-64 -34v-12h2.5v12Z ' +
    // Boiler, running board, cylinders, pilot.
    'M-70 -34H-12Q-8 -33 -8 -25Q-8 -18 -12 -16H-70Z ' +
    'M-100 -16H-5V-11H-100Z M-99 -12H-30V-7H-99Z ' +
    'M-31 -13h14v8h-14Z M-10 -12L0 -1H-3L-11 -6Z ' +
    'M-13 -30h8v-7h-8Z M-12 -30h2v12h-2Z'
  );
  const spokes = new Path2D();
  for (let i = 0; i < 6; i++) {
    const angle = Math.PI * i / 6;
    const dx = 7.2 * Math.cos(angle), dy = 7.2 * Math.sin(angle);
    spokes.moveTo(-dx, -dy);
    spokes.lineTo(dx, dy);
  }

  function locomotive(g, distance, colors) {
    g.fillStyle = colors.ink;
    g.fill(tender);
    g.fill(engine);
    g.beginPath();
    for (const cx of [-160, -147, -132, -119, -22, -10]) {
      g.moveTo(cx + 5.5, -5.5);
      g.arc(cx, -5.5, 5.5, 0, TAU);
    }
    g.fill();
    g.fillStyle = colors.edge;
    g.fillRect(-168, -28, 60, 1);
    g.fillRect(-163, -14, 51, 1);
    g.fillRect(-98, -38, 33, 1);
    g.fillRect(-98, -18, 28, 1);
    g.fillRect(-66, -34, 52, 1.5);
    g.fillRect(-29, -46, 17, 1.5);
    g.fillRect(-67, -21, 54, 1.3);
    g.fillRect(-99, -16, 92, 1.2);
    for (const bx of [-64, -47, -31, -14]) g.fillRect(bx, -33, 1.5, 16);
    g.fillStyle = colors.light;
    g.fillRect(-91, -34, 7, 11);
    g.fillRect(-82, -34, 9, 11);
    g.fillRect(-63, -32, 44, 0.9);
    g.fillRect(-62, -46, 1, 6);
    g.fillRect(-7, -36, 3, 5);
    const glow = g.createRadialGradient(-5, -33, 0, -5, -33, 24);
    glow.addColorStop(0, colors.light);
    glow.addColorStop(1, 'transparent');
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha *= 0.53;
    g.fillStyle = glow;
    g.fillRect(-29, -57, 48, 48);
    g.restore();

    const angle = distance / 10;
    for (const cx of [-81, -60, -39]) {
      g.save();
      g.translate(cx, -10);
      g.rotate(angle);
      g.fillStyle = colors.ink;
      g.beginPath();
      g.arc(0, 0, 10, 0, TAU);
      g.fill();
      g.strokeStyle = colors.edge;
      g.lineWidth = 1.2;
      g.beginPath();
      g.arc(0, 0, 8, 0, TAU);
      g.stroke();
      g.lineWidth = 0.8;
      g.stroke(spokes);
      g.restore();
    }
    const dx = 4.5 * Math.cos(angle), dy = 4.5 * Math.sin(angle);
    g.beginPath();
    g.moveTo(-81 + dx, -10 + dy);
    g.lineTo(-39 + dx, -10 + dy);
    g.lineTo(-25, -10);
    g.lineWidth = 1.9;
    g.strokeStyle = colors.light;
    g.stroke();
  }

  window.drawRailway = function drawRailway(g, {
    width, height, railY, engineX, distance, time, wind, paint, jets, params
  }) {
    g.save();
    g.translate(0, railY);
    bridge(g, width, height - railY, distance, paint);
    g.translate(engineX, 0);
    const scale = .48;
    g.save();
    g.translate(20 * (1 - scale), 46 * (1 - scale));
    steam(g, time, distance, wind, paint);
    g.restore();
    whistleSteam(g, jets, time, params.speed, wind, paint);
    g.scale(scale, scale);
    passengerCars(g, engineX / scale, paint);
    locomotive(g, distance / scale, paint);
    g.restore();
  };
})();
