# vr-lab

PCで書いた three.js のコードを、番号でつないで Meta Quest で見る授業用ページ。

## 公開（Cloudflare・GitHub連携）

1. このフォルダの中身をGitHubリポジトリの直下にpush
2. Cloudflare の「Create app」→「Connect GitHub」でリポジトリを選ぶ
3. プロジェクト名は `vr-lab`（`wrangler.jsonc` の `name` と同じにする）
4. ビルドコマンドは空、デプロイコマンドは `npx wrangler deploy`
5. 以後はpushで自動反映

保存場所（Durable Objects）は、最初のデプロイで自動で作られる。

## 手元で動かす

```bash
npm install
npm run dev
```

## 直す場所

| 変えたいもの | ファイル |
|---|---|
| お手本のコード | `public/samples.js` |
| 生徒が使える命令（box など） | `public/engine.js` |
| Questが確かめる間隔（5秒） | `public/view.js` の `CHECK_MS` |
| 作品を残す日数（30日） | `src/index.js` の `KEEP_MS` |

設計の理由と、これから足す機能の候補は [docs/adr](docs/adr/README.md) にある。

## 知っておくこと

- 保存するのは番号・コード・保存時刻と、書きかえ用の鍵だけ。名前は保存しない
- 番号を知っていれば誰でも見られる。書きかえは、その番号をもらったPCのブラウザだけ
- URLを知っていれば誰でも番号をもらえるので、使わない期間は公開を止める
