// 音はすべてその場で合成（音源ファイルなし・曲はオリジナル）。最初のタップで unlock() を呼ぶ
const Sound = (() => {
  let c, out, hall, duckG, nb;
  const unlock = () => {
    try { if (navigator.audioSession) navigator.audioSession.type = 'playback'; } catch {}   // iPhoneの消音スイッチがオンでも鳴らす
    if (!c) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return; c = new A();
      out = c.createDynamicsCompressor(); out.threshold.value = -16; out.ratio.value = 6;
      const pre = c.createGain(), lim = c.createWaveShaper(), cv = new Float32Array(2049); pre.gain.value = .4; for (let i = 0; i < 2049; i++) cv[i] = .93 * Math.tanh((i / 1024 - 1) * 2.5); lim.curve = cv; out.connect(pre).connect(lim).connect(c.destination);   // 音割れ防止
      nb = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const a = nb.getChannelData(0); for (let i = 0; i < a.length; i++) a[i] = Math.random() * 2 - 1;
      const n = Math.floor(c.sampleRate * 1.8), ir = c.createBuffer(2, n, c.sampleRate); for (let h = 0; h < 2; h++) { const d = ir.getChannelData(h); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n) ** 3; }   // ホールの響き
      hall = c.createConvolver(); hall.buffer = ir; const w = c.createGain(); w.gain.value = .22; hall.connect(w).connect(out);
      duckG = c.createGain(); duckG.connect(out); const s = c.createGain(); s.gain.value = .5; duckG.connect(s).connect(hall);
    }
    if (c.state !== 'running') c.resume().catch(() => {});
  };
  const hz = (m) => 440 * 2 ** ((m - 69) / 12);
  // ---- 楽器。t は絶対時刻、D はつなぎ先 ----
  const env = (t, d, v, at, D) => { const g = c.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(v, t + at); g.gain.setValueAtTime(v, t + Math.max(at, d * .7)); g.gain.linearRampToValueAtTime(.0001, t + d); g.connect(D); return g; };
  const osc = (type, f, t, d, D, to, det = 0) => { const o = c.createOscillator(); o.type = type; o.detune.value = det; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + d); o.connect(D); o.start(t); o.stop(t + d + .03); };
  const hiss = (t, d, v, type, f, D, up) => { const s = c.createBufferSource(), l = c.createBiquadFilter(), g = c.createGain(); s.buffer = nb; s.loop = true; l.type = type; l.frequency.setValueAtTime(f, t); if (up) l.frequency.exponentialRampToValueAtTime(up, t + d);
    g.gain.setValueAtTime(up ? .001 : v, t); g.gain.exponentialRampToValueAtTime(up ? v : .001, t + d); s.connect(l).connect(g).connect(D); s.start(t, Math.random()); s.stop(t + d + .02); };
  const I = {
    brass(ms, t, d, v, D) { const l = c.createBiquadFilter(); l.type = 'lowpass'; l.Q.value = 1; l.frequency.setValueAtTime(700, t); l.frequency.linearRampToValueAtTime(4200, t + .05); l.frequency.linearRampToValueAtTime(1900, t + d); l.connect(env(t, d, v, .02, D)); for (const m of ms) for (const x of [-9, 8]) osc('sawtooth', hz(m), t, d, l, 0, x); },
    str(ms, t, d, v, D) { const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 3000; l.connect(env(t, d, v, Math.min(.12, d * .25), D)); for (const m of ms) for (const x of [-13, 12]) osc('sawtooth', hz(m), t, d, l, 0, x); },
    bass(m, t, d, v, D) { const l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.setValueAtTime(1100, t); l.frequency.exponentialRampToValueAtTime(260, t + d); const g = env(t, d, v, .006, D); l.connect(g); osc('sawtooth', hz(m), t, d, l); osc('square', hz(m), t, d, l, 0, 6); },
    bell(m, t, d, v, D) { const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); g.connect(D); osc('triangle', hz(m), t, d, g); osc('sine', hz(m) * 4, t, d * .3, g); },
    kick(t, v, D) { const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .24); g.connect(D); osc('sine', 165, t, .24, g, 44); hiss(t, .02, v * .4, 'highpass', 2500, D); },
    snare(t, v, D) { hiss(t, .17, v, 'highpass', 1500, D); const g = env(t, .1, v * .6, .003, D); osc('triangle', 220, t, .1, g, 130); },
    clap(t, v, D) { for (const x of [0, .012, .026]) hiss(t + x, x ? .13 : .02, v, 'bandpass', 1500, D); },
    hat(t, v, D) { hiss(t, .045, v, 'highpass', 8000, D); },
    crash(t, v, D) { hiss(t, 1.9, v, 'highpass', 4200, D); hiss(t, .5, v * .7, 'bandpass', 2400, D); },
    timp(m, t, v, D) { const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + .75); g.connect(D); osc('sine', hz(m) * 1.25, t, .75, g, hz(m)); osc('triangle', hz(m) * 1.5, t, .3, g); hiss(t, .06, v * .5, 'lowpass', 900, D); },
  };
  // ---- 効果音（全員のスマホでも鳴る）。スマホの小さいスピーカーでも聞こえるよう中高音を入れる ----
  const fxBus = () => { const g = c.createGain(); g.gain.value = .9; g.connect(out); const s = c.createGain(); s.gain.value = .6; g.connect(s).connect(hall); return g; };
  const roll = (t, d, D, v = .3) => { for (let x = 0; x < d; x += .042) hiss(t + x, .06, v * (.35 + .65 * x / d), 'bandpass', 900 + 900 * x / d, D); for (let x = 0; x < d; x += .084) I.timp(38, t + x, v * .55 * (.3 + .7 * x / d), D); };
  const boom = (t, D, v = 1) => { I.crash(t, .5 * v, D); I.kick(t, .9 * v, D); I.timp(36, t, .8 * v, D); };
  const S = {
    alarm(t, D) { boom(t, D); for (let i = 0; i < 6; i++) { I.brass([i % 2 ? 75 : 69, i % 2 ? 63 : 57], t + i * .22, .2, .13, D); I.snare(t + i * .22 + .11, .22, D); } hiss(t + 1.0, 1.1, .4, 'bandpass', 500, D, 6000); I.brass([50, 57, 62, 65, 69, 74], t + 1.35, .75, .1, D); I.crash(t + 1.35, .4, D); },
    roll(t, D) { roll(t, 2.45, D, .34); for (let i = 0; i < 30; i++) I.str([57 + Math.floor(i / 3), 60 + Math.floor(i / 3)], t + i * .08, .075, .05 + i * .0022, D); },
    hit(t, D) { boom(t, D); I.brass([48, 55, 60, 64, 67, 72], t, .16, .12, D); I.brass([48, 55, 60, 64, 67, 72], t + .2, .12, .11, D); I.brass([50, 57, 62, 66, 69, 74], t + .36, 1.2, .12, D); I.crash(t + .36, .45, D); },
    skull(t, D) { boom(t, D); [[63, 57], [62, 56], [61, 55]].forEach((m, i) => I.brass(m, t + .25 + i * .34, .31, .17, D)); I.brass([60, 54, 48], t + 1.27, 1.2, .16, D); const g = env(t + 1.27, 1.2, .14, .02, D); osc('sawtooth', 262, t + 1.27, 1.2, g, 98); },
    out(t, D) { I.crash(t, .35, D); [67, 67, 67, 72].forEach((m, i) => I.brass([m, m - 5, m - 12], t + [0, .11, .22, .34][i], i === 3 ? .9 : .1, .13, D)); [84, 88, 91, 96, 100, 103].forEach((m, i) => I.bell(m, t + .4 + i * .07, .5, .13, D)); I.timp(48, t + .34, .6, D); },
    done(t, D) { I.brass([60, 64, 67], t, .1, .13, D); I.brass([65, 69, 72], t + .13, .4, .13, D); I.crash(t + .13, .25, D); },
    end(t, D) { roll(t, 2.7, D, .36); I.str([38, 45, 50], t, 2.7, .1, D); },
    king(t, D) { boom(t, D); I.brass([51, 58, 63, 67, 70], t, .5, .13, D); I.brass([49, 56, 61, 65, 68], t + .55, .3, .12, D); I.brass([51, 58, 63, 67, 70, 75], t + .9, 1.7, .14, D); boom(t + .9, D); roll(t + .9, 1.4, D, .2); },
    flip(t, D) { hiss(t, .4, .5, 'bandpass', 700, D, 5000); boom(t + .42, D, .8); I.brass([54, 57, 60, 63], t + .42, .8, .13, D); },
    open(t, D) { roll(t, 1.15, D, .34); hiss(t, 1.15, .35, 'bandpass', 400, D, 7000); boom(t + 1.2, D); [[50, 57, 62, 65, 69], [48, 55, 60, 64, 67], [46, 53, 58, 62, 65], [45, 57, 61, 64, 69, 73]].forEach((m, i) => { I.brass(m, t + 1.2 + [0, .3, .6, .9][i], i === 3 ? 1.3 : .26, .12, D); I.timp(m[0] - 12, t + 1.2 + [0, .3, .6, .9][i], .6, D); }); I.crash(t + 2.1, .5, D); },
    stamp(t, D) { boom(t, D, .7); I.brass([50, 57, 62, 66], t, .14, .13, D); I.brass([52, 59, 64, 68], t + .17, .55, .13, D); },
    duel(t, D) { [0, .8, 1.6].forEach((x, i) => { boom(t + x, D); I.brass([36, 48, 51 + i, 55 + i, 60 + i], t + x, .6, .13, D); }); roll(t + 2.2, .9, D, .3); },
  };
  // ---- BGM（テレビ役の画面だけ）。1小節16マス ----
  const CH = { m: [0, 3, 7], M: [0, 4, 7], 7: [0, 4, 10], d: [0, 3, 6] };
  const chord = (r, q, o) => CH[q].map((x) => { let m = o + r + x; while (m > o + 11) m -= 12; return m; });
  const at = (s, k) => s[k] && s[k] !== '.';
  const mel = (line, bar, k) => line[bar % line.length].find((n) => n[0] === k);   // [マス, 音, 長さ]
  const TR = {
    lobby: { bpm: () => 126, vol: .42, prog: [[5, 'M'], [2, 'm'], [10, 'M'], [0, '7'], [5, 'M'], [9, 'm'], [7, 'm'], [0, '7']],
      line: [[[0, 72, 2], [3, 72, 1], [6, 77, 3], [10, 76, 2], [12, 74, 3]], [[0, 74, 5], [8, 69, 2], [10, 72, 2], [12, 74, 3]], [[0, 77, 2], [3, 77, 1], [6, 79, 3], [10, 77, 2], [12, 74, 3]], [[0, 76, 6], [8, 72, 2], [12, 76, 3]], [[0, 72, 2], [3, 72, 1], [6, 77, 3], [10, 79, 2], [12, 81, 3]], [[0, 81, 5], [8, 79, 2], [10, 77, 2], [12, 76, 3]], [[0, 74, 2], [4, 77, 2], [8, 82, 4], [12, 81, 3]], [[0, 79, 2], [4, 76, 2], [8, 72, 6]]],
      play(b, k, t, d, r, q, D) { if (k % 4 === 0) I.kick(t, .6, D); if (k % 8 === 4) { I.snare(t, .28, D); I.clap(t, .3, D); } if (k % 2 === 0) I.hat(t, k % 4 === 2 ? .22 : .1, D); if (k % 2 === 0) I.bass(36 + r + (k % 4 === 2 ? 12 : 0) - (r > 6 ? 12 : 0), t, d * 1.8, .24, D); if (at('..x..x....x..x..', k)) I.brass(chord(r, q, 60), t, d * 1.3, .05, D); const n = mel(this.line, b, k); if (n) (b % 16 < 8 ? I.brass([n[1]], t, d * n[2], .13, D) : (I.bell(n[1] + 12, t, .4, .2, D), I.str([n[1]], t, d * n[2], .08, D))); } },
    play: { bpm: (l) => 112 + 26 * l, vol: .55, prog: [[2, 'm'], [2, 'm'], [10, 'M'], [9, '7'], [2, 'm'], [7, 'm'], [4, 'd'], [9, '7']],
      line: [[[0, 74, 3], [3, 77, 3], [6, 81, 5], [12, 80, 2], [14, 81, 2]], [[0, 77, 6], [8, 74, 3], [12, 76, 3]], [[0, 77, 3], [3, 82, 3], [6, 86, 5], [12, 82, 3]], [[0, 76, 8], [10, 73, 2], [12, 76, 3]], [[0, 74, 3], [3, 77, 3], [6, 81, 5], [12, 86, 3]], [[0, 86, 3], [4, 82, 3], [8, 79, 7]], [[0, 79, 3], [3, 76, 3], [6, 82, 5], [12, 79, 3]], [[0, 81, 6], [8, 85, 2], [10, 85, 2], [12, 85, 3]]],
      play(b, k, t, d, r, q, D) { const full = b % 16 >= 1, hot = b % 16 >= 4; const o = [0, 12, 7, 12, 3, 12, 7, 12][k % 8] + ((q === 'M' || q === '7') && k % 8 === 4 ? 1 : 0) - (q === 'd' && k % 4 === 2 ? 1 : 0); I.bell(62 + ((r - 2 + 12) % 12) + o - 12, t, .16, k % 4 === 0 ? .2 : .12, D);
        if (at('x..x..x...x.x...', k)) I.bass(38 + ((r - 2 + 12) % 12), t, d * 2.2, .34, D); if (k === 0) I.str(chord(r, q, 57), t, d * 16, .045, D); if (at('x.....x...x.....', k) || (full && k % 4 === 0)) I.kick(t, .6, D);
        if (full) { if (k % 8 === 4) I.snare(t, .36, D); I.hat(t, k % 4 === 2 ? .2 : .07, D); } if (b % 4 === 3 && k >= 12) I.snare(t, .15 + (k - 12) * .06, D); if (b % 8 === 0 && k === 0 && b) I.crash(t, .3, D); if (at('......x......x..', k) && b % 2) I.brass(chord(r, q, 57), t, d * 1.4, .07, D);
        const n = hot && mel(this.line, b, k); if (n) I.brass([n[1], n[1] - 12], t, d * n[2], .1, D); } },
    duel: { bpm: () => 152, vol: .62, prog: [[0, 'm'], [0, 'm'], [8, 'M'], [10, 'M'], [0, 'm'], [5, 'm'], [8, 'M'], [7, '7']],
      line: [[[0, 72, 6], [6, 75, 2], [8, 79, 7]], [[0, 77, 3], [4, 75, 3], [8, 74, 3], [12, 75, 3]], [[0, 80, 6], [6, 79, 2], [8, 75, 7]], [[0, 77, 7], [8, 82, 7]], [[0, 84, 6], [6, 82, 2], [8, 79, 7]], [[0, 80, 3], [4, 79, 3], [8, 77, 3], [12, 80, 3]], [[0, 79, 7], [8, 75, 7]], [[0, 74, 7], [8, 79, 3], [12, 83, 3]]],
      play(b, k, t, d, r, q, D) { const go = b >= 1, c3 = chord(r, q, 60); if (!go) { if (k === 0 || k === 3 || k === 8 || k === 11) { I.kick(t, 1, D); I.timp(36, t, .35, D); } if (k === 0) I.str([72, 73], t, d * 16, .035, D); return; }
        I.str([c3[[0, 1, 2, 1][k % 4]] + (k % 8 > 3 ? 12 : 0)], t, d * .9, .1, D); if (k % 2 === 0) I.bass(36 + r - (r > 6 ? 12 : 0) + (k % 8 === 6 ? 12 : 0), t, d * 1.7, .32, D); if (k % 4 === 0) I.kick(t, .7, D); if (at('x..x..x.x..x..xx', k)) I.timp(36 + (r % 12) - (r > 6 ? 12 : 0), t, .4, D); if (k % 8 === 4) I.snare(t, .42, D); if (k % 2) I.hat(t, .12, D); if (b % 4 === 2 && k === 0) I.crash(t, .35, D);
        if (at('x..x..x.........', k)) I.brass(chord(r, q, 48), t, d * 1.6, .08, D); const n = b >= 2 && mel(this.line, b, k); if (n) { I.brass([n[1], n[1] - 12], t, d * n[2], .1, D); I.str([n[1] + 12], t, d * n[2], .04, D); } } },
    swap: { bpm: () => 164, vol: .5, prog: [[7, 'M'], [7, 'M'], [2, '7'], [7, 'M'], [0, 'M'], [7, 'M'], [2, '7'], [7, 'M']],   // 手札を渡している間の、せわしない曲
      line: [[[0, 79, 2], [2, 83, 2], [4, 86, 2], [6, 83, 2], [8, 88, 2], [10, 86, 2], [12, 83, 3]], [[0, 79, 2], [2, 78, 2], [4, 79, 2], [6, 81, 2], [8, 83, 4], [12, 79, 3]], [[0, 81, 2], [2, 84, 2], [4, 88, 2], [6, 84, 2], [8, 90, 2], [10, 88, 2], [12, 84, 3]], [[0, 83, 2], [2, 82, 2], [4, 83, 2], [6, 86, 2], [8, 91, 6]], [[0, 88, 2], [2, 87, 2], [4, 88, 2], [6, 91, 2], [8, 88, 2], [10, 84, 2], [12, 79, 3]], [[0, 86, 2], [2, 85, 2], [4, 86, 2], [6, 91, 2], [8, 86, 2], [10, 83, 2], [12, 79, 3]], [[0, 81, 2], [2, 83, 2], [4, 84, 2], [6, 85, 2], [8, 86, 2], [10, 88, 2], [12, 90, 3]], [[0, 91, 3], [4, 86, 3], [8, 79, 5]]],
      play(b, k, t, d, r, q, D) { if (k % 4 === 0) { I.bass(31 + ((r - 7 + 12) % 12) + (k % 8 ? 7 : 0), t, d * 1.8, .32, D); I.kick(t, .5, D); } if (k % 4 === 2) { I.brass(chord(r, q, 60), t, d * .9, .06, D); I.snare(t, .22, D); } I.hat(t, .06, D); const n = mel(this.line, b, k); if (n) { I.bell(n[1], t, .22, .32, D); if (b % 16 >= 8) I.brass([n[1] - 12], t, d * n[2] * .7, .08, D); } if (b % 8 === 0 && k === 0) I.crash(t, .25, D); } },
    king: { bpm: () => 104, vol: .5, prog: [[3, 'M'], [10, 'M'], [0, 'm'], [7, 'm'], [8, 'M'], [3, 'M'], [5, 'm'], [10, '7']],   // 最弱王の、むだに立派な行進曲
      line: [[[0, 75, 3], [3, 75, 1], [4, 79, 4], [8, 82, 7]], [[0, 80, 3], [4, 79, 3], [8, 77, 7]], [[0, 79, 3], [3, 79, 1], [4, 75, 4], [8, 84, 7]], [[0, 82, 7], [8, 79, 7]], [[0, 80, 3], [3, 80, 1], [4, 84, 4], [8, 87, 7]], [[0, 82, 3], [4, 79, 3], [8, 75, 7]], [[0, 77, 3], [4, 80, 3], [8, 79, 3], [12, 77, 3]], [[0, 77, 7], [8, 74, 3], [12, 77, 3]]],
      play(b, k, t, d, r, q, D) { if (k % 8 === 0) { I.kick(t, .6, D); I.timp(36 + r - (r > 6 ? 12 : 0), t, .4, D); } if (k % 8 === 4 || at('..........x.xxxx', k)) I.snare(t, k % 8 === 4 ? .3 : .14, D); if (k % 4 === 0) I.bass(36 + r - (r > 6 ? 12 : 0) - (k % 8 ? 5 : 0), t, d * 3, .26, D); if (k === 0) { I.str(chord(r, q, 60), t, d * 15.5, .05, D); if (b % 4 === 0) I.crash(t, .3, D); } const n = mel(this.line, b, k); if (n) I.brass([n[1], n[1] - 12], t, d * n[2], .12, D); } },
  };
  let mode = 0, level = 0, step = 0, next = 0, bus = null;
  setInterval(() => {
    if (!mode || !c || c.state !== 'running') return; const T = TR[mode];
    if (!bus) { bus = c.createGain(); bus.gain.value = T.vol; bus.connect(duckG); }
    if (next < c.currentTime) next = c.currentTime + .05;
    while (next < c.currentTime + .35) { const d = 60 / T.bpm(level) / 4, b = Math.floor(step / 16), [r, q] = T.prog[b % T.prog.length]; T.play(b, step % 16, next, d, r, q, bus); step++; next += d; }
  }, 80);
  const bgm = (m, l = 0) => { level = l; if (m === mode) return; mode = m; step = 0; next = 0; if (bus) { const b = bus; bus = null; b.gain.setTargetAtTime(0, c.currentTime, .05); setTimeout(() => b.disconnect(), 700); } };
  const duck = (on) => { if (duckG) duckG.gain.setTargetAtTime(on ? .42 : 1, c.currentTime, on ? .06 : .25); };   // 実況がしゃべる間だけBGMを下げる
  const play = (n) => { if (c && c.state === 'running') { const D = fxBus(); S[n](c.currentTime + .02, D); setTimeout(() => D.disconnect(), 7000); } };
  return { unlock, play, bgm, duck };
})();
