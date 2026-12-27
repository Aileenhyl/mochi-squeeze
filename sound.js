// Local mono foley. Offsets and lengths are seconds in audio/squeeze.mp3.
(() => {
  'use strict';
  const clips = {"wrap":[[0.06,0.3],[0.4,0.272],[0.712,0.29],[1.042,0.33]],
    "snap":[[1.412,0.435],[1.887,0.432],[2.359,0.427]],
    "squish":[[2.826,0.3],[3.166,0.27],[3.476,0.246],[3.762,0.29]],
    "knead":[[4.092,0.434],[4.566,0.286],[4.892,0.444],[5.376,0.24]],
    "wash":[[5.656,0.47],[6.166,0.453],[6.659,0.429],[7.128,0.56]],
    "suck":[[7.728,0.312],[8.08,0.34]],
    "pop":[[8.46,0.38],[8.88,0.35],[9.27,0.307]],
    "sponge":[[9.617,0.505],[10.162,0.507],[10.709,0.637]],
    "air":[[11.386,0.722],[12.148,0.622],[12.81,0.627]]};
  const bagClips = {"skin":[[0.06,0.434],[0.534,0.499],[1.073,0.376],[1.489,0.446],[1.975,0.438],[2.453,0.516]],
    "pe":[[3.009,0.436],[3.485,0.481],[4.006,0.373],[4.419,0.603]],
    "glitter":[[5.062,0.32],[5.422,0.52],[5.982,0.688],[6.71,0.357],[7.107,0.435]],
    "baby":[[7.582,0.513],[8.135,0.388],[8.563,0.348],[8.951,0.398]],
    "opp":[[9.389,0.451],[9.88,0.5],[10.42,0.56]]};
  // Characteristic speed, relative levels, duration, and a representative
  // squeeze for comparing different films independently of the filling.
  const films = {
    skin:    {rate: .97, press: .65, rub: .53, release: .46, preview: .91, size: .34, sample: 4},
    pe:      {rate: 1.1, press: .39, rub: .31, release: .30, preview: .57, size: .22, sample: 1},
    glitter: {rate: 1.19, press: .66, rub: .49, release: .51, preview: .87, size: .31, sample: 2},
    baby:    {rate: .78, press: .22, rub: .18, release: .17, preview: .38, size: .29, sample: 0},
    opp:     {rate: .89, press: .74, rub: .56, release: .59, preview: .97, size: .24, sample: 0}
  };
  let currentBag = 'skin', demo = null;
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const OfflineCtx = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  const script = document.currentScript?.src || document.baseURI;
  const toys = {name:'squeeze', clips};
  const bags = {name:'bags', clips:bagClips};
  const random = (lo, hi) => lo + Math.random() * (hi - lo);
  const clamp = n => Number.isFinite(n) ? Math.max(0, Math.min(1, n)) : .5;
  const recent = Object.create(null);
  const last = Object.create(null);
  const active = new Set();
  let enabled = true, ctx, master, noise;

  // Decode in the background without opening the output device. WebKit may
  // permit decoding only after a gesture, so retain the encoded buffer too.
  function decode(bank) {
    if (!bank.data || bank.track || bank.decoding) return;
    try {
      const decoder = ctx || new OfflineCtx(1, 1, 32000);
      bank.decoding = true;
      const failed = () => { bank.decoding = false; };
      decoder.decodeAudioData(bank.data.slice(0), buffer => {
        bank.track = buffer;
        bank.data = null;
        bank.decoding = false;
      }, failed)?.catch(failed);
    } catch { bank.decoding = false; }
  }
  if (AudioCtx && window.fetch) {
    for (const bank of [toys, bags]) {
      fetch(new URL('audio/' + bank.name + '.mp3', script)).then(response =>
        response.ok && response.arrayBuffer()
      ).then(bytes => { bank.data = bytes; decode(bank); }).catch(() => {});
    }
  }

  function unlock() {
    if (!enabled || !AudioCtx) return false;
    try {
      if (!ctx || ctx.state === 'closed') {
        ctx = new AudioCtx({ latencyHint: 'interactive' });
        const limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -9;
        limiter.knee.value = 8;
        limiter.ratio.value = 10;
        limiter.attack.value = .002;
        limiter.release.value = .09;
        master = ctx.createGain();
        master.gain.value = .88;
        master.connect(limiter);
        limiter.connect(ctx.destination);
        const primer = ctx.createBufferSource();
        primer.buffer = ctx.createBuffer(1, 1, ctx.sampleRate);
        primer.connect(master);
        primer.start();
        decode(toys);
        decode(bags);
      }
      if (ctx.state !== 'running') ctx.resume()?.catch(() => {});
      return true;
    } catch { return false; }
  }

  function enable(on) {
    enabled = !!on;
    if (enabled) unlock();
    if (!master) return;
    const now = ctx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(enabled ? .88 : 0, now, .004);
    if (!enabled) {
      stopPreview();
      for (const voice of active) voice.stop(now + .02);
      active.clear();
    }
  }

  function allow(event, gap) {
    const now = ctx.currentTime;
    if (now - (last[event] ?? -1) < gap) return false;
    last[event] = now;
    return true;
  }

  function choose(id, bank = toys) {
    const pool = bank.clips[id];
    let n = Math.floor(random(0, pool.length));
    if (recent[id] === n) n = (n + 1) % pool.length;
    recent[id] = n;
    return pool[n];
  }

  // A fast pitch sweep supplies weight at contact. Granular filtered bursts
  // also keep every action audible offline, during decode or on codec failure.
  function texture(id, x, vol, rate, delay, length) {
    const t = ctx.currentTime + delay;
    const profile = {
      tap: [135, 56, .08, .48], pop: [325, 785, .079, .49],
      suck: [183, 438, .063, .36], squish: [220, 112, .094, .43],
      knead: [212, 145, .083, .36], wrap: [3800, 1480, .124, 1.0],
      snap: [2540, 1060, .06, 1.45], air: [1770, 689, .29, .87],
      sponge: [1300, 620, .23, 1.05], wash: [887, 505, .18, .94]
    }[id];
    const [start, finish, duration, gain] = profile;
    const d = Math.min(length, duration / rate);
    const tonal = start < 400;
    let source, node;
    if (tonal) {
      source = node = ctx.createOscillator();
      source.frequency.setValueAtTime(start * rate, t);
      source.frequency.exponentialRampToValueAtTime(finish * rate, t + d * .7);
    } else {
      if (!noise) {
        noise = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * .6), ctx.sampleRate);
        const channel = noise.getChannelData(0);
        for (let i = 0; i < channel.length; i++) channel[i] = random(-1, 1);
      }
      source = ctx.createBufferSource();
      source.buffer = noise;
      source.playbackRate.value = random(.94, 1.06);
      node = ctx.createBiquadFilter();
      node.type = 'bandpass';
      node.Q.value = .8;
      node.frequency.setValueAtTime(start * rate, t);
      node.frequency.exponentialRampToValueAtTime(finish * rate, t + d);
      source.connect(node);
    }
    const channel = route(node, x);
    channel.gain.setValueAtTime(0, t);
    channel.gain.linearRampToValueAtTime(vol * gain, t + .004);
    channel.gain.exponentialRampToValueAtTime(.0001, t + d);
    source.start(t);
    source.stop(t + d + .003);
    watch(source);
    if (id === 'snap') {
      texture('wrap', x, vol * .6, rate * .79, delay + .033, .082);
      texture('wrap', x, vol * .45, rate * 1.22, delay + .064, .045);
    }
  }

  function watch(source) {
    active.add(source);
    source.onended = () => active.delete(source);
  }

  function route(node, x) {
    const level = ctx.createGain();
    node.connect(level);
    if (ctx.createStereoPanner) {
      const pan = ctx.createStereoPanner();
      pan.pan.value = (clamp(x) - .5) * .96;
      level.connect(pan);
      pan.connect(master);
    } else level.connect(master);
    return level;
  }

  function voice(buffer, offset, seconds, x, volume, speed, delay, maxLength) {
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    src.playbackRate.value = speed;
    const level = route(src, x);
    const time = ctx.currentTime + delay;
    const d = Math.min(seconds / speed, maxLength);
    level.gain.setValueAtTime(volume, time);
    level.gain.setValueAtTime(volume, time + d * .69);
    level.gain.linearRampToValueAtTime(0, time + d);
    src.start(time, offset);
    src.stop(time + d);
    watch(src);
    return {src, level, end:time+d};
  }

  function play(id, x, level, pitch = 1, delay = 0, maxLength = 1) {
    if (level < .014 || active.size >= 26) return;
    const speed = pitch * random(.91, 1.09);
    const volume = level * random(.91, 1.04);
    if (!toys.track || id === 'tap') {
      texture(id, x, volume, speed, delay, maxLength);
      return;
    }
    const [offset, seconds] = choose(id);
    voice(toys.track, offset, seconds, x, volume, speed, delay, maxLength);
  }

  // Cached temporary foley for a first touch before the film bank arrives.
  // Soft surfaces use swells of filtered friction. Stiffer films produce
  // separate grains, each with its own amplitude, spacing, and decay.
  const fallback = new Map();
  function friction(id) {
    if (fallback.has(id)) return fallback.get(id);
    const rate = 24000;
    const buffer = ctx.createBuffer(1, Math.ceil(rate * .52), rate);
    const samples = buffer.getChannelData(0);
    const soft = id === 'skin' || id === 'baby';
    const count = {skin:2,baby:1,pe:154,glitter:82,opp:24}[id];
    for (let n = 0; n < count; n++) {
      const start = soft ? n * .216 : n === 0 ? .004 : random(.01, .47);
      const span = soft ? (id === 'skin' ? .26 : .5) :
        id === 'opp' ? random(.014,.05) : random(.006,.028);
      const gain = soft ? .84 : random(.25,1);
      const a = {skin:.22,baby:.44,pe:.98,glitter:.78,opp:.58}[id];
      let lp = 0, prev = 0;
      for (let i = 0; i < span * rate; i++) {
        const phase = i / (span * rate);
        lp += a * (random(-1, 1) - lp);
        const value = id === 'pe' || id === 'baby' ? lp - prev : lp;
        prev = lp;
        const shape = soft ? Math.sin(phase*Math.PI) : Math.exp(-phase*5);
        samples[Math.floor(start * rate) + i] += gain * value * shape;
      }
    }
    let energy = 0;
    for (const v of samples) energy += v*v;
    const scale = .095 / Math.sqrt(energy/samples.length);
    for (let i = 0; i < samples.length; i++) samples[i] = .76 * Math.tanh(samples[i]*scale/.76);
    fallback.set(id, buffer);
    return buffer;
  }

  function stopPreview() {
    if (!demo) return 0;
    const {src, level, end} = demo;
    demo = null;
    const now = ctx.currentTime;
    if (end <= now) return 0;
    const fade = Math.min(end - now, .007);
    const gain = level.gain;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(0, now, .0016);
    src.stop(now + fade);
    active.delete(src);
    return fade;
  }

  function setBag(id) {
    if (Object.prototype.hasOwnProperty.call(films, id)) currentBag = id;
  }

  function filmSound(id, event, x, strength, pitch, delay = 0) {
    const material = films[id];
    const preview = event === 'preview';
    const level = material[event] * strength * (preview ? 1 : random(.96,1.03));
    const speed = material.rate * pitch * (preview ? 1 : random(.94,1.06));
    const length = preview ? 1 : material.size * (event === 'release' ? .78 : 1);
    let buffer = bags.track, offset, seconds;
    if (buffer) {
      [offset, seconds] = preview ? bagClips[id][material.sample] : choose(id, bags);
    } else {
      buffer = friction(id);
      offset = 0;
      seconds = .52;
    }
    return voice(buffer, offset, seconds, x, level, speed, delay, length);
  }

  function previewBag(id) {
    if (!Object.prototype.hasOwnProperty.call(films, id) || !unlock()) return;
    const delay = stopPreview();
    demo = filmSound(id, 'preview', .5, 1, 1, delay);
  }

  function press(kind, x, force = .5) {
    if (!unlock() || !allow('press', .031)) return;
    const f = clamp(force), level = .64 + f * .45;
    play('tap', x, level * .28, kind === 'foam' ? .78 : 1.05);
    stopPreview();
    filmSound(currentBag, 'press', x, level, .94 + f * .14);
    switch (kind) {
      case 'crisp': play('squish', x, .29 * level, .84, .018, .19); break;
      case 'foam': play('sponge', x, .51 * level, .89, .003, .46); break;
      case 'fruit': play('knead', x, .54 * level, 1.08, .005, .28); break;
      case 'jelly': play('suck', x, .56 * level, 1.17, .007, .22); break;
      default: play('squish', x, .53 * level, .82, .003);
    }
  }

  function crack(kind, x, amount = .5) {
    if (!enabled || !ctx) return;
    const a = clamp(amount);
    if (!allow('crack', .136 - a * .056)) return;
    const level = .41 + a * .54;
    if (kind === 'crisp') {
      play('snap', x, level, 1.05 - .18 * a, 0, .139 + .23 * a);
      if (a > .28) play('knead', x, level * .45, .99, .046, .225);
    } else if (kind === 'fruit') {
      play('snap', x, level * .49, .85, 0, .162);
      play('knead', x, level * .7, 1.02, .02, .23);
    } else if (kind === 'foam') {
      play('sponge', x, level * .54, 1.15, 0, .25);
      filmSound(currentBag, 'rub', x, level * .55, .93, .02);
    } else if (kind === 'jelly') {
      play('pop', x, level * .69, .94 + .29 * a, 0, .14);
    } else {
      play('suck', x, level * .59, .89, 0, .25);
      filmSound(currentBag, 'rub', x, level * .48, .96, .015);
    }
  }

  function rub(kind, x, speed = .4) {
    if (!enabled || !ctx) return;
    const s = clamp(speed);
    if (s < .018 || !allow('rub', .201 - s * .102)) return;
    const level = (.12 + Math.sqrt(s) * .37) *
      (ctx.currentTime - (last.press ?? -1) < .095 ? .48 : 1);
    const rate = .78 + .41 * s;
    const id = kind === 'foam' ? 'sponge' : kind === 'cream' ? 'squish' :
      kind === 'jelly' ? 'wash' : Math.random() < .68 ? 'knead' : 'wash';
    play(id, x, level, rate, 0, .311 - .107 * s);
    filmSound(currentBag, 'rub', x, level * 1.64, .87 + s * .27, .01);
    if (kind === 'jelly' && Math.random() < .37) play('squish', x, level * .62, 1.21, .009, .139);
  }

  function release(kind, x, force = .5) {
    if (!enabled || !ctx || !allow('release', .052)) return;
    const f = clamp(force);
    const level = (.37 + .33 * f) * (ctx.currentTime - (last.press ?? -1) < .074 ? .69 : 1);
    if (kind === 'foam') {
      play('air', x, level * .71, 1.09 - .23 * f, 0, .67);
    } else {
      const gel = kind === 'jelly';
      play(gel || kind === 'fruit' ? 'pop' : 'suck', x, level * (gel ? .89 : .75),
           (gel ? 1.13 : 1) - f * .19, .007, gel ? .313 : .21);
    }
    filmSound(currentBag, 'release', x, level * 1.36, 1.16, .012);
  }

  function change() {
    if (!unlock() || !allow('change', .105)) return;
    stopPreview();
    filmSound(currentBag, 'press', .44, .48, .97);
    play('pop', .55, .5, 1.22, .036, .148);
  }

  window.SquishAudio = { enable, unlock, press, crack, rub, release, change, setBag, previewBag };
})();
