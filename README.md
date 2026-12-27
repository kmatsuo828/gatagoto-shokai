# がたごと商会 — にっぽん鉄道すごろく

動物の社長になって列車で全国47都道府県と離島（＋韓国・北朝鮮・台湾）をめぐり、名物のお店を集めて町おこしをする、3Dの鉄道すごろくゲームです。

- **あそぶ（iPhone / iPad / Android / PC）**: https://kmatsuo828.github.io/gatagoto-shokai/

## 遊び方
- 1人でも、1台をまわして4人でも、はなれた友だちとの通信対戦（最大4人）でも遊べます。空いた席はCPが打ちます。
- iPhone / iPad は Safari で開き、共有ボタン →「ホーム画面に追加」。一度開けば電波がなくても遊べます（通信対戦をのぞく）。
- 目安: iOS / iPadOS 16.4 以降、Android 7 以降（Android System WebView は新しいもの）。

## 中身
`web/` がゲーム本体（ビルド不要）、`android/` がAPK、`test/` が自動検査です。

```
node test/sim.mjs 100 3 0   # CPどうしの自動対戦でルールとバランスを検査
node tools/make-sw.mjs      # 公開前: オフライン用の sw.js を更新
node android/build.mjs      # APKを作る（JDK 17 と Android build-tools が必要）
```

キャラクター・立体モデル・地図・音楽・文章は、このゲームのためのオリジナルです。登場するお店やできごとは架空のものです。
使用部品: [three.js](https://threejs.org/)、[PeerJS](https://peerjs.com/)（いずれもMITライセンス、`web/vendor/` に同梱）
