// 授業に合わせて、ここのお手本を書きかえる
export const SAMPLES = [
`// ① 色・大きさ・位置の数字を変えてみよう
const hako = box({ color: "orange", size: 0.3 });
hako.position.set(0, 1.2, 0);

loop(() => {
  hako.rotation.y += 0.01;
});
`,
`// ② 10 や 0.4 を変えると、どうなる？
for (let i = 0; i < 10; i++) {
  const hako = box({ color: "skyblue", size: 0.2 });
  hako.position.set(i * 0.4 - 1.8, 0.4 + i * 0.2, -1);
}
`,
`// ③ 玉が波のように動く
const tama = [];
for (let i = 0; i < 12; i++) {
  tama[i] = ball({ color: "hotpink", size: 0.2 });
}

loop((t) => {
  for (let i = 0; i < 12; i++) {
    const y = 1.2 + Math.sin(t * 2 + i * 0.5) * 0.4;
    tama[i].position.set(i * 0.3 - 1.65, y, -1);
  }
});
`,
`// ④ 葉っぱや輪をさわってみよう（PCはクリック、Questはトリガー）
const miki = cylinder({ color: "sienna", size: 0.1, height: 0.8 });
miki.position.set(-0.4, 0.4, 0);
const happa = cone({ color: "green", size: 0.7, height: 1 });
happa.position.set(-0.4, 1.3, 0);
const wa = ring({ color: "gold", size: 0.5 });
wa.position.set(0.5, 1.2, 0);

touch(happa, () => {
  happa.material.color.set("hotpink");
});
touch(wa, () => {
  wa.rotation.y += 0.5;
});
`];
