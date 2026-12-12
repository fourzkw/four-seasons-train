// Seasonal details in the same projection as the train. Every position is a
// function of the scene clocks, so a still frame can be rendered repeatedly.
(() => {
  'use strict';
  const {sin, cos, PI, abs, min, max} = Math;
  const turn = 2 * PI;
  const clamp = n => min(1, max(0, n));
  const wrap = (v, span) => v - Math.floor(v / span) * span;
  const path = d => new Path2D(d);

  const petal = path('M0 6C-4 3-6-4-1-6L0-4.6 1.2-6C6-4 4 2 0 6Z');
  const fold = path('M0 6Q2-2 .1-4.6L1.2-6C6-4 4 2 0 6Z');
  const maple = path(
    'M0 6L-5 8-4 6-8 6-6 4-11 2-9 1-11-2-7-1-7-3-4 0' +
    '-7-8-4-6-4-8-2-5-1-9 0-8 1-13 2-8 3-9 2-4 6-8 6-6 ' +
    '9-7 6-3 7-3 4 1 8-2 8 0 12-1 10 2 11 3 6 4 8 6 4 6 5 8Z'
  );
  const veins = path('M-1 12Q0 10 0 5L1-10M0 5L-6-6M0 5L-9 0M0 5L7-5M0 5L9 1');
  const leafColors = ['#a73728', '#ed5622', '#9e3030', '#ffb325', '#cb3b16', '#ffda62'];
  const crystal = new Path2D();
  for (let i = 0; i < 6; i++) {
    const a = i * PI / 3;
    const x = r => cos(a) * r, y = r => sin(a) * r;
    crystal.moveTo(0, 0);
    crystal.lineTo(x(8), y(8));
    for (const side of [-1, 1]) {
      crystal.moveTo(x(3.8), y(3.8));
      crystal.lineTo(x(6) + side * y(2.1), y(6) - side * x(2.1));
    }
  }

  function blossom(g) {
    for (let i = 0; i < 5; i++) {
      g.rotate(turn / 5);
      g.translate(0, -5.4);
      g.fillStyle = '#fff5ef';
      g.fill(petal);
      g.fillStyle = '#ffb3c6';
      g.fill(fold);
      g.translate(0, 5.4);
    }
    g.fillStyle = '#dc4c7d';
    g.beginPath();
    g.arc(0, 0, 2.7, 0, turn);
    g.fill();
    g.fillStyle = '#ffe1a5';
    for (let i = 0; i < 5; i++) {
      g.rotate(turn / 5);
      g.fillRect(-.45, -3.3, .9, 1.9);
    }
  }

  // Distribute small groups across the frame, then give each leaf a distinct
  // distance from the camera, descent rate and tumbling axis.
  let seed = 4319;
  const random = () => (seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296;
  const motes = Array.from({length: 430}, (_, i) => ({
    x: (i * .75487766 + .12 * random()) % 1,
    y: (i * .56984029 + .14 * random()) % 1,
    z: i % 19 === 3 ? .96 : random(),
    phase: turn * random(), speed: .78 + .44 * random(),
    tint: Math.floor(leafColors.length * random())
  }));
  function airborne(g, s, season, opacity) {
    const {width: w, height: h, drift, time: t, travel} = s;
    const snow = season === 'winter', spring = season === 'spring';
    const density = snow ? 255 : spring ? 78 : 33;
    const count = min(motes.length, Math.ceil(density * max(.44, w * h / 1296000)));
    const compact = .76 + .24 * clamp((w - 400) / 700);
    const spanX = w + 60, spanY = h + 60;
    const airflow = t * .57 + drift * .046;
    g.lineCap = 'round';
    for (let i = 0; i < count; i++) {
      const {x, y, z, phase, speed, tint} = motes[i];
      const depth = .13 + z * z * .87;
      const a = phase + t * speed * (snow ? .75 : 1.52);
      const fall = (snow ? 52 : spring ? 39 : 48) * depth * speed;
      const gust = sin(airflow + y * 5.3) + .52 * cos(a * 1.2);
      const dx = (travel * .63 + drift * 3.1) * depth * speed;
      const px = wrap(x * spanX - dx + depth * (snow ? 17 : 39) * gust, spanX) - 30;
      const py = wrap(y * spanY + t * fall + depth * (snow ? 5 : 18) * sin(a), spanY) - 30;
      if (px < -26 || px > w + 26 || py < -26 || py > h + 26) continue;
      const top = px < w * .32 || px > w * .76 ? .22 + .78 * clamp(py / h * 8 - .4) : 1;
      const clear = clamp(Math.hypot((px - s.engineX + 27) / 100, (py - s.railY + 11) / 47));
      g.globalAlpha = opacity * (.42 + .56 * z) * top * clear;
      if (snow && i % 57 !== 3) {
        const radius = (.46 + 1.89 * depth * depth) * compact;
        g.globalAlpha *= .77 + .21 * sin(a);
        g.fillStyle = i % 3 ? '#fffeff' : '#c1f5ff';
        g.beginPath();
        g.arc(px, py, radius, 0, turn);
        g.fill();
        continue;
      }
      g.save();
      g.translate(px, py);
      g.rotate(phase + .48 * a + .72 * sin(a + phase));
      const size = compact * (.22 + depth * (snow ? .84 : spring ? 1.19 : 1.23));
      const whole = spring && i % 19 === 3;
      const tilt = snow || whole ? .86 + .14 * cos(a) : .13 + .87 * abs(cos(a * 1.26));
      g.scale(size, size * tilt);
      if (snow) {
        g.strokeStyle = '#eefcff';
        g.lineWidth = 1.12;
        g.stroke(crystal);
      } else if (whole) {
        blossom(g);
      } else if (spring) {
        g.fillStyle = tint < 3 ? '#f06092' : '#fff8f2';
        g.fill(petal);
        g.fillStyle = tint < 3 ? '#ffb1c8' : '#ffc9d3';
        g.fill(fold);
      } else {
        g.fillStyle = leafColors[tint];
        g.fill(maple);
        g.strokeStyle = '#ffdf8db8';
        g.lineWidth = .59;
        g.stroke(veins);
      }
      g.restore();
    }
    g.globalAlpha = 1;
  }

  // A loose echelon of geese in autumn. Swallows bank and flap much faster,
  // while the pale summer birds spend most of the cycle gliding.
  const geese = [[0,0,1],[-37,-12,.79],[-76,-29,.88],[-111,-31,.69],
    [-154,-47,.71],[-45,15,.92],[-88,23,.8],[-126,44,.63]];
  const swallows = [[0,0,1],[-60,24,.72],[-107,-16,.59],[65,-32,.54]];
  const gulls = [[0,0,.89],[63,-24,.67],[126,-15,.54]];
  function flock(g, {width: w, height: h, time: t}, season, opacity) {
    const autumn = season === 'autumn', summer = season === 'summer';
    const birds = autumn ? geese : summer ? gulls : swallows;
    const scale = .63 + .47 * clamp((w - 390) / 800);
    const x = w * ((summer ? .42 : autumn ? .36 : .31) + sin(t * .13) * .072);
    const y = h * (summer ? .42 : autumn ? .245 : .3) + 18 * sin(t * .35);
    g.save();
    g.translate(x, y);
    g.scale(scale, scale);
    g.fillStyle = summer ? '#fffdf2' : autumn ? '#4e2632' : '#422c50';
    birds.forEach(([bx, by, size], i) => {
      const a = t * (summer ? 2.8 : autumn ? 4.9 : 8.4) + i * 3.7;
      const beat = sin(a) * (summer ? 3 : autumn ? 6 : 7);
      g.save();
      g.globalAlpha = opacity * (.53 + size * .43);
      g.translate(bx + 9 * sin(t * .61 + i), by + 5 * cos(t * .78 + i));
      g.rotate(-.14 + .24 * sin(.62 * t + i * 1.7));
      g.scale(size, size);
      g.beginPath();
      g.moveTo(-15, -5 + beat);
      g.quadraticCurveTo(-6, -7 + beat * .71, 0, -.7);
      g.quadraticCurveTo(6, -7 + beat * .53, 14, -6 + beat);
      g.quadraticCurveTo(6, -5 + beat * .5, 1, 1.4);
      if (autumn) {
        g.lineTo(7, 1);
        g.lineTo(9, 1.9);
        g.lineTo(2, 2.4);
        g.lineTo(-5, 1.8);
      } else if (!summer) {
        g.lineTo(-2, 6);
        g.lineTo(-2, 3);
        g.lineTo(-7, 6);
        g.lineTo(-2, 1);
      }
      g.quadraticCurveTo(-7, -5 + beat * .7, -15, -5 + beat);
      g.fill();
      g.restore();
    });
    g.restore();
  }

  // Hand-painted swallow kite. The two paper wings share a bamboo frame.
  const wing = [
    ['#203650', path('M0-14Q16-23 61-12Q49-1 43 11Q19 0 8 12L26 41Q10 34 0 20Z')],
    ['#ffe1a9', path('M4-12Q21-21 57-12Q47-4 42 7Q21 0 7 9L3 4Z')],
    ['#e94831', path('M5-11Q21-20 54-12Q29-11 11 0Z')],
    ['#137a89', path('M13 6Q24-9 51-10L42 5Q27-1 13 6Z')],
    ['#f9bb45', path('M21 1Q31-7 47-8Q29-3 33 1Q29-2 21 1Z')],
    ['#e54934', path('M3 11L7 13 22 37 6 25Z')],
    ['#ffdc83', path('M6 18L17 32 8 24Z')]
  ];
  const breast = path('M0-29Q-12-29-9-12Q-11 7 0 21Q11 7 9-12Q12-29 0-29Z');
  const bib = path('M-7-10Q0-4 7-10Q9 3 0 16Q-9 3-7-10Z');
  function kite(g, s) {
    const {width: w, height: h, time: t, travel, drift} = s;
    const air = .81 * t + .07 * drift;
    const scale = .68 + .34 * clamp((w - 390) / 800);
    const x = w * (.215 + .032 * sin(air * .37)) + 10 * cos(.8 * air);
    const y = h * .306 + 17 * sin(.65 * air) + 6 * sin(air * 1.36);
    const tx = s.engineX - 102, ty = s.railY - 17;
    g.save();
    g.strokeStyle = 'rgba(255,252,220,.76)';
    g.lineWidth = .95;
    g.beginPath();
    g.moveTo(tx, ty);
    g.bezierCurveTo(tx - 32, ty - (ty - y) * .32, x + 19 * sin(air), y + (ty - y) * .46, x, y);
    g.stroke();
    g.translate(x, y);
    g.rotate(-.21 + .16 * sin(.7 * air) + .05 * sin(2.35 * air));
    g.scale(scale, scale * (.91 + .07 * sin(.79 * air)));
    for (const side of [-1, 1]) {
      g.save();
      g.scale(side, 1);
      const wave = air * 2.1 + .005 * travel + side * 1.3;
      function ribbon(u, edge) {
        const ripple = u * (16 * sin(8.2 * u - wave) + 6 * cos(14 * u - wave));
        const across = ripple + edge * (2.08 - u) * (.76 + .23 * sin(9 * u - wave));
        g.lineTo(24 + side * (across - 83 * u), 38 + 102 * u + across * .76);
      }
      g.beginPath();
      for (let i = 0; i <= 28; i++) ribbon(i / 28, 1);
      for (let i = 28; i >= 0; i--) ribbon(i / 28, -1);
      g.fillStyle = side < 0 ? '#e14932' : '#ffac33';
      g.fill();
      for (const [color, shape] of wing) {
        g.fillStyle = color;
        g.fill(shape);
      }
      g.restore();
    }
    g.fillStyle = '#1c334d';
    g.fill(breast);
    g.fillStyle = '#fff3c9';
    g.fill(bib);
    for (const side of [-1, 1]) {
      g.beginPath();
      g.arc(4.5 * side, -21, 3.2, 0, turn);
      g.fillStyle = '#f8de95';
      g.fill();
      g.beginPath();
      g.arc(4.5 * side, -21, 1.8, 0, turn);
      g.fillStyle = '#13243c';
      g.fill();
    }
    g.fillStyle = '#e5422d';
    g.beginPath();
    g.arc(0, -12, 4.4, 0, turn);
    g.fill();
    g.restore();
  }

  const order = ['spring','summer','autumn','winter'];
  window.drawAccents = function drawAccents(g, s) {
    g.save();
    s.weights.forEach((weight,i)=>{
      if (!weight) return;
      const season = order[i];
      const visibility = clamp((weight-.28)/.65);
      g.globalAlpha = visibility;
      if (season === 'summer' && visibility) kite(g, s);
      if (season !== 'winter' && visibility) flock(g, s, season, visibility);
      if (season !== 'summer') airborne(g, s, season, weight);
    });
    g.restore();
  };
})();
