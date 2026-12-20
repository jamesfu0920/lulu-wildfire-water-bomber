"use strict";
/* All sound is generated with WebAudio: twin-prop engine, scoop spray,
   drop whoosh, fire crackle and a success chime. No audio files. */
WB.Audio = (function () {
  let ctx = null, master = null, engineOsc = null, engineOsc2 = null,
      engineGain = null, noiseGain = null, muted = false;

  function noiseBuffer() {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  function start() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);

    engineOsc = ctx.createOscillator(); engineOsc.type = "sawtooth";
    engineOsc2 = ctx.createOscillator(); engineOsc2.type = "square";
    const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 420;
    engineGain = ctx.createGain(); engineGain.gain.value = 0;
    engineOsc.connect(lp); engineOsc2.connect(lp);
    lp.connect(engineGain); engineGain.connect(master);
    engineOsc.start(); engineOsc2.start();

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer(); noise.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = "bandpass"; bp.frequency.value = 900;
    noiseGain = ctx.createGain(); noiseGain.gain.value = 0;
    noise.connect(bp); bp.connect(noiseGain); noiseGain.connect(master);
    noise.start();
  }

  function setEngine(throttle, speedKt, scooping, dropping, nearFire) {
    if (!ctx) return;
    const t = ctx.currentTime;
    const rpm = 42 + throttle * 58;
    engineOsc.frequency.setTargetAtTime(rpm, t, 0.1);
    engineOsc2.frequency.setTargetAtTime(rpm * 1.5 + 2, t, 0.1);
    engineGain.gain.setTargetAtTime(0.05 + throttle * 0.13, t, 0.15);
    let noise = speedKt / 220 * 0.05;
    if (scooping) noise += 0.20;
    if (dropping) noise += 0.13;
    if (nearFire) noise += 0.05 + Math.random() * 0.05;
    noiseGain.gain.setTargetAtTime(noise, t, 0.12);
  }

  function blip(freq, dur, type, vol, when) {
    if (!ctx) return;
    const t = ctx.currentTime + (when || 0);
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || "sine"; o.frequency.value = freq;
    g.gain.setValueAtTime(vol || 0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.02);
  }

  return {
    start: start,
    setEngine: setEngine,
    chime: function () { blip(784, 0.35, "sine", 0.16, 0); blip(1047, 0.5, "sine", 0.16, 0.14); },
    thud: function () { blip(72, 0.4, "sine", 0.3, 0); },
    warn: function () { blip(1180, 0.12, "square", 0.05, 0); },
    toggleMute: function () {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted: function () { return muted; }
  };
})();
