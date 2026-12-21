# 0002. ビルドなしで、three.js をリポジトリに同梱する

- 状態：採用（前からある設計を、あとから記録）
- 日付：2026-12-21

## 背景

ブラウザで動くJavaScriptと、数個のHTMLだけの小さなアプリ。直す人がすぐ読めて、すぐ直せることが大事。

## 決定

- フロントはビルドしない。`public/` の中身がそのまま配信される
- three.js r187 を `public/three/` に置き、`index.html` と `view.html` の importmap で読みこむ
- addons は使うものだけ置く。今は `OrbitControls` と `VRButton`
- npm で入れるのは、開発とデプロイに使う `wrangler` だけ

## 結果

- 授業中に、外部のCDNが使えるかどうかに左右されない
- addons を足すときは、**r187 の同じファイル**を `public/three/addons/` に、元と同じフォルダ構成で置く。そのファイルが読みこむ別の addons も必要になる
- three.js を上げるときは、本体と addons をまとめて入れかえる
- importmap は2つのHTMLにあるので、変えるときは両方直す
