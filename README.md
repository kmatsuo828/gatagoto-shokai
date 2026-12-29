# がたごと商会 — にっぽん鉄道すごろく

動物の社長になって列車で全国47都道府県と離島（＋韓国・北朝鮮・台湾）をめぐり、名物のお店を集めて町おこしをする、3Dの鉄道すごろくゲームです。

- **あそぶ（iPhone / iPad / Android / PC）**: https://kmatsuo828.github.io/gatagoto-shokai/

## 遊び方
- 1人でも、1台をまわして4人でも、はなれた友だちとの通信対戦（最大4人）でも遊べます。空いた席はCPが打ちます。
- iPhone / iPad は Safari で開き、共有ボタン →「ホーム画面に追加」。一度開けば電波がなくても遊べます（通信対戦をのぞく）。アイコンを消すと途中の記録も消えるので、消す前に「せってい」→「記録のひっこし」で移してください。
- 目安: iOS / iPadOS 16.4 以降、Android 7 以降（Android System WebView は新しいもの）。

## 作戦ルール（はじめる画面で あり／なし を選べます）
- **社長の得意わざ**: 8人それぞれに、値引き・賞金アップ・海の近道などの強みがあります。
- **のれん会**: 同じ業種のお店を全国で3・6・10軒集めると、その業種の収益が15・30・50%上がります。
- **延長**: 最終結果のあと、同じ会社のまま年数をのばせます。完走した記録も、新しくはじめるまで「つづきから」に残ります。
- 迷ったら「おすすめ」のまま進めば大丈夫。CPの強さは席ごとに3段階から選べます。

## 中身
`web/` がゲーム本体（ビルド不要）、`android/` がAPK、`test/` が自動検査です。

```
node test/sim.mjs 100 3 0   # CPどうしの自動対戦でルールとバランスを検査
node --test test/review.mjs test/features.mjs  # 見つかった不具合の再発検査
node test/events.mjs         # 突発イベント・景気・新しいきっぷの画面を縦・横・小型で撮影
node test/buyall.mjs         # 「買えるだけ」で、買える店と増築がすべて選ばれるかを全町で確認
node tools/make-sw.mjs      # 公開前: オフライン用の sw.js を更新
node android/build.mjs      # APKを作る（JDK 17 と Android build-tools が必要）
```

キャラクター・立体モデル・地図・音楽・文章は、このゲームのためのオリジナルです。登場するお店やできごとは架空のものです。
使用部品: [three.js](https://threejs.org/)、[PeerJS](https://peerjs.com/)（いずれもMITライセンス、`web/vendor/` に同梱）

## 演出（1.4.0）

`web/js/scene.js` が、突発イベント・町だけのできごと・景気・きっぷ・入国審査の絵を canvas に描く。画像や音声のファイルは使わない。検査は `node test/scenes.mjs`（全部を並べて `shots/scenes/` に撮る）。国ならではのできごとと入国審査の中身は `web/js/events.js` の `LAND_EVENTS` と `GATE`。

## BGM（1.5.0）

`web/js/inst.js` が楽器の音を計算で作り（音声ファイルなし）、`web/js/music.js` が楽譜と曲ごとの編成（BAND）、`web/js/mood.js` が場面に合う曲を決める。`bgm()` はふだんの曲、`cue()` はできごとの間だけの曲で、終わるとふだんの曲が途中からつづく。検査は `node test/bgm.mjs` `test/inst.mjs` `test/bgmlive.mjs` `test/cue.mjs` と `node --test test/mood.mjs`。
