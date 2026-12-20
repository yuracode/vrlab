// Quest用：番号を入れて作品を見る。PCから送り直されたら自動で変わる
import { run, setOnError, isVR } from '/engine.js';

const CHECK_MS = 5000;    // 新しい作品が届いていないか確かめる間隔
const TIMEOUT_MS = 10000; // 返事がこないとき、あきらめるまでの時間
const $ = (id) => document.getElementById(id);
let id = null, ver = 0, typed = '';
let opening = false;  // 入れた番号を開いているところ
let checking = null;  // 5秒ごとの確認の通信（AbortController）

function say(text, isErr = false) { $('msg').textContent = text; $('msg').classList.toggle('err', isErr); }

// 作品の状態。通信の案内を出したあと、ここに戻す
let status = ['', false];
function setStatus(text, isErr = false) { status = [text, isErr]; say(text, isErr); }
setOnError((m) => setStatus(m, true));

async function load(target, since, signal) {
  const limit = AbortSignal.timeout(TIMEOUT_MS);
  const res = await fetch('/api/works/' + target + '?ver=' + since, {
    signal: signal ? AbortSignal.any([signal, limit]) : limit,
  });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error('server');
  return res.json();
}
function show(work) {
  ver = work.ver;
  const r = run(work.code);
  if (r.error) setStatus(r.error, true);
  else setStatus('表示中。PCから送り直すと、自動で変わるよ');
}
function start(target) {
  id = target;
  ver = 0;
  $('now').textContent = id;
  history.replaceState(null, '', '/view?n=' + id);
  $('pad').hidden = true;
}

// ===== 番号の入力 =====
function openPad(text = '') {
  checking?.abort();
  id = null;
  typed = '';
  draw();
  $('padmsg').textContent = text;
  $('pad').hidden = false;
}
function draw() { $('shown').textContent = typed.padEnd(4, '-'); }
const notFound = (n) => n + ' の作品は見つからないよ。番号を確かめてね';

async function open(target) {
  opening = true;
  $('padmsg').textContent = '開いているよ…';
  try {
    const work = await load(target, 0);
    if (work) { start(target); show(work); }
    else openPad(notFound(target));
  } catch { openPad('ネットにつながらないよ。Wi-Fiを確かめて、もう一度番号を入れてね'); }
  opening = false;
}
function press(k) {
  if (opening) return;
  if (k === 'けす') typed = typed.slice(0, -1);
  else typed += k;
  $('padmsg').textContent = '';
  draw();
  if (typed.length === 4) open(typed);
}
for (const k of ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'けす']) {
  if (!k) { $('keys').append(document.createElement('span')); continue; }
  const b = document.createElement('button');
  b.className = 'ui' + (k === 'けす' ? ' word' : '');
  b.textContent = k;
  b.onclick = () => press(k);
  $('keys').append(b);
}
addEventListener('keydown', (e) => {
  if ($('pad').hidden || e.ctrlKey || e.metaKey || e.altKey) return;
  if (/^\d$/.test(e.key)) press(e.key);
  else if (e.key === 'Backspace') press('けす');
});
$('change').onclick = () => openPad();

// ===== 新しい作品の確認 =====
async function check() {
  if (!id || checking || (document.hidden && !isVR())) return;
  const target = id;
  const me = checking = new AbortController();
  try {
    const work = await load(target, ver, me.signal);
    if (me.signal.aborted) return; // 待っている間に「番号を変える」が押された
    if (!work) openPad(notFound(target));
    else if (work.code !== undefined) show(work);
    else say(...status);
  } catch {
    if (!me.signal.aborted) say('ネットが切れているみたい。つながったら自動で続けるよ', true);
  } finally {
    checking = null;
  }
}
setInterval(check, CHECK_MS);

// 再読み込みしたとき。ネットが切れていても、つながれば check が開いてくれる
const first = new URLSearchParams(location.search).get('n');
if (/^\d{4}$/.test(first ?? '')) {
  start(first);
  say('開いているよ…');
  check();
}
