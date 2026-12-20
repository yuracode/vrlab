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
});
renderer.xr.addEventListener('sessionend', () => {
  rig.position.set(0, 0, 0);
  camera.position.copy(savedPos);
  camera.scale.set(1, 1, 1);
  camera.fov = 60;
  camera.zoom = 1;
  resize();
  controls.enabled = true;
  controls.update();
});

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
  box: ({ color = 'orange', size = 0.3 } = {}) => add(new THREE.BoxGeometry(size, size, size), color),
  ball: ({ color = 'orange', size = 0.3 } = {}) => add(new THREE.SphereGeometry(size / 2, 24, 16), color),
  cone: ({ color = 'orange', size = 0.3 } = {}) => add(new THREE.ConeGeometry(size / 2, size, 24), color),
  sky: (color) => { scene.background = toColor(color); },
  loop: (f) => {
    if (typeof f !== 'function') throw new Error('loop のかっこの中は、(t) => { } の形で書いてね');
    loops.push(f);
  },
  random: (min, max) => min + Math.random() * (max - min),
};

// ===== 実行 =====
function explain(e) {
  const m = String(e && e.message || e);
  let hint = 'うまく動かなかったよ。この行のあたりを確かめてね\n（' + m + '）';
  let r;
  if ((r = m.match(/^(.+) is not defined/))) hint = '「' + r[1] + '」が見つからないよ。つづりか、文字を囲む " を確かめてね';
  else if ((r = m.match(/^(.+) is not a function/))) hint = '「' + r[1] + '」という命令はないよ。つづりを確かめてね';
  else if ((r = m.match(/^Identifier '(.+)' has already been declared/))) hint = '「' + r[1] + '」という名前はもう使われているよ。別の名前にしてね';
  else if (/^Assignment to constant variable/.test(m)) hint = 'const で作ったものは、あとから入れかえられないよ。let にしてね';
  else if (/^Maximum call stack/.test(m)) hint = '命令が自分自身を呼び続けているみたい。止まる条件を確かめてね';
  else if (/[ぁ-ん]/.test(m)) hint = m; // このファイルで出した日本語のエラー
  else if (e instanceof SyntaxError) hint = '書き方のどこかが違うみたい。かっこ ( ) { } や " 、カンマの数を確かめてね\n（' + m + '）';
  const at = String(e && e.stack || '').match(/<anonymous>:(\d+):\d+/);
  // new Function が足す2行と "use strict" の1行を引く
  const line = !(e instanceof SyntaxError) && at ? Number(at[1]) - 3 : 0;
  return (line > 0 ? line + '行目：' : '') + hint;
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
  scene.background = new THREE.Color(0x202830);
  startTime = performance.now();
  try {
    new Function(...Object.keys(api), '"use strict";\n' + source)(...Object.values(api));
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
  if (!renderer.xr.isPresenting) controls.update();
  renderer.render(scene, camera);
});

export const isVR = () => renderer.xr.isPresenting;
