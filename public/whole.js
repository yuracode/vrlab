// box.html と box-move.html の中身をそのまま見せて、となりで動かす
const ABOUT = {
  box: '練習場の命令を使わずに、three.js だけで書いたプログラムの全体だよ。練習場の box や loop は、この 1〜7 をかわりにやってくれている。',
  'box-move': '①に、移動と回転を足したもの。★ が足したところ。右の画面をクリックしてから、W A S D で移動、Q E で回転（Questは左スティックで移動、右スティックで回転）。',
};
const $ = (id) => document.getElementById(id);
const tabs = [...document.querySelectorAll('[data-f]')];
let text = '';
let shown = '';

async function show(name) {
  shown = name;
  text = '';
  $('copy').disabled = true;
  $('msg').textContent = '';
  $('about').textContent = ABOUT[name];
  $('source').textContent = '読みこんでいるよ…';
  $('frame').srcdoc = '';
  for (const b of tabs) b.setAttribute('aria-pressed', b.dataset.f === name);
  let got;
  try {
    const res = await fetch('/' + name + '.html');
    if (!res.ok) throw new Error('server');
    got = await res.text();
  } catch {
    if (shown === name) $('source').textContent = '読みこめなかったよ。もう一度ボタンを押してね';
    return;
  }
  if (shown !== name) return; // 待っている間に、もう一方が押された
  text = got;
  $('source').textContent = text;
  $('source').scrollTop = 0;
  $('copy').disabled = false;
  // となりで動かすほうは、外部のCDNではなく、ここに置いてある同じ版の three.js を使う
  $('frame').srcdoc = text
    .replace(/https:[^"]+\/build\/three\.module\.js/, '/three/three.module.js')
    .replace(/https:[^"]+\/examples\/jsm\//, '/three/addons/');
}

for (const b of tabs) b.onclick = () => show(b.dataset.f);
$('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(text);
    $('msg').textContent = 'コピーしたよ';
  } catch {
    getSelection().selectAllChildren($('source'));
    $('msg').textContent = 'プログラムを選んだよ。Ctrl + C でコピーしてね';
  }
};
show('box');
