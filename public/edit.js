// PC用：コードを書いて、Questに送る
import { run, setOnError } from '/engine.js';
import { SAMPLES } from '/samples.js';

const $ = (id) => document.getElementById(id);
const code = $('code');
const memory = {}; // localStorage が使えないときの代わり（再読み込みすると消える）
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return memory[k] ?? null; } },
  set(k, v) {
    memory[k] = v;
    try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {}
  },
};
function say(text, isErr = false) { $('msg').textContent = text; $('msg').classList.toggle('err', isErr); }
setOnError((m) => say(m, true));

let mine = null; // { id, key }
try { mine = JSON.parse(store.get('vr-mine')); } catch {}
function setMine(v) {
  mine = v;
  store.set('vr-mine', v && JSON.stringify(v));
  $('num').textContent = v ? v.id : '----';
}

function runCode() {
  store.set('vr-code', code.value);
  store.set('vr-busy', '1'); // 無限ループで固まったとき、次に開いたら自動実行しない
  const r = run(code.value);
  store.set('vr-busy', '0');
  if (r.error) say(r.error, true);
  else say('実行したよ。形は ' + r.count + ' 個');
  return !r.error;
}

async function api(method, path, body) {
  const res = await fetch('/api/works' + path, {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}

async function send() {
  if (!runCode()) return; // 間違いがあるうちは送らない
  $('send').disabled = $('fresh').disabled = true;
  say('送っているよ…');
  try {
    const source = code.value;
    let r = mine ? await api('PUT', '/' + mine.id, { key: mine.key, code: source }) : null;
    // はじめて、または番号の期限が切れていたら、新しい番号をもらう
    if (!r || r.status === 404 || r.status === 403) {
      r = await api('POST', '', { code: source });
      if (r.status === 200) setMine({ id: r.data.id, key: r.data.key });
    }
    if (r.status === 200) say('送ったよ。Questで ' + mine.id + ' を開いてね（開いていれば、数秒で変わるよ）');
    else if (r.status === 400) say('コードが長すぎて送れないよ（2万文字まで）', true);
    else say('送れなかったよ。もう一度「Questに送る」を押してね', true);
  } catch {
    say('ネットにつながらなくて送れなかったよ。つながりを確かめて、もう一度押してね', true);
  }
  $('send').disabled = $('fresh').disabled = false;
}

$('run').onclick = runCode;
$('send').onclick = send;
document.querySelectorAll('[data-s]').forEach((b) => {
  b.onclick = () => {
    if (!SAMPLES.includes(code.value)) store.set('vr-before', code.value);
    code.value = SAMPLES[b.dataset.s];
    runCode();
  };
});
$('undo').onclick = () => {
  const before = store.get('vr-before');
  if (before === null) return say('戻せるコードはまだないよ');
  code.value = before;
  runCode();
};
$('fresh').onclick = () => {
  if (!confirm('書いたコードと番号を、このPCから消してはじめからにする？')) return;
  store.set('vr-before', null);
  setMine(null);
  code.value = SAMPLES[0];
  runCode();
};
code.addEventListener('input', () => store.set('vr-code', code.value));
code.addEventListener('keydown', (e) => {
  if (e.isComposing) return;
  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); runCode(); }
  else if (e.key === 'Tab' && !e.shiftKey) {
    e.preventDefault();
    code.setRangeText('  ', code.selectionStart, code.selectionEnd, 'end');
    store.set('vr-code', code.value);
  }
});

setMine(mine);
code.value = store.get('vr-code') ?? SAMPLES[0];
if (store.get('vr-busy') === '1') {
  store.set('vr-busy', '0');
  say('前回、実行の途中で止まったみたい。くり返しが終わる条件を直してから「実行」を押してね', true);
} else runCode();
