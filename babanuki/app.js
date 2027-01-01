const $ = (q) => document.querySelector(q), app = $('#app'), fx = $('#fx'), qs = new URLSearchParams(location.search);
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), wait = (ms) => new Promise((r) => setTimeout(r, ms));
const slot = qs.get('p') ? '-' + qs.get('p') : '';   // ?p=2 を付けると、1台の中で別人として試せる
const store = { get: (k) => { try { return localStorage.getItem(k + slot); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k + slot, v); } catch {} } };
let token = store.get('token'); if (!token) { token = [...crypto.getRandomValues(new Uint8Array(16))].map((b) => b.toString(16).padStart(2, '0')).join(''); store.set('token', token); }
const FACE = { R1: ['➡', '右 1'], L1: ['⬅', '左 1'], R2: ['➡', '右 2'], L2: ['⬅', '左 2'], SKULL: ['☠', '失敗'] };
const KIND = { pre: '予選', final: '決勝', single: '1試合勝負' };
const API = location.hostname.endsWith('github.io') ? 'https://babanuki.hitsuji-2027.workers.dev' : location.origin;   // 画面はgithub.io、部屋の通信はCloudflare
const BASE = location.origin + location.pathname.replace(/[^/]*$/, '');
const home = qs.has('k'), W = (s) => home ? s : s.replaceAll('最弱王', 'ババ王');   // 一般公開版は「ババ王」。家で遊ぶときは ?k=1 を付けると「最弱王」
const SUPPORT = 'https://ofuse.me/02d80651';   // 支援ページのURLを入れると、最初の画面と結果の画面にリンクが出る
const tv = qs.has('tv');   // テレビ・PC用の見るだけの画面
let room = (qs.get('r') || '').toLowerCase(), ws, st = null, entered = false, dead = '', retry = 0, busy = false;
let seen = null, seenOut = null, seenPhase = null;   // もう見せた演出
const ui = { picks: [], kind: 'single', draft: '', name: store.get('name') || '', out: null, ask: null, askAt: 0, cast: false, loud: false, owner: false };
const wide = () => tv || ui.cast;   // みんなに見える画面。秘密（使用済みかどうか・押した反応）を出さない
const mc = () => wide() || (!!st && st.host === st.me && !st.tv && !ui.mute);   // 実況とBGMを流す端末。大きい画面がなければ進行役のスマホ
const send = (o) => { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); };
const nm = (id) => esc(st.players.find((p) => p.id === id)?.name ?? '？'), buzz = (p) => { try { navigator.vibrate?.(p); } catch {} };

let lock; const awake = async () => { try { if (!lock || lock.released) lock = await navigator.wakeLock?.request('screen'); } catch {} };
document.addEventListener('visibilitychange', () => { if (!document.hidden && entered) { Sound.unlock(); awake(); if (ws?.readyState !== 1 && ws?.readyState !== 0) connect(); } });
document.addEventListener('pointerdown', () => { if (entered) { Sound.unlock(); awake(); } });
document.addEventListener('contextmenu', (e) => e.preventDefault());

let timer; function connect() {
  clearTimeout(timer); if (dead) return;
  const w = ws = new WebSocket(`${API.replace('http', 'ws')}/ws/${room}`); let last = Date.now();
  const beat = setInterval(() => { if (Date.now() - last > 25000) { clearInterval(beat); w.close(); drop(); } else if (w.readyState === 1) w.send('{"t":"ping"}'); }, 8000);
  const drop = () => { clearInterval(beat); if (w !== ws || dead) return; ws = null; $('#net').hidden = false; timer = setTimeout(connect, Math.min(5000, 500 * 2 ** retry++)); };
  w.onopen = () => w.send(JSON.stringify(tv ? { t: 'watch', token, host: ui.owner } : { t: 'hello', token, name: ui.name }));
  w.onclose = drop;
  w.onmessage = (e) => {
    if (w !== ws) return; last = Date.now(); const m = JSON.parse(e.data);
    if (m.t === 'state') { retry = 0; $('#net').hidden = true; st = m; update(); }
    if (m.t === 'noroom') { dead = 'この部屋は見つかりませんでした。終わった部屋か、URLが途中で切れています。'; render(); }
    if (m.t === 'kicked') { dead = '進行役がこの部屋から外しました。'; render(); }
    if (m.t === 'needname') { entered = false; dead = ''; ws = null; w.close(); st = null; render('入れませんでした。名前を確認してください（1部屋20人まで）。'); }
  };
}

const show = (cls, html) => { fx.className = cls; fx.innerHTML = W(html); fx.hidden = false; };
const T = (t, c = '') => `<span class="telop ${c}" ${[...t].length > 5 ? `style="font-size:min(var(--fs),${(78 / [...t].length).toFixed(1)}vw)"` : ''} data-t="${esc(t)}">${esc(t)}</span>`;   // 金の極太テロップ
const san = (n) => /(さん|ちゃん|くん|さま|君|様|先生)$/.test(n) ? n : n + 'さん';   // 「おじいちゃんさん」を防ぐ
const raw = (id) => st.players.find((p) => p.id === id)?.name ?? '？';
const JOKER = '<svg class="joker" viewBox="0 0 100 120" aria-hidden="true"><path d="M50 40C40 8 18 6 8 26c10-4 16 2 18 26h48c2-24 8-30 18-26C82 6 60 8 50 40Z" fill="#d4212b"/><path d="M50 40C44 20 34 12 26 12c12 8 14 24 14 40h20c0-16 2-32 14-40-8 0-18 8-24 28Z" fill="#6a1fa0"/><circle cx="8" cy="28" r="6" fill="#ffc53d"/><circle cx="92" cy="28" r="6" fill="#ffc53d"/><path d="M24 52h52v22c0 20-12 34-26 34S24 94 24 74Z" fill="#fff3df"/><path d="M34 66l10 4-10 4zM66 66l-10 4 10 4z" fill="#1a1020"/><circle cx="50" cy="78" r="5" fill="#d4212b"/><path d="M32 84c8 16 28 16 36 0-10 7-26 7-36 0Z" fill="#1a1020"/><path d="M22 50h56v8H22z" fill="#ffc53d"/></svg>';
// 声は1台だけ（大きい画面か、なければ進行役のスマホ）。who: 'j'=実況（速くて高い） 'n'=ナレーター（低くてゆっくり）。soft=しゃべっている途中なら割り込まない
let uttr = null; const say = (t, who = 'j', soft = false) => {
  if (!mc() || !ui.loud) return;
  try {
    if (soft && speechSynthesis.speaking) return;
    const vs = speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').startsWith('ja')).sort((a, b) => /Natural/.test(b.name) - /Natural/.test(a.name)); if (!vs.length) return;
    const man = vs.find((v) => /Keita|Ichiro|Otoya|Hattori/.test(v.name)), woman = vs.find((v) => /Nanami|Kyoko|Haruka|Sayaka|Ayumi|Google/.test(v.name)) || vs[0];
    const u = new SpeechSynthesisUtterance(W(t)); u.voice = who === 'j' ? man || woman : woman; u.lang = 'ja-JP'; u.rate = who === 'j' ? 1.3 : 1; u.pitch = who === 'j' ? 1.2 : .6; u.volume = 1;
    u.onstart = () => { if (uttr === u) Sound.duck(true); }; u.onend = u.onerror = () => { if (uttr === u) { uttr = null; Sound.duck(false); } };
    speechSynthesis.cancel(); uttr = u; speechSynthesis.speak(u);
  } catch {}
};
try { speechSynthesis.getVoices(); } catch {}
const prime = () => { try { const u = new SpeechSynthesisUtterance(' '); u.volume = 0; speechSynthesis.speak(u); } catch {} };   // iPhoneは最初の1回をタップの中でしゃべらせておかないと声が出ない
const cube = (front, c) => { const o = ['R1', 'L1', 'R2', 'L2', 'SKULL', 'R1'].filter((f, i, l) => f !== front || l.indexOf(f) !== i); while (o.length < 5) o.push('L1');
  return `<div class="stage3d"><div class="cube ${c}">${[front, ...o.slice(0, 5)].map((f, i) => `<div class="face f${i} ${f === 'SKULL' ? 'sk' : ''}"><i>${FACE[f][0]}</i>${FACE[f][1]}</div>`).join('')}</div></div>`; };
async function update() {
  const g = st.game, x = g?.shuffle;
  if (seen === null) { seen = x && x.age > 7000 ? x.n : x ? x.n - 1 : 0; seenOut = g?.out.length ?? 0; seenPhase = st.phase; }   // 途中から入った人には昔の演出を出さない
  document.fonts?.load('40px "Dela Gothic One"', st.players.map((p) => p.name).join('') + 'シャッフルタイム最弱王決定戦一騎打ち交換なし右左へ人分誰だ決勝進出予選あがり番抜け運命の1234567890VS！？').catch(() => {});
  if (ui.ask && (st.phase !== 'play' || g.out.includes(ui.ask) || (x && !x.done))) ui.ask = null;
  render(); if (busy) return; busy = true;
  try { for (;;) {
    const g = st.game, x = g?.shuffle;
    if (st.phase === 'play' && seenPhase === 'lobby') { seenPhase = 'play'; seenOut = 0; await openShow(g); continue; }
    if (x && x.n > seen) { seen = x.n; await shuffleShow(x); continue; }
    const n = g?.out.length ?? 0;
    if (n > seenOut && !(st.phase === 'result' && seenOut === n - 1)) { await outShow(g, seenOut++); continue; }
    if (st.phase === 'result' && seenPhase !== 'result') { seenPhase = 'result'; seenOut = n; await endShow(g); continue; }
    seenPhase = st.phase; seenOut = n; break;
  } } finally { busy = false; paintFx(); }
}
const pick = (l) => l[Math.floor(Math.random() * l.length)];
// 選手紹介の二つ名。席順から決めるので、全員の画面で同じになる
const ALIAS = ['ポーカーフェイスの魔術師', '笑顔の裏に何かある', '無言の勝負師', '運だけで生きてきた', '目が泳ぐ天才', '静かなる策士', '土壇場に強い', '今年いちばんの強運', '疑われやすい', 'まさかの大本命', '勝負の鬼'];
const alias = (g, i) => ALIAS[([...g.seats.join('')].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7) + i) % ALIAS.length];
let shown = '';
let shuffles = 0;   // この試合で何回目のシャッフルか
async function openShow(g) {
  shuffles = 0; Sound.bgm(0); Sound.play('open'); const fin = g.kind === 'final';
  show('curtain', `${JOKER}${T('ババ抜き', 'sm')}${T(fin ? '運命の決勝戦' : g.kind === 'pre' ? '最弱王 予選' : '最弱王決定戦', 'lg')}`); await wait(1300);
  say(fin ? 'ババ抜き最弱王、運命の決勝戦！' : g.kind === 'pre' ? 'ババ抜き最弱王、予選！' : 'ババ抜き、最弱王、決定戦！', 'n'); await wait(3100);
  const gap = g.seats.length > 5 ? 2300 : 2700;
  const host = !!st.me && st.host === st.me, skipped = () => !st.game || st.game.skip;
  for (const [i, id] of g.seats.entries()) {   // 声と同じ人を、全員の画面に出す
    if (skipped()) break; const own = !wide() && id === st.me; if (mc()) Sound.play('stamp'); if (own) buzz(120); say(`${alias(g, i)}、${raw(id)}！`);
    show(own ? 'intro own' : 'intro', `<h2>エントリー ${i + 1}</h2>${T(alias(g, i), 'sm')}${T(raw(id), 'xl')}${own ? '<p class="you">あなたです！</p>' : ''}${host ? '<button class="small skip" data-a="skip">紹介を飛ばす</button>' : ''}`);
    for (let t = 0; t < gap && !skipped(); t += 100) await wait(100);
  }
  Sound.play('hit'); say('さあ、ゲーム、スタートだー！'); show('curtain', T('スタート！', 'xl')); await wait(1900);
}
async function shuffleShow(x) {
  shuffles++; Sound.bgm(0); Sound.play('alarm'); buzz([200, 100, 200, 100, 400]);
  say(shuffles === 1 ? '全員ストップ！シャッフルターイム！' : pick(['全員ストップ！またまた、シャッフルターイム！', `全員ストップ！${shuffles}回目の、シャッフルターイム！`]));
  show('alert', `<div class="beam"></div><div class="tape">SHUFFLE　シャッフル発動　SHUFFLE　シャッフル発動</div>${T('シャッフル', 'xl')}${T('タイム！', 'xl')}<h2 class="stop">全員ストップ！<small>引きかけのカードは、元に戻す</small></h2>`); await wait(2800);
  Sound.play('roll'); show('curtain', cube(x.face, 'spin') + T('運命のサイコロ…', 'sm')); await wait(700); say('運命の、サイコロは！'); await wait(1800);
  const sk = x.face === 'SKULL', dir = FACE[x.face][1]; Sound.play(sk ? 'skull' : 'hit'); buzz(sk ? 600 : 200);
  say(sk ? pick(['ドクロだー！交換なし！押した人は、今、真っ青だ！', 'なんと、ドクロ！交換なし！これは痛い！']) : `${way(x.face)}に、${dir[0]}へ、${dir[2]}人分！全員、手札を丸ごと、${dir[0]}へ渡せー！${shuffles === 1 ? '受け取ったら、スマホのボタンを押してくれ！' : ''}`);
  show(sk ? 'skull' : 'curtain', cube(x.face, 'stop') + T(sk ? '交換なし！' : `${dir[0]}へ ${dir[2]}人分！`, 'lg') + (sk ? '' : T(way(x.face), 'sm'))); await wait(sk ? 2200 : 2200); if (sk) await resumeView('手札はそのまま');
}
const nextTurn = (a, b) => `<h2>次の番</h2>${T(raw(a), 'xl')}<div class="nextline">${spin(false)}<span>左どなりの <b>${san(nm(b))}</b> から1枚引く</span></div>${a === st.me && !wide() ? '<p class="you">あなたの番です！</p>' : b === st.me && !wide() ? '<p class="you">あなたが引かれます</p>' : ''}`;
async function resumeShow(t) { busy = true; await resumeView(t); busy = false; fx.hidden = true; update(); }
async function resumeView(t) {   // シャッフルのあと、どこから再開するか
  const g = st.game, me = !wide() && g.seats.includes(st.me) && !g.out.includes(st.me); show('turnshow', `<h2>${t}</h2>${T('再開！', 'xl')}<div class="nextline"><span><b>止まったときに番だった人</b>から<br>左どなりの人のカードを引く</span></div>${me ? `<p class="you">あなたが引く相手<br><span class="nb">${san(nm(prey(st.me)))}</span></p>` : ''}`); await wait(3600);
}
async function outShow(g, i) {
  const id = g.out[i], rest = g.seats.filter((s) => !g.out.slice(0, i + 1).includes(s)), n = san(raw(id));
  Sound.bgm(0); Sound.play('out'); buzz(80); say(rest.length === 2 ? `${n}、ぎりぎりで脱出ー！` : i === 0 ? `あがったー！${n}、堂々の、1番抜け！` : pick([`${n}、あがったー！残り、${rest.length}人！`, `ここで${n}が、脱出成功！残り、${rest.length}人！`]));
  show('safe', `<div class="beam gold"></div><h2>${i + 1}番抜け</h2>${T(raw(id), 'xl')}${T('あがり！', 'sm')}`); await wait(2600);
  const k = g.seats.indexOf(id), ord = [...g.seats.slice(k + 1), ...g.seats.slice(0, k)].filter((s) => rest.includes(s)), [a, b] = ord;   // 引いた人があがっても、引かれた人があがっても、次の番は「あがった人の左どなりで残っている人」
  if (rest.length > 2) { say(`次は、${san(raw(a))}の番！`); show('turnshow', nextTurn(a, b)); await wait(3200); }
  if (rest.length === 2) { Sound.play('duel'); say(`一騎打ちだー！${raw(rest[0])}、対、${raw(rest[1])}！もう、シャッフルは使えない！`); show('duel', `<div class="vs">${T(raw(rest[0]), 'lg')}<b>VS</b>${T(raw(rest[1]), 'lg')}</div>${T('一騎打ち', 'sm')}<h2>シャッフルはもう使えない</h2><h2>次は ${nm(a)} の番</h2>`); await wait(4200); }
}
async function endShow(g) {
  const pre = g.kind === 'pre'; Sound.bgm(0); Sound.play('end'); say('最後に、ババを持っていたのは…', 'n');
  show('end', `<h2>最後にババを持っていたのは…</h2><div class="flip"><div class="flipin"><div class="back"></div><div class="front">${JOKER}</div></div></div>`); await wait(2700);
  Sound.play('flip'); fx.querySelector('.flipin')?.classList.add('open'); await wait(1500);
  Sound.play('king'); buzz(600); say(`${san(raw(g.loser))}だー！${pre ? '無念の、決勝進出！' : '最弱王、決定ー！'}`); show('end king', `<div class="beam gold"></div>${JOKER}${T(raw(g.loser), 'xl')}${T(pre ? '決勝進出…' : '最弱王 決定！', 'lg')}`); await wait(4200);
  const pr = g.pressed || []; Sound.play(pr.length ? 'alarm' : 'hit'); show('curtain reveal', `<h2>シャッフルを押していたのは…</h2>${pr.length ? pr.map((id) => T(raw(id), pr.length > 2 ? 'sm' : 'lg')).join('') : T('誰もいない！', 'lg')}`);
  say(g.pressed?.length ? `そして、シャッフルを押していたのは、${g.pressed.map((id) => san(raw(id))).join('、')}！` : 'なんと、シャッフルは、誰も押していませんでした！'); await wait(3800);
}
// 試合中の実況。みんなが知っていることだけを使う。名指しは完全にランダムで、誰が押したか・ババの場所とは無関係（このPCも知らない）
let talk = '', talkKey = '', talkN = 0, talkAt = 0; const recent = [];
function newTalk() {
  const g = st?.game; if (!g) return; const a = g.seats.filter((id) => !g.out.includes(id)), who = () => san(raw(pick(a))), last = g.out.length && san(raw(g.out.at(-1)));
  const l = a.length === 2 ? ['ババは、この2人のどちらかが持っている！', '右か、左か！運命の1枚！', '目をそらしたら負けだ！', '手が、震えているぞ！', `${who()}、ここが正念場！`, '勝てば天国、負ければ最弱王！', 'さあ引け！引くんだ！', '会場の全員が、息をのむ！']
    : ['ババを持っているのは、いったい誰だ！', `残り${a.length}人！最弱王になるのは誰だ！`, `おっと${who()}、今、目が泳いだか？`, `${who()}、その笑顔は、余裕か、演技か！`, `${who()}、やけに静かだぞ！`, `あやしい！${who()}があやしい！`, `${who()}、手札をじっと見つめている！`, 'シャッフルボタンは、1人1回だけ！', 'いつ押す？今か、まだか！', 'その1枚で、運命が変わる！', '顔に出したら負けだ！', '急に無口になった人はいないか？', shuffles ? 'ババは今、どこにいる！' : 'まだ誰も、ボタンを押していない！', last ? `${last}は、高みの見物！` : 'まだ誰もあがっていない！'];
  const same = (t) => t.replace(/^おっと|[^、！]*(さん|ちゃん|くん|さま|君|様|先生)/g, ''), c = l.filter((t) => !recent.includes(same(t))); talk = pick(c.length ? c : l); recent.push(same(talk)); if (recent.length > (a.length === 2 ? 5 : 8)) recent.shift(); talkN++;
}
const line = () => { const g = st?.game; if (!g) return ''; const k = g.seats.join() + g.out.length; if (k !== talkKey) { talkKey = k; newTalk(); } return `<span class="c${talkN % 3}"><b>実況</b>${esc(talk)}</span>`; };
setInterval(() => {
  if (busy || !fx.hidden || st?.phase !== 'play') { talkAt = Date.now() + 2500; return; } if (!mc() || Date.now() < talkAt) return;
  const duel = st.game.seats.length - st.game.out.length === 2; newTalk(); const e = $('.lower'); if (e) e.innerHTML = W(line()); if (duel || talkN % 3) say(talk, 'j', true); talkAt = Date.now() + (duel ? 6000 : 7000);
}, 300);
function music() {
  if (!st || !mc()) return Sound.bgm(0); const g = st.game, x = g?.shuffle, left = g ? g.seats.length - g.out.length : 0;
  if (st.phase === 'lobby') return Sound.bgm('lobby'); if (st.phase === 'result') return Sound.bgm('king');
  if (x && !x.done) return Sound.bgm('swap'); Sound.bgm(left === 2 ? 'duel' : 'play', g.seats.length > 3 ? g.out.length / (g.seats.length - 3) : 0);   // 人数が減るほど速くなる
}
function paintFx() {   // 演出のあと、手札を動かしている間の案内
  if (busy) return; music(); const g = st?.game, x = g?.shuffle;
  if (st?.phase !== 'play' || !x || x.done) { if (!fx.hidden && fx.className === 'go') { if (x && st.phase === 'play') { if (!x.cancelled) { Sound.play('done'); say('交換完了！止まったところから、再開だ！'); } resumeShow(x.cancelled ? '取り消しました。手札はそのまま' : '交換完了'); return; } } fx.hidden = true; return; }
  const to = x.moves.find((m) => m[0] === st.me)?.[1], from = x.moves.find((m) => m[1] === st.me)?.[0], ready = x.ready.includes(st.me), host = !!st.me && st.host === st.me;
  const left = g.seats.filter((id) => !g.out.includes(id) && !x.ready.includes(id) && st.players.some((p) => p.id === id && p.on && !p.guest)).length;
  const late = g.seats.filter((id) => !g.out.includes(id) && !x.ready.includes(id) && st.players.some((p) => p.id === id && p.on && !p.guest)).map((id) => `<span class="nb">${nm(id)}</span>`).join('、');   // まだ押していない人。押した人の秘密とは関係がない
  const got = '<button class="main got" data-a="ready">受け取った！</button>', done = `<div class="okmark">✓ OK！</div><h2>そのまま待ってください</h2>`, rest = left ? `<h2>${left > 4 ? `あと${left}人` : `まだの人：${late}`}</h2>` : '';
  const boss = host ? '<div class="row bar"><button class="small" data-a="force">待たずに進める</button><button class="small" data-a="cancel">押し間違いなので取り消す</button></div>' : '';
  const guests = x.moves.filter(([a]) => st.players.find((p) => p.id === a)?.guest).map(([a, b]) => `<p>${san(nm(a))}の手札は ${san(nm(b))}へ</p>`).join('');
  if (wide()) return show('go', `<h1>手札を ${FACE[x.face][1][0]}へ ${FACE[x.face][1][2]}人分</h1>${board(x.moves)}` + (to && !ready ? got : '<p class="how">新しい手札を受け取ったら、自分のスマホの<b>「受け取った！」</b>を押す</p>' + rest) + boss);
  show('go', (to ? `<h1 class="dir">${spin(x.face[0] === 'R', 'run')}<span>${FACE[x.face][1][0]}へ ${FACE[x.face][1][2]}人分<small>${way(x.face)}</small></span></h1>${ready ? done : `<div class="pass"><b class="step">1</b>自分の手札を全部渡す<div class="who">${san(nm(to))}へ</div></div><div class="pass"><b class="step">2</b>新しい手札を受け取る<div class="who">${san(nm(from))}から</div></div>`}` : `<h1>手札を交換中</h1>`) + (host ? guests : '')
    + (to && !ready ? `<div class="press"><b class="step">3</b>${got}</div>` : rest) + boss);
}

function qr(url) { const q = qrcode(0, 'M'); q.addData(url); q.make(); return q.createSvgTag({ cellSize: 4, margin: 0, scalable: true }); }
const joinUrl = () => `${BASE}?r=${room}${home ? '&k=1' : ''}`;
const RULE = `<details><summary>遊び方</summary><div class="stack"><p>本物のトランプでふつうにババ抜きをします。カードを配り、そろった札を捨ててから始めてください。<b>左どなりの人</b>から1枚引き、番は<b>時計回り</b>に進みます。</p>
<p>赤いボタンは、<b>ババを持っていてもいなくても、誰でも1試合に1回だけ</b>押せます。押すとサイコロが振られ、出た目の方向へ全員が手札を丸ごと渡します。ドクロなら交換なしです。</p>
<p><b>シャッフルが出たら全員ストップ。</b>引きかけのカードは元に戻します。再開は、止まったときに番だった人からです。</p><p>交換が終わったら「受け取った！」、手札がなくなったら「手札が0枚になった！」を押します。</p><p>残り2人になると、赤いボタンは使えません。最後までババを持っていた人の負けです。</p><p>スマホはテーブルの下で持つと、誰が押したか分かりにくくなります。</p></div></details>`;

const TIP = SUPPORT && !home ? `<a class="tip" href="${SUPPORT}" target="_blank" rel="noopener">作者を応援する（カンパ）</a>` : '';
const FOOT = `<p class="foot"><a href="${API}/howto.mp4" target="_blank">遊び方の動画</a>${TIP}<a href="privacy.html">プライバシー</a><a href="https://adrenaline-aniki.github.io/">作った人</a></p>`;
function render(err = '') {
  const f = document.activeElement?.id; let h;
  if (dead) h = `<h1>入れません</h1><p>${esc(dead)}</p><button class="main" data-a="home">最初の画面へ</button>`;
  else if (tv && !entered) h = `<h1>みんなで見る画面</h1><p>この端末が進行役になり、実況とBGMを流します。パソコン、タブレット、スマホのどれでも使えます。</p><p>テーブルに置くだけで遊べます。テレビにつなぐと、もっと盛り上がります。遊ぶ人は、出てくるQRを自分のスマホで読んで参加します。</p><button class="main" data-a="tvnew">部屋を作る</button>${err ? `<p role="alert">${esc(err)}</p>` : ''}<p class="sub">もう部屋がある場合は、部屋コードを入れると画面だけ映せます。</p><input id="code" maxlength="6" autocomplete="off" autocapitalize="off" aria-label="部屋コード" placeholder="部屋コード（6文字）"><button data-a="tvgo">表示する</button>`;
  else if (!entered) h = `<h1>ババ抜き<br><b>シャッフルバトル</b></h1><p>${room ? '名前を入れて参加してください。' : '本物のトランプと、みんなのスマホで遊びます。'}</p>
    <div class="stack"><label for="name"><h2>あなたの名前</h2></label><input id="name" maxlength="10" autocomplete="off" value="${esc(ui.name)}" placeholder="10文字まで"><button class="main" data-a="enter">${room ? '参加する' : '部屋を作る'}</button>${err ? `<p role="alert">${esc(err)}</p>` : ''}<p class="sub">音が出ます。音量を上げてください。iPhoneはマナーモードだと鳴らないことがあります。</p></div>${room ? '' : '<button data-a="tvhome">みんなで見る画面を別に出す</button><p class="sub">使っていないパソコンやタブレットがあるときに。なければ、上の「部屋を作る」だけで遊べます。</p>'}${RULE}${FOOT}`;
  else if (!st) h = '<h1>つないでいます…</h1>';
  else h = tv ? tvPage() : st.phase === 'lobby' ? lobby() : st.phase === 'play' ? play() : result();
  if (entered && st && !dead) h += askBox();
  app.className = st && wide() ? 'wide' : ''; app.innerHTML = W(h); document.body.className = st ? 'on-' + st.phase : ''; $('#intro').hidden = entered || tv || !!room || !!dead; if (f) document.getElementById(f)?.focus();
  const now = dead ? 'dead' : entered ? st?.phase || '' : 'top'; if (now !== shown) { shown = now; scrollTo(0, 0); }   // 場面が変わったら上から見せる（赤いボタンが隠れないように）
  paintFx();
}
const takeover = () => st.hostOn ? '' : '<button data-a="takehost">進行役がいないので代わる</button>';
const hist = () => st.history.length ? `<div><h2>歴代の最弱王</h2><ul class="list">${st.history.map((x) => `<li><span class="grow">${esc(x.name)}</span><span class="tag">${KIND[x.kind]}</span></li>`).reverse().join('')}</ul></div>` : '';
function lobby() {
  const host = st.host === st.me; ui.picks = ui.picks.filter((id) => st.players.some((p) => p.id === id));
  const tags = (p) => [p.id === st.host && '進行役', st.finals.includes(p.id) && '決勝進出', p.guest && 'スマホなし', !p.on && '切断中'].filter(Boolean).join('・');
  const li = st.players.map((p) => { const i = ui.picks.indexOf(p.id);
    return host ? `<li class="pick" data-a="pick" data-id="${p.id}"><button class="num ${i >= 0 ? 'on' : ''}" style="padding:0;min-height:44px;width:44px;height:44px" data-a="pick" data-id="${p.id}" aria-label="${esc(p.name)}を席に入れる">${i >= 0 ? i + 1 : ''}</button><span class="grow ${p.on ? '' : 'off'}">${esc(p.name)}</span><span class="tag">${tags(p)}</span>${p.id === st.me ? '' : `<button class="small" data-a="kick" data-id="${p.id}">外す</button>`}</li>`
      : `<li><span class="grow ${p.on ? '' : 'off'}">${esc(p.name)}</span><span class="tag">${tags(p)}</span></li>`; }).join('');
  return `${host ? '' : '<div class="joined"><b>✓ 参加できました</b>始まるまで、この画面のまま待ってください</div>'}<h1>参加者 ${st.players.length}人</h1><div class="qr">${qr(joinUrl())}</div><p class="sub center">カメラでQRを読むと参加できます</p><button class="small" data-a="share">QRを読めない人にリンクを送る</button>
    ${host ? `<div><h2>席順に番号をつける</h2><p class="sub">自分など誰か1人から始めて、<b>左どなりの人へ順番に</b>名前をタップ（2〜8人）。</p></div>` : ''}
    <ul class="list">${li}</ul>
    ${host ? `<div class="row"><input id="guest" class="grow" maxlength="10" autocomplete="off" placeholder="スマホがない人の名前" value="${esc(ui.draft)}"><button data-a="add">追加</button></div>
    <div class="seg">${Object.entries(KIND).map(([k, v]) => `<button data-a="kind" data-k="${k}" class="${ui.kind === k ? 'on' : ''}" aria-pressed="${ui.kind === k}">${v}</button>`).join('')}</div>
    <p class="sub">${{ single: '1試合で最弱王を決めます。', pre: '負けた人が決勝に進みます。組を替えて何試合でもできます。', final: '予選で負けた人だけで最弱王を決めます。負けると次回の決勝にもシードで入ります。' }[ui.kind]}</p>
    <div class="dock"><button class="main" data-a="start" ${ui.picks.length < 2 ? 'disabled' : ''}>${ui.picks.length < 2 ? '席順に名前をタップ' : `${ui.picks.length}人で始める`}</button></div>` : takeover()}${MC()}${TVHELP()}${hist()}${RULE}`;
}
// 回る向き。上から見て、左どなりへ＝時計回り
const way = (face) => face[0] === 'L' ? '時計回り' : '反時計回り';
const spin = (ccw, c = '') => `<svg class="spin ${ccw ? 'ccw' : ''} ${c}" viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="11"><path d="M14 50A36 36 0 0 1 73 22"/><path d="M86 50A36 36 0 0 1 27 78"/></g><path fill="currentColor" d="M64 5L93 33L58 40ZM36 95L7 67L42 60Z"/></svg>`;
const prey = (id) => { const g = st.game, a = g.seats.filter((x) => !g.out.includes(x)); return a[(a.indexOf(id) + 1) % a.length]; };   // 引く相手＝左どなりで残っている人
// 席の輪（上から見た図）。左どなり＝時計回り
function board(mv, boss) {
  const g = st.game, n = g.seats.length, at = (id) => { const t = 2 * Math.PI * g.seats.indexOf(id) / n; return [50 - 38 * Math.sin(t), 50 + 40 * Math.cos(t)]; };
  const len = Math.max(...g.seats.map((id) => raw(id).length)), k = n > 5 ? Math.min(1, 6.5 / len) : Math.min(1, 9 / len);   // 人数が多くて名前が長いときは、札が重ならないように縮める
  return `<div class="board" style="--k:${k.toFixed(2)}"><div class="turn">${mv ? `${spin(g.shuffle.face[0] === 'R', 'run')}<b>${way(g.shuffle.face)}</b>` : `${spin(false)}<b>番は時計回り</b><span>左どなりの人から引く</span>`}</div>${(mv || []).map(([a, b]) => { const [x, y] = at(a), [u, v] = at(b); return `<i class="card" style="--x:${x}%;--y:${y}%;--u:${u}%;--v:${v}%"></i>`; }).join('')}${g.seats.map((id) => { const [x, y] = at(id), o = g.out.indexOf(id), to = mv?.find((m) => m[0] === id)?.[1];
    const tag = boss && o < 0 ? 'button' : 'div';
    return `<${tag} class="seat ${o >= 0 ? 'gone' : ''}" style="left:${x}%;top:${y}%" ${tag === 'button' ? `data-a="ask" data-id="${id}"` : ''}>${nm(id)}${mv && g.shuffle.ready.includes(id) ? '<i class="tick">✓</i>' : ''}${o >= 0 ? `<small>${o + 1}番目にあがり</small>` : to ? `<small>→ ${nm(to)}</small>` : ''}</${tag}>`; }).join('')}</div>`;
}
function tvPage() {
  const boss = st.host === st.me && !!st.me, g = st.game, tap = ui.loud ? '' : '<p class="sub center">画面を1回タップすると音が出ます</p>';
  if (st.phase === 'lobby' && boss) return tvLobby(tap);
  if (st.phase === 'lobby') return `<div class="center">${T('ババ抜き 最弱王決定戦', 'sm')}</div><div class="qr">${qr(joinUrl())}</div><h2 class="center">カメラで読んで参加（${st.players.length}人）</h2><p class="names">${st.players.map((p) => esc(p.name)).join('　')}</p>${tap}`;
  if (st.phase === 'result') return `${JOKER}<div class="center">${T(raw(g.loser), 'xl')}</div><div class="center">${T(g.kind === 'pre' ? '決勝進出' : '最弱王', 'lg')}</div><p class="center">シャッフルを押したのは：${g.pressed.map(nm).join('、') || '誰もいませんでした'}</p>${boss ? '<div class="row bar"><button class="main" data-a="lobby">次の試合へ</button><button data-a="undo">最後のあがりを取り消す</button></div>' : ''}`;
  return `<h2 class="center">${KIND[g.kind]}　残り${g.seats.length - g.out.length}人</h2>${board(null, boss)}<div class="lower">${line()}</div><p class="how">手札が0枚になったら、自分のスマホの<b>「手札が0枚になった！」</b>を押す${boss && g.seats.some((id) => st.players.find((p) => p.id === id)?.guest) ? '<br>スマホがない人は、この画面の<b>名前</b>を押す' : ''}</p>${boss ? `<div class="row bar"><button class="small" data-a="undo" ${g.out.length ? '' : 'disabled'}>あがりを1つ戻す</button><button class="small" data-a="lobby">${ui.out === 'lobby' ? '本当に中止する？' : '試合を中止'}</button></div>` : ''}${tap}`;
}
function tvLobby(tap) {
  ui.picks = ui.picks.filter((id) => st.players.some((p) => p.id === id));
  const chip = (p) => { const i = ui.picks.indexOf(p.id), t = [st.finals.includes(p.id) && '決勝進出', p.guest && 'スマホなし', !p.on && '切断中'].filter(Boolean).join('・');
    return `<span class="chip ${i >= 0 ? 'on' : ''}"><button data-a="pick" data-id="${p.id}" aria-pressed="${i >= 0}"><b class="num ${i >= 0 ? 'on' : ''}">${i >= 0 ? i + 1 : ''}</b>${esc(p.name)}${t ? `<small>${t}</small>` : ''}</button><button class="x" data-a="kick" data-id="${p.id}" aria-label="${esc(p.name)}を外す">×</button></span>`; };
  return `<div class="cols"><div class="stack side">${T('ババ抜き', 'sm')}${T('最弱王決定戦', 'sm')}<div class="qr">${qr(joinUrl())}</div><h2>スマホで読んで参加</h2>${document.fullscreenEnabled && !document.fullscreenElement ? '<button class="small" data-a="full">全画面にする</button>' : ''}${tap}</div>
    <div class="stack grow"><h1>参加者 ${st.players.length}人</h1><p>誰か1人から始めて、<b>左どなりの人へ順番に</b>名前をタップ（2〜8人）</p><div class="chips">${st.players.map(chip).join('') || '<p class="sub">まだ誰もいません</p>'}</div>
    <div class="row"><input id="guest" class="grow" maxlength="10" autocomplete="off" placeholder="スマホがない人の名前" value="${esc(ui.draft)}"><button data-a="add">追加</button></div>
    <div class="seg">${Object.entries(KIND).map(([k, v]) => `<button data-a="kind" data-k="${k}" class="${ui.kind === k ? 'on' : ''}" aria-pressed="${ui.kind === k}">${v}</button>`).join('')}</div>
    <button class="main" data-a="start" ${ui.picks.length < 2 ? 'disabled' : ''}>${ui.picks.length < 2 ? '席順に名前をタップ' : `${ui.picks.length}人で始める`}</button>${st.history.length ? `<p class="sub">歴代の最弱王：${st.history.map((x) => esc(x.name)).reverse().join('、')}</p>` : ''}</div></div>`;
}
function castPlay() {
  const g = st.game, host = st.host === st.me, inGame = g.seats.includes(st.me) && !g.out.includes(st.me), b = (id, t) => `<button class="small" data-a="ask" data-id="${id}">${t}</button>`;
  return `<h2 class="center">${KIND[g.kind]}　残り${g.seats.length - g.out.length}人</h2>${board()}<div class="row bar">${inGame ? b(st.me, '自分があがり') : ''}<button class="small" data-a="cast">投影モードを終わる</button></div>
    ${host ? `<details><summary>進行役メニュー</summary><div class="row bar">${g.seats.filter((id) => id !== st.me && !g.out.includes(id)).map((id) => b(id, nm(id) + 'があがり')).join('')}<button class="small" data-a="undo" ${g.out.length ? '' : 'disabled'}>あがりを1つ戻す</button><button class="small" data-a="lobby">${ui.out === 'lobby' ? '本当に中止する？' : '試合を中止'}</button></div></details>` : takeover()}`;
}
const MC = () => st.host !== st.me ? '' : st.tv ? '<p class="sub">実況とBGMは、みんなで見る画面から流れます。</p>' : `<button class="small" data-a="mute" aria-pressed="${!ui.mute}">このスマホから実況とBGM：${ui.mute ? 'オフ' : 'オン'}</button>${ui.mute || st.phase !== 'lobby' ? '' : '<button class="small" data-a="test">音を鳴らしてみる</button><p class="sub">聞こえないときは、マナーモードを切って音量を上げてください。</p>'}`;
const TVHELP = () => `<details><summary>大きい画面に映す（なくても遊べます）</summary><div class="stack"><p><b>パソコンやタブレットがある場合（おすすめ）</b><br>${esc(BASE.replace(/^https?:\/\//, ''))}?tv を開き、部屋コード <b class="code">${room}</b> を入れます。そのまま置いても、テレビにつないでもOKです。</p>
  <p><b>このスマホの画面をテレビに映す場合</b><br>投影モードにすると、試合中はみんなに見えてよい画面だけになります。シャッフルを使うときは、<b>画面のどこかを長押し</b>してください。1試合に1回だけ使えます。押しても画面は変わらないので、テレビからはバレません。使ったかどうかも表示されないので、自分で覚えておいてください。</p>
  <button data-a="cast" aria-pressed="${ui.cast}">${ui.cast ? '投影モード：オン' : '投影モード：オフ'}</button></div></details>`;
const askBox = () => !ui.ask || st?.phase !== 'play' ? '' : `<div class="askbg"><div class="ask" role="alertdialog" aria-label="あがりの確認"><h1>${ui.ask === st.me ? '手札は0枚ですか？' : `${san(nm(ui.ask))}の<br>手札は0枚ですか？`}</h1><button class="main" data-a="out" data-id="${ui.ask}">はい、あがり！</button><button data-a="unask">いいえ、まだある</button></div></div>`;
function play() {
  if (ui.cast) return castPlay();
  const g = st.game, act = g.seats.filter((id) => !g.out.includes(id)), inGame = act.includes(st.me), host = st.host === st.me;
  const why = act.length < 3 ? '残り2人なので<br>使えません' : '';   // 使ったあとも赤いまま。色が変わると、となりの人に誰が押したかバレる
  const names = `<ul class="list">${g.seats.map((id) => { const o = g.out.indexOf(id); return `<li><span class="grow ${o >= 0 ? 'off' : ''}">${nm(id)}</span><span class="tag">${o >= 0 ? `${o + 1}番目にあがり` : id === st.me ? 'あなた' : ''}</span>${host && o < 0 && id !== st.me ? `<button class="small" data-a="ask" data-id="${id}">あがり</button>` : ''}</li>`; }).join('')}</ul>`;
  return `<div class="row"><h2 class="grow">${KIND[g.kind]}</h2><span class="tag">残り${act.length}人</span></div>
    ${inGame ? `<div class="next">${spin(false)}<span>あなたが引く相手（左どなり・時計回り）<b>${san(nm(prey(st.me)))}</b></span></div><button class="hold" ${g.used ? '' : 'data-hold'} ${why ? 'disabled' : ''}>${why || '長押しで<br>シャッフル'}</button><p class="sub center">${why ? '最後の1枚まで、顔に出さないで！' : g.used ? 'あなたは使用ずみ。もう押せません' : '誰でも、1試合に1回だけ押せます'}</p>
    <button class="outbtn" data-a="ask" data-id="${st.me}">手札が0枚になった！<small>あがったら、ここを押す</small></button>` : `<h1>${g.out.includes(st.me) ? 'あがりました！' : '観戦中'}</h1>`}
    ${host ? `<details open><summary>進行役メニュー</summary><div class="stack">${names}<div class="row"><button class="small" data-a="undo" ${g.out.length ? '' : 'disabled'}>あがりを1つ戻す</button><button class="small" data-a="lobby">${ui.out === 'lobby' ? '本当に中止する？' : '試合を中止'}</button></div>${MC()}</div></details>` : names + takeover()}`;
}
function result() {
  const g = st.game, host = st.host === st.me, pr = g.pressed.map(nm).join('、');
  return `<h2 class="center">${KIND[g.kind]}の結果</h2><div class="loser">${nm(g.loser)}</div><h1 class="center">${g.kind === 'pre' ? '決勝進出' : '最弱王'}</h1>
    <ul class="list">${g.out.map((id, i) => `<li><span class="num">${i + 1}</span><span class="grow">${nm(id)}</span></li>`).join('')}</ul>
    <p>シャッフルを押したのは：${pr || '誰もいませんでした'}</p>
    ${host ? '<button class="main" data-a="lobby">次の試合へ</button><button class="small" data-a="undo">最後のあがりを取り消す</button>' : '<p class="sub">進行役が次へ進めます。</p>' + takeover()}${g.kind === 'pre' ? '' : hist()}${TIP && `<p class="foot">${TIP}</p>`}`;
}

let holdT; const endHold = () => { clearTimeout(holdT); holdT = 0; };
document.addEventListener('pointerdown', (e) => { ui.loud = true; if (e.target.closest?.('[data-hold]:not(:disabled)') || (ui.cast && st?.phase === 'play' && fx.hidden && !ui.ask && !e.target.closest?.('button,summary'))) { endHold(); holdT = setTimeout(() => send({ t: 'press' }), 600); } });
for (const t of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(t, endHold);
document.addEventListener('input', (e) => { if (e.target.id === 'name') ui.name = e.target.value; if (e.target.id === 'guest') ui.draft = e.target.value; });
document.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.isComposing) { if (e.target.id === 'name') $('[data-a=enter]').click(); if (e.target.id === 'guest') $('[data-a=add]').click(); } });
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-a]'); if (!b) return; const a = b.dataset.a, id = b.dataset.id;
  const sure = (k) => { if (ui.out === k) { ui.out = null; return true; } ui.out = k; render(); setTimeout(() => { if (ui.out === k) { ui.out = null; render(); } }, 3000); return false; };
  if (a === 'home') location.href = location.pathname;
  else if (a === 'enter') {
    ui.name = ui.name.trim(); if (!ui.name) return render('名前を入れてください。');
    Sound.unlock(); prime(); b.disabled = true;
    try { if (!room) { const r = await fetch(API + '/api/new', { method: 'POST' }); if (!r.ok) throw 0; room = (await r.json()).room; const u = new URLSearchParams(location.search); u.set('r', room); history.replaceState(null, '', '?' + u); } } catch { return render('部屋を作れませんでした。電波を確認して、もう一度押してください。'); }
    store.set('name', ui.name); entered = true; awake(); render(); connect();
  }
  else if (a === 'tvhome') location.href = BASE + '?tv' + (home ? '&k=1' : '');
  else if (a === 'full') document.documentElement.requestFullscreen?.().catch(() => {});
  else if (a === 'tvnew') {
    Sound.unlock(); prime(); document.documentElement.requestFullscreen?.().catch(() => {}); b.disabled = true;
    try { const r = await fetch(API + '/api/new', { method: 'POST' }); if (!r.ok) throw 0; room = (await r.json()).room; } catch { return render('部屋を作れませんでした。ネット接続を確認して、もう一度押してください。'); }
    ui.owner = entered = ui.loud = true; history.replaceState(null, '', `?tv&r=${room}${home ? '&k=1' : ''}${slot ? '&p=' + slot.slice(1) : ''}`); awake(); render(); connect();
  }
  else if (a === 'tvgo') { room = $('#code').value.trim().toLowerCase(); if (/^[a-z0-9]{6}$/.test(room)) { entered = true; Sound.unlock(); awake(); render(); connect(); } }
  else if (a === 'mute') { ui.mute = !ui.mute; if (ui.mute) { try { speechSynthesis.cancel(); } catch {} } render(); }
  else if (a === 'cast') { ui.cast = !ui.cast; render(); const d = $('[data-a=cast]')?.closest('details'); if (d) d.open = true; }
  else if (a === 'pick') { ui.picks = ui.picks.includes(id) ? ui.picks.filter((x) => x !== id) : ui.picks.length < 8 ? [...ui.picks, id] : ui.picks; render(); }
  else if (a === 'kind') { ui.kind = b.dataset.k; ui.picks = ui.kind === 'final' ? [...st.finals] : []; render(); }
  else if (a === 'add') { if (ui.draft.trim()) { send({ t: 'add', name: ui.draft }); ui.draft = ''; } }
  else if (a === 'test') { Sound.play('hit'); say('音は、ばっちり出ています！'); }
  else if (a === 'share') { const url = joinUrl(); try { if (navigator.share) await navigator.share({ title: 'ババ抜き シャッフルバトル', url }); else { await navigator.clipboard.writeText(url); b.textContent = 'リンクをコピーしました'; } } catch (e) { if (e.name !== 'AbortError') b.textContent = '送れませんでした。QRを使ってください'; } }
  else if (a === 'start') send({ t: 'start', kind: ui.kind, seats: ui.picks });
  else if (a === 'ready') send({ t: 'ready', n: st.game.shuffle.n });
  else if (a === 'ask') { ui.ask = id; ui.askAt = Date.now(); render(); }
  else if (a === 'unask') { ui.ask = null; render(); }
  else if (a === 'out') { if (Date.now() - ui.askAt < 400) return; ui.ask = null; send({ t: 'out', id }); render(); }   // 2度押しで確定してしまうのを防ぐ
  else if (a === 'lobby') { if (st.phase === 'result' || sure('lobby')) { ui.picks = [...st.game.seats]; send({ t: 'lobby' }); } }
  else send({ t: a, id });
});
document.addEventListener('fullscreenchange', () => { if (tv && st?.phase === 'lobby') render(); });
if (tv && room) { entered = true; connect(); }
render();
