// 3Dの準備と、生徒が使う命令。PC用・Quest用の両方のページで使う
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { VRButton } from 'three/addons/webxr/VRButton.js';

// ===== 3Dの準備 =====
const right = document.getElementById('stage');
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(60, 1, 0.05, 100);
camera.position.set(0, 1.6, 2.5);
const rig = new THREE.Group();
rig.add(camera);
scene.add(rig);
scene.add(new THREE.HemisphereLight(0xffffff, 0x555555, 2));
const sun = new THREE.DirectionalLight(0xffffff, 2);
sun.position.set(2, 4, 3);
scene.add(sun, new THREE.GridHelper(10, 10)); // 1マス = 1m

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.xr.enabled = true;
const vrButton = VRButton.createButton(renderer);
// VRが使えないブラウザで出る、外部サイトへのリンクを外す
if (vrButton.host === 'immersiveweb.dev') vrButton.removeAttribute('href');
right.append(renderer.domElement, vrButton);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.set(0, 1.2, 0);
controls.maxDistance = 30; // 引きすぎて作品が見えなくなるのを防ぐ
controls.update();

function resize() {
  if (renderer.xr.isPresenting) return;
  const w = right.clientWidth, h = right.clientHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
}
new ResizeObserver(resize).observe(right);
resize();

const savedPos = new THREE.Vector3();
renderer.xr.addEventListener('sessionstart', () => {
  savedPos.copy(camera.position);
  controls.enabled = false;
  rig.position.set(0, 0, 1.5);
  keys.clear();
});
renderer.xr.addEventListener('sessionend', () => {
  rig.position.set(0, 0, 0);
  rig.rotation.y = 0;
  camera.position.copy(savedPos);
  camera.scale.set(1, 1, 1);
  camera.fov = 60;
  camera.zoom = 1;
  resize();
  controls.enabled = true;
  controls.update();
});

// ===== 見る人の移動と回転（docs/adr/0009、0011） =====
// VR：左スティックで移動、右スティックで回転。PC：WASDで移動、QEで回転。どの作品でも使える
const SPEED = 1.5; // 移動の速さ（m/秒）
const TURN = Math.PI / 2; // 右スティックをいっぱいに倒したときに回る速さ（1秒に90度）
const KEY_TURN = Math.PI / 3; // QEを押している間に回る速さ（1秒に60度）
const PLAY = 0.15; // これより小さい倒れ方は、動かしていないとみなす
const UP = new THREE.Vector3(0, 1, 0);
const step = new THREE.Vector3(), eye = new THREE.Vector3();
let lastMove = 0;

const keys = new Set();
addEventListener('keydown', (e) => {
  // e.code はキーの場所なので、日本語入力がオンでも使える
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('textarea, input')) return;
  if (/^Key[QWEASD]$/.test(e.code)) keys.add(e.code);
});
addEventListener('keyup', (e) => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
const pushed = (plus, minus) => keys.has('Key' + plus) - keys.has('Key' + minus);

// x は右、y は後ろへの倒れ方。step に、水平に動く量を入れる
function setStep(x, y, dt) {
  // 真下を見ていても向きが決まるように、顔の右方向から前を求める
  const r = eye.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
  return step.set(r.x * x - r.z * y, 0, r.z * x + r.x * y).multiplyScalar(SPEED * dt / Math.max(1, Math.hypot(x, y)));
}
function moveAround() {
  const now = performance.now();
  const dt = Math.min((now - lastMove) / 1000, 0.1); // 止まっていたあとに、大きく飛ばない
  lastMove = now;
  if (renderer.xr.isPresenting) moveInVR(dt);
  else if (keys.size) moveOnPC(dt);
}
function moveInVR(dt) {
  for (const { gamepad, handedness } of renderer.xr.getSession().inputSources) {
    const [, , x = 0, y = 0] = gamepad?.axes ?? [];
    if (handedness !== 'right') {
      if (Math.hypot(x, y) > PLAY) rig.position.add(setStep(x, y, dt));
    } else if (Math.abs(x) > PLAY) {
      // 部屋の中で立っている場所がずれていても、その場で回るように、目の位置を中心にする
      const angle = -x * TURN * dt;
      eye.setFromMatrixPosition(camera.matrixWorld);
      rig.position.sub(eye).applyAxisAngle(UP, angle).add(eye);
      rig.rotation.y += angle;
    }
  }
}
function moveOnPC(dt) {
  setStep(pushed('D', 'A'), pushed('S', 'W'), dt);
  camera.position.add(step);
  // マウスで回すときの中心も一緒に動かす
  controls.target.add(step).sub(camera.position).applyAxisAngle(UP, pushed('Q', 'E') * KEY_TURN * dt).add(camera.position);
}

// ===== 生徒が使う命令 =====
const MAX = 1000;
let world = new THREE.Group();
scene.add(world);
let loops = [];
let startTime = 0;

function toColor(c) {
  if (typeof c === 'string' && !/^(#|rgb|hsl)/i.test(c) && !Object.hasOwn(THREE.Color.NAMES, c.toLowerCase()))
    throw new Error('「' + c + '」という色はないよ。つづりを確かめてね');
  return new THREE.Color(c);
}
function add(geometry, color) {
  if (world.children.length >= MAX) {
    geometry.dispose();
    throw new Error('形が' + MAX + '個をこえたよ。くり返しの回数を確かめてね');
  }
  const m = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color: toColor(color) }));
  m.position.set(0, 1.2, 0);
  world.add(m);
  return m;
}
const api = {
  box: ({ color = 'orange', size = 0.3, width = size, height = size, depth = size } = {}) =>
    add(new THREE.BoxGeometry(width, height, depth), color),
  ball: ({ color = 'orange', size = 0.3 } = {}) => add(new THREE.SphereGeometry(size / 2, 24, 16), color),
  cone: ({ color = 'orange', size = 0.3, height = size } = {}) => add(new THREE.ConeGeometry(size / 2, height, 24), color),
  sky: (color) => { scene.background = toColor(color); },
  loop: (f) => {
    if (typeof f !== 'function') throw new Error('loop のかっこの中は、(t) => { } の形で書いてね');
    loops.push(f);
  },
  random: (min, max) => min + Math.random() * (max - min),
};
// あとから足した命令。前の作品が同じ名前の変数を使っていても動くように、api と分けて渡す（docs/adr/0005）
const moreApi = {
  cylinder: ({ color = 'orange', size = 0.3, height = size } = {}) =>
    add(new THREE.CylinderGeometry(size / 2, size / 2, height, 24), color),
  ring: ({ color = 'orange', size = 0.3 } = {}) => add(new THREE.TorusGeometry(size * 0.4, size * 0.1, 12, 32), color),
  touch: (shape, f) => {
    if (!shape?.isObject3D || typeof f !== 'function')
      throw new Error('touch のかっこの中は、(形, () => { }) の形で書いてね');
    touches.set(shape, f);
  },
};

// ===== さわる（docs/adr/0006） =====
const LINE = 5; // 何にも当たっていないときの、コントローラーの線の長さ（m）
const touches = new Map(); // 形 → さわったときにすること
const ray = new THREE.Raycaster();

// いま ray が当たっている、いちばん手前の形。hako.visible = false で消した形は通りぬける
const hitNow = () => ray.intersectObject(world).find((h) => h.object.visible);
// 当たった形か、それをのせている形のうち、list に入っているもの
function findIn(list, hit) {
  for (let o = hit?.object; o; o = o.parent) if (list.has(o)) return o;
  return null;
}
function doTouch(shape) {
  const f = touches.get(shape);
  if (!f) return;
  try { f(); } catch (e) { onError(explain(e)); }
}

// PC：クリック。視点を回すドラッグでは反応しない
const canvas = renderer.domElement;
let press = null; // { shape, x, y }
function aimMouse(e) {
  const r = canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2), camera);
}
const movedFar = (e) => Math.hypot(e.clientX - press.x, e.clientY - press.y) > 6;
canvas.addEventListener('pointerdown', (e) => {
  press = null;
  if (!e.isPrimary || e.button !== 0 || renderer.xr.isPresenting) return;
  aimMouse(e);
  press = { shape: findIn(touches, hitNow()), x: e.clientX, y: e.clientY };
});
canvas.addEventListener('pointermove', (e) => {
  if (press && movedFar(e)) press = null;
  if (e.buttons || renderer.xr.isPresenting) return;
  aimMouse(e);
  canvas.style.cursor = touches.size && findIn(touches, hitNow()) ? 'pointer' : '';
});
canvas.addEventListener('pointerup', (e) => {
  if (!e.isPrimary) return;
  if (press && !movedFar(e)) doTouch(press.shape);
  press = null;
});
canvas.addEventListener('pointercancel', () => { press = null; });

// Quest：コントローラーの線を当てて、トリガーを引く
const hands = [0, 1].map((i) => {
  const hand = renderer.xr.getController(i);
  const line = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]),
    new THREE.LineBasicMaterial({ color: 0xffffff }));
  hand.add(line);
  rig.add(hand); // VRに入ると rig が動くので、その下に置く
  hand.addEventListener('selectstart', () => {
    aimHand(hand);
    doTouch(findIn(touches, hitNow()));
  });
  return { hand, line };
});
function aimHand(hand) {
  hand.updateWorldMatrix(true, false);
  ray.setFromXRController(hand);
}
// 線は touch を使った作品だけに出す。形に当たったら、そこで止める
function drawLines() {
  for (const { hand, line } of hands) {
    line.visible = renderer.xr.isPresenting && touches.size > 0;
    if (!line.visible || !hand.visible) continue;
    aimHand(hand);
    line.scale.z = hitNow()?.distance ?? LINE;
  }
}

// ===== 実行 =====
function explain(e) {
  const m = String(e && e.message || e);
  let hint = 'うまく動かなかったよ。この行のあたりを確かめてね\n（' + m + '）';
  let r;
  if ((r = m.match(/^(.+) is not defined/))) hint = '「' + r[1] + '」が見つからないよ。つづりか、文字を囲む " を確かめてね';
  else if ((r = m.match(/^(.+) is not a function/))) hint = '「' + r[1] + '」という命令はないよ。つづりを確かめてね';
  else if ((r = m.match(/^Identifier '(.+)' has already been declared/))) hint = '「' + r[1] + '」という名前はもう使われているよ。別の名前にしてね';
  else if ((r = m.match(/^Cannot access '(.+)' before initialization/))) hint = '「' + r[1] + '」を、作る前に使っているよ。順番を確かめてね。命令と同じ名前なら、別の名前にしてね';
  else if (/^Assignment to constant variable/.test(m)) hint = 'const で作ったものは、あとから入れかえられないよ。let にしてね';
  else if (/^Maximum call stack/.test(m)) hint = '命令が自分自身を呼び続けているみたい。止まる条件を確かめてね';
  else if (/[ぁ-ん]/.test(m)) hint = m; // このファイルで出した日本語のエラー
  else if (e instanceof SyntaxError) hint = '書き方のどこかが違うみたい。かっこ ( ) { } や " 、カンマの数を確かめてね\n（' + m + '）';
  const at = String(e && e.stack || '').match(/<anonymous>:(\d+):\d+/);
  // new Function が足す2行と、compile が足す1行を引く
  const line = !(e instanceof SyntaxError) && at ? Number(at[1]) - 3 : 0;
  return (line > 0 ? line + '行目：' : '') + hint;
}

// moreApi は外側の関数で渡すので、生徒のコードで同じ名前を作れる
function compile(source) {
  return new Function(...Object.keys(moreApi),
    'return function (' + Object.keys(api) + ') { "use strict";\n' + source + '\n}')(...Object.values(moreApi));
}

let onError = () => {};
export function setOnError(f) { onError = f; }

// 成功なら { count }、失敗なら { error } を返す
export function run(source) {
  scene.remove(world);
  world.traverse((o) => { o.geometry?.dispose(); [o.material].flat().forEach((m) => m?.dispose()); });
  world = new THREE.Group();
  scene.add(world);
  loops = [];
  touches.clear();
  press = null;
  scene.background = new THREE.Color(0x202830);
  startTime = performance.now();
  try {
    compile(source)(...Object.values(api));
    for (const f of loops) f(0); // loop の中の間違いも、ここで見つける
    return { count: world.children.length };
  } catch (e) {
    loops = [];
    return { error: explain(e) };
  }
}

renderer.setAnimationLoop(() => {
  const t = (performance.now() - startTime) / 1000;
  try { for (const f of loops) f(t); }
  catch (e) { loops = []; onError(explain(e)); }
  moveAround();
  if (!renderer.xr.isPresenting) controls.update();
  drawLines();
  renderer.render(scene, camera);
});

export const isVR = () => renderer.xr.isPresenting;
