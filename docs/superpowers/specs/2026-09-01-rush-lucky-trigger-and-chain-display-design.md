# RUSH中表示：ラッキートリガー見出し＋連チャン数表記変更 設計書

## 1. 目的

RUSH中の「ST中の獲得出玉」表示枠（`#rush-balls-row`）に、実機の演出テキストを模した
「3000ラッキートリガー」（レインボー文字）と「○連チャン中」を追加する。
あわせて、連チャン数の数え方を「初当たり＝1連目」に統一する。

## 2. 表示変更

### 2.1 `#rush-balls-row` の構成変更

現状（上から）：
```
ST中の獲得出玉
0
発
```

変更後（上から）：
```
3000ラッキートリガー   ← 新規（レインボー文字、大きめ）
○連チャン中             ← 新規（○は動的な数値）
ST中の獲得出玉
0
発
```

- 「3000ラッキートリガー」の数字は常に固定の `3000`。ST中の当たりが6000個（大当たり）でも
  文言は変化させない。
- 既存のRUSH突入演出（`.rush-title` クラス、`rush-rainbow` キーフレーム）と同じ
  グラデーション・アニメーション手法を流用するが、常時表示の枠に収まるよう
  フォントサイズは専用クラスで別途調整する（オーバーレイ全画面用の40pxは使わない）。

### 2.2 スタイル追加

`style.css` に以下を追加する。

- `.rush-lucky-trigger-title`：レインボーグラデーション文字（`rush-rainbow` キーフレームを流用）、
  常時表示枠に収まるフォントサイズ
- `.rush-chain-inline`：「○連チャン中」用のテキストスタイル。数値部分は
  `<span>` で分離し、本文より強調した見た目にする

## 3. 連チャン数の数え方変更

### 3.1 現状の仕様

`logic.js` の `createRushState()` は `chainCount: 0` でRUSH状態を初期化し、
`applyRushSpin()` がST中の当たりのたびに `chainCount + 1` した新状態を返す。
つまり「LTチャレンジ成功→RUSH突入」した時点（初当たり）は `chainCount === 0` であり、
ST中の1回目の当たりで初めて `chainCount === 1` になる。

### 3.2 変更方針

**「初当たり＝1連目」として画面に見せたいが、`logic.js` は
`pachinko-simulator-ghoul`（手打ちタイプ）からの無改造移植という既存ルールがあるため、
`logic.js` 自体（内部カウンタの持ち方）は変更しない。**

代わりに `script.js` に表示専用のヘルパー関数を追加し、ユーザーに見せる箇所でのみ
「内部カウンタ + 1」した値を使う。

```js
function displayChainCount(rawChainCount) {
  return rawChainCount + 1;
}
```

### 3.3 適用箇所（すべて `displayChainCount()` 経由に統一）

- ヘッダーRUSH中行の「連チャン」（`chain-count-value`）
- 新設の「○連チャン中」（`rush-balls-chain-value`）
- 大当たりごとのポップアップ（`rushHitPopupHtml` の `(◯連)` 表記）
- 履歴ログ（`addLog` の RUSH中大当たり行の `(◯連)` 表記）
- RUSH終了結果画面（`rushResultPopupHtml` の「連チャン数」＝ `finishRush()` の `finalChain`）
- 詳細欄「ラッシュ最大連チャン数」（`game.maxChainCount`）

### 3.4 `game.maxChainCount` の扱い

現状は `runRushSpinIdle()` 内でST中の当たりのたびに
`game.maxChainCount = Math.max(game.maxChainCount, game.rush.chainCount)` を実行している。
このままでは「ST中に一度も当たらずRUSH終了」したケースで
最大連チャン数が更新されず、実質1連あったのに反映されない不整合が起きる。

対応：
- `enterRush()` の時点で `game.maxChainCount = Math.max(game.maxChainCount, displayChainCount(game.rush.chainCount))`
  を実行し、RUSH突入＝最低1連を必ず反映する
- `runRushSpinIdle()` 側の更新も `displayChainCount(game.rush.chainCount)` を使う形に変更する
- これにより `game.maxChainCount` は常に「表示用の値」を保持するようになるため、
  詳細欄への出力時（`detailMaxChainValueEl.textContent`）は追加変換不要（そのまま表示）

## 4. 変更ファイル

- `index.html`：`#rush-balls-row` 内にDOM要素を追加（新規2要素）
- `style.css`：`.rush-lucky-trigger-title`、`.rush-chain-inline` を追加
- `script.js`：
  - `displayChainCount()` ヘルパー追加
  - 新規DOM要素の参照取得（`rush-balls-chain-value`）
  - render() で新規要素への反映を追加
  - `enterRush()` / `runRushSpinIdle()` / `finishRush()` / ログ・ポップアップ生成箇所を
    `displayChainCount()` 経由に統一

## 5. スコープ外

- `logic.js` の変更（`pachinko-simulator-ghoul` 側との無改造移植ルールを維持するため）
- `pachinko-simulator-ghoul`（手打ちタイプ）側の変更
- 6000個当選時の見出し文言の動的切り替え（今回は常に「3000」固定）

## 6. テスト

- `idle-engine.js` のロジックには影響しないため、既存の `npm test`（node --test）はそのまま通る想定
- `script.js` の変更は自動テスト対象外のため、ブラウザで手動確認する
  （RUSH突入直後に「1連チャン中」表示になること、ST中に当たるたびに数値が増えること、
  RUSH終了結果画面・詳細欄の最大連チャン数と整合すること）
