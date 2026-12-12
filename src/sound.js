// Wind, wheels, gate and whistle are generated independently of the music player.
(() => {
  'use strict';

  let engine = null;
  let enabled = false;
  let speed = 1, wind = 1, paused = false;

  // A manually operated steam whistle has a separate bus. Opening its valve
  // never enables the background score or starts the wheel and wind loops.
  let whistleBus = null;
  function silenceWhistle() {
    if (!whistleBus) return;
    clearTimeout(whistleBus.idle);
    whistleBus.ctx.close().catch(() => {});
    whistleBus = null;
  }
  function createWhistle(ctx) {
    const output = ctx.createGain();
    output.gain.value = .72;
    output.connect(ctx.destination);
    const reflection = ctx.createBiquadFilter();
    reflection.frequency.value = 1280;
    output.connect(reflection);
    for (const [lag, volume, side] of [[.29,.20,.5],[.55,.105,-.6],[.84,.048,.2]]) {
      const echo=ctx.createDelay(), level=ctx.createGain();
      echo.delayTime.value=lag;
      level.gain.value=volume;
      reflection.connect(echo);
      echo.connect(level);
      if (ctx.createStereoPanner) {
        const pan=ctx.createStereoPanner();
        pan.pan.value=side;
        level.connect(pan);
        pan.connect(ctx.destination);
      } else level.connect(ctx.destination);
    }
    const air=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
    const samples=air.getChannelData(0);
    for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
    const wave=ctx.createPeriodicWave(new Float32Array(8),
      new Float32Array([0,1,.18,.31,.06,.10,.02,.034]));
    return {ctx,output,air,wave,idle:0};
  }
  function whistle() {
    const Audio=window.AudioContext || window.webkitAudioContext;
    if(!Audio || paused || document.hidden) return null;
    try {
      if(!whistleBus) whistleBus=createWhistle(new Audio());
      const bus=whistleBus;
      const {ctx,output,air,wave}=bus;
      clearTimeout(bus.idle);
      ctx.resume().catch(() => {});
      const now=ctx.currentTime;
      const valve=ctx.createGain();
      valve.gain.setValueAtTime(0,now);
      valve.gain.linearRampToValueAtTime(1,now+.026);
      valve.connect(output);
      const hiss=ctx.createBufferSource();
      hiss.buffer=air;
      hiss.loop=true;
      const steam=ctx.createBiquadFilter(), breath=ctx.createGain();
      steam.type='bandpass';
      steam.frequency.setValueAtTime(2450,now);
      steam.frequency.exponentialRampToValueAtTime(1050,now+.21);
      steam.Q.value=.69;
      breath.gain.setValueAtTime(.22,now);
      breath.gain.exponentialRampToValueAtTime(.081,now+.19);
      hiss.connect(steam);
      steam.connect(breath);
      breath.connect(valve);
      hiss.start(now,Math.random());
      const flutter=ctx.createBiquadFilter(), variation=ctx.createGain();
      flutter.frequency.value=26;
      variation.gain.value=310;
      hiss.connect(flutter);
      flutter.connect(variation);
      // Each pipe catches at a different pressure, then settles a little flat.
      const pipes=[[245.1,.105],[294.6,.134],[369.2,.085],[442.8,.071],[490.8,.045]];
      const voices=pipes.map(([hz,level],i)=>{
        const osc=ctx.createOscillator(), amp=ctx.createGain();
        const onset=now+.014+i*.012;
        osc.setPeriodicWave(wave);
        osc.frequency.setValueAtTime(hz*(.90+i*.009),onset);
        osc.frequency.exponentialRampToValueAtTime(hz*1.007,onset+.092);
        osc.frequency.setTargetAtTime(hz,onset+.092,.11);
        variation.connect(osc.detune);
        amp.gain.setValueAtTime(0,onset);
        amp.gain.setTargetAtTime(level,onset,.031+i*.005);
        osc.connect(amp);
        amp.connect(valve);
        osc.start(onset);
        return osc;
      });
      return ()=>{
        if(bus!==whistleBus) return;
        if(ctx.state==='suspended') ctx.resume().catch(()=>{});
        const end=Math.max(now+.29,ctx.currentTime);
        valve.gain.setTargetAtTime(0,end,.059);
        for(const osc of voices){
          osc.detune.setTargetAtTime(-118,end,.109);
          osc.stop(end+.45);
        }
        hiss.stop(end+.45);
        bus.idle=setTimeout(silenceWhistle,1900);
      };
    } catch {
      silenceWhistle();
      return null;
    }
  }

  const chimes = {
    spring: [74, 78, 81, 88],
    summer: [81, 76, 85, 88],
    autumn: [69, 74, 78, 81],
    winter: [86, 93, 90, 83]
  };

  function createEngine(ctx) {
    const gain = (value, dest) => {
      const g = ctx.createGain();
      g.gain.value = value;
      g.connect(dest);
      return g;
    };
    const master = gain(0, ctx.destination);
    const windVolume = gain(0, master);
    const trainVolume = gain(0, master);

    // Continuous noise through a low-pass filter, with very slow gusts.
    // The filter runs across loop boundaries, so no crossfade is needed.
    function loop(seconds, sample, output, channels = 1) {
      const rate = 22050;
      const source = ctx.createBufferSource();
      const buffer = ctx.createBuffer(channels, Math.round(seconds * rate), rate);
      for (let c = 0; c < channels; ++c) {
        const data = buffer.getChannelData(c);
        for (let i = 0; i < data.length; ++i) data[i] = sample(i / rate);
      }
      source.buffer = buffer;
      source.loop = true;
      source.connect(output);
      source.start();
      return source;
    }
    const noise = () => Math.random() * 2 - 1;
    const breeze = gain(0.78, windVolume);
    const low = ctx.createBiquadFilter();
    low.type = 'lowpass';
    low.frequency.value = 380;
    low.Q.value = -3;
    low.connect(breeze);
    const air = loop(7.45, noise, low, 2).buffer;
    const gust = ctx.createOscillator();
    gust.frequency.value = 0.079;
    gust.connect(gain(0.21, breeze.gain));
    gust.start();

    // Soft double impacts at the rail joints, over a rolling rumble.
    const wheel = ctx.createBiquadFilter();
    wheel.type = 'lowpass';
    wheel.frequency.value = 1700;
    wheel.Q.value = -4;
    wheel.connect(trainVolume);
    function impact(t) {
      if (t < 0 || t > 0.24) return 0;
      const body = Math.sin(2 * Math.PI * (152 - 155 * t) * t);
      return (body * 0.26 + noise() * 0.90) * (1 - Math.exp(-t * 500)) * Math.exp(-t * 29);
    }
    const rail = loop(8 * 0.74, t => {
      const phase = t % 0.74;
      const accent = 0.75 + 0.17 * Math.cos(Math.floor(t / 0.74) * Math.PI / 2);
      return noise() * 0.14 + accent * (impact(phase) + 0.78 * impact(phase - 0.145));
    }, wheel);

    // Gate sounds have their own fade so a muted crossing never replays on resume.
    let effects = null;
    function quietGate() {
      if (effects) effects.gain.setTargetAtTime(0, ctx.currentTime, 0.012);
      effects = null;
    }
    function crossing(season, burst) {
      if (!enabled || paused || document.hidden || ctx.state !== 'running') return;
      const pitches = chimes[season] || chimes.autumn;
      const now = ctx.currentTime;
      if (!burst) quietGate();
      if (!effects) effects = gain(1, master);

      // A rising ribbon of wind, followed at contact by a brief glassy hiss.
      const airSource = ctx.createBufferSource();
      airSource.buffer = air;
      const sweep = ctx.createBiquadFilter();
      sweep.type = 'bandpass';
      sweep.Q.value = burst ? 0.82 : 1.3;
      const peak = now + (burst ? 0.004 : 0.91);
      const end = peak + (burst ? 0.19 : 0.14);
      sweep.frequency.setValueAtTime(burst ? 4800 : 145, now);
      sweep.frequency.exponentialRampToValueAtTime(burst ? 820 : 1350, end);
      const rush = gain(0, effects);
      rush.gain.setValueAtTime(0, now);
      rush.gain.linearRampToValueAtTime(burst ? 0.12 : 0.145, peak);
      rush.gain.exponentialRampToValueAtTime(0.0001, end);
      airSource.connect(sweep);
      sweep.connect(rush);
      airSource.start(now, Math.random() * (air.duration - 1.1));
      airSource.stop(end);
      if (!burst) return;

      // Four scattered glass strikes for the destination. The inharmonic
      // edges die away quickly, leaving a soft, pitched reflection.
      const reflections = ctx.createDelay(1);
      reflections.delayTime.value = 0.236;
      reflections.connect(gain(0.18, effects));
      pitches.forEach((pitch, i) => {
        const t = now + [0, 0.037, 0.117, 0.234][i];
        const voice = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
        if (voice.pan) voice.pan.value = [-0.22, 0.48, -0.62, 0.23][i];
        voice.connect(effects);
        voice.connect(reflections);
        for (const ratio of [1, 2.73, 4.12]) {
          const osc = ctx.createOscillator();
          osc.frequency.value = 440 * 2 ** ((pitch - 69) / 12) * ratio;
          const tail = t + (ratio === 1 ? 1.6 + i * 0.14 : 0.39 / ratio);
          const env = gain(0, voice);
          env.gain.setValueAtTime(0, t);
          env.gain.linearRampToValueAtTime(0.051 / (ratio * (1 + i * 0.24)), t + 0.003);
          env.gain.exponentialRampToValueAtTime(0.00005, tail);
          osc.connect(env);
          osc.start(t);
          osc.stop(tail);
        }
      });
    }

    return { ctx, windVolume, trainVolume, master, rail, crossing, quietGate, fade: 0 };
  }

  function mix() {
    if (!engine) return;
    const { ctx, windVolume, trainVolume, rail } = engine;
    const now = ctx.currentTime;
    windVolume.gain.setTargetAtTime(0.16 * Math.sqrt(wind), now, 0.32);
    trainVolume.gain.setTargetAtTime(0.205 * Math.min(1, speed ** 0.55), now, 0.14);
    rail.playbackRate.setTargetAtTime(Math.max(0.35, speed ** 0.75), now, 0.18);
  }

  function sync() {
    if (paused || document.hidden) silenceWhistle();
    if (!engine) return;
    const e = engine;
    const active = enabled && !paused && !document.hidden;
    clearTimeout(e.fade);
    e.master.gain.setTargetAtTime(active ? 0.84 : 0, e.ctx.currentTime, active ? 0.2 : 0.038);
    if (active) {
      if (e.ctx.state !== 'running') e.ctx.resume().catch(() => {});
    } else {
      e.quietGate();
      e.fade = setTimeout(() => {
        if (e !== engine) return;
        if (enabled) e.ctx.suspend().catch(() => {});
        else {
          engine = null;
          e.ctx.close().catch(() => {});
        }
      }, 300);
    }
  }

  window.TrainAudio = {
    whistle,
    gate(season) { engine?.crossing(season, false); },
    burst(season) { engine?.crossing(season, true); },
    get enabled() { return enabled; },
    enable() {
      const Audio = window.AudioContext || window.webkitAudioContext;
      if (!Audio) return false;
      let ctx;
      try {
        ctx = engine?.ctx || new Audio();
        if (!engine) engine = createEngine(ctx);
        enabled = true;
        mix();
        sync();
        return true;
      } catch {
        if (engine?.ctx === ctx) {
          enabled = false;
          sync();
        } else if (ctx) ctx.close().catch(() => {});
        return false;
      }
    },
    disable() {
      enabled = false;
      sync();
    },
    update(settings) {
      const before = paused;
      if (typeof settings.paused === 'boolean') paused = settings.paused;
      if (Number.isFinite(settings.speed)) speed = Math.max(0, Math.min(3, settings.speed));
      if (Number.isFinite(settings.wind)) wind = Math.max(0, Math.min(2, settings.wind));
      mix();
      if (before !== paused) sync();
    },
  };
  // A suspended audio context can wait for a gesture indefinitely. Keep the
  // switch usable in the meantime and respect an explicit mute on later taps.
  function unlock() {
    if (enabled && !paused && !document.hidden && engine?.ctx.state !== 'running') sync();
  }
  for (const event of ['pointerup','keydown','click']) document.addEventListener(event,unlock,true);
  document.addEventListener('visibilitychange', sync);
})();
