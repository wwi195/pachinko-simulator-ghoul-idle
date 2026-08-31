# RUSH中表示：ラッキートリガー見出し＋連チャン数表記変更 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** RUSH中の獲得出玉表示枠に「3000ラッキートリガー」（レインボー文字）と「○連チャン中」を追加し、あわせて画面に見せる連チャン数を「初当たり＝1連目」の数え方に統一する。

**Architecture:** `logic.js`（無改造移植ルールのため変更しない）が持つ内部の連チャン数カウンタ（0始まり）はそのまま、`script.js` に表示専用ヘルパー `displayChainCount(raw) => raw + 1` を追加し、ユーザーに見せる全箇所（ヘッダー・新設テキスト・ポップアップ・ログ・結果画面・詳細欄の最大連チャン数）をこのヘルパー経由の値に統一する。DOM構造とスタイルは `index.html` / `style.css` に素直に追記する。

**Tech Stack:** 素のHTML/CSS/JavaScript（フレームワークなし）。自動テストは `node --test`（`idle-engine.js` のみ対象、今回の変更範囲外）。

参照設計書: `docs/superpowers/specs/2026-09-01-rush-lucky-trigger-and-chain-display-design.md`

---

### Task 1: DOM要素の追加（index.html）

**Files:**
- Modify: `index.html:44-48`

- [ ] **Step 1: `#rush-balls-row` の中身を書き換える**

現在のコード（`index.html:44-48`）:

```html
      <div class="hrow hrow3-rush-balls" id="rush-balls-row" hidden>
        <span class="rush-balls-label">ST中の獲得出玉</span>
        <span class="rush-balls-value" id="rush-balls-value">0</span>
        <span class="rush-balls-unit">発</span>
      </div>
```

これを次のように置き換える:

```html
      <div class="hrow hrow3-rush-balls" id="rush-balls-row" hidden>
        <div class="rush-lucky-trigger-title">3000ラッキートリガー</div>
        <div class="rush-chain-inline"><span id="rush-balls-chain-value">1</span>連チャン中</div>
        <span class="rush-balls-label">ST中の獲得出玉</span>
        <span class="rush-balls-value" id="rush-balls-value">0</span>
        <span class="rush-balls-unit">発</span>
      </div>
```

- [ ] **Step 2: ブラウザで崩れがないか目視確認**

`index.html` をブラウザで直接開き、開発者ツールのコンソールで以下を実行して
RUSH行を強制的に表示させ、要素が追加されていること・レイアウトが崩れていないことを確認する。

```js
document.getElementById('rush-balls-row').hidden = false;
```

確認後、コンソールで `document.getElementById('rush-balls-row').hidden = true;` を実行して元に戻す
（このステップはコードへの変更ではないため commit 不要）。

- [ ] **Step 3: Commit**

```bash
git add index.html
git commit -m "feat: RUSH中出玉表示にラッキートリガー見出しと連チャン中表記の枠を追加"
```

---

### Task 2: スタイル追加（style.css）

**Files:**
- Modify: `style.css:500`（`.rush-balls-unit` の直後に追記）

- [ ] **Step 1: 新規クラスを追記する**

`style.css:498-500` の直後（`.rush-balls-unit  { font-size: 12px; color: #ff9900; }` の次の行）に
以下を追加する:

```css

.rush-lucky-trigger-title {
  font-size: 20px;
  font-weight: bold;
  letter-spacing: 1px;
  background: linear-gradient(90deg, #ff3b3b, #ff9d3b, #ffe93b, #3bff6a, #3bcfff, #6a3bff, #ff3bcf, #ff3b3b);
  background-size: 400% 100%;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  animation: rush-rainbow 3s linear infinite;
}

.rush-chain-inline {
  font-size: 13px;
  font-weight: bold;
  color: #ffcc44;
}
.rush-chain-inline span {
  font-size: 20px;
  color: #ff9900;
  margin-right: 2px;
}
```

`.rush-lucky-trigger-title` は既存の `.rush-title`（`style.css:279-291`）と同じグラデーション・
`rush-rainbow` キーフレーム（`style.css:293-296`、既存のものをそのまま再利用、追加不要）を使い、
常時表示の枠に収まるよう `font-size` だけ 40px → 20px に落としている。

- [ ] **Step 2: ブラウザで見た目を確認**

Task 1 Step 2 と同様に `document.getElementById('rush-balls-row').hidden = false;` で表示させ、
「3000ラッキートリガー」がレインボーのグラデーションでアニメーションしていること、
「○連チャン中」のテキストが読みやすい配色になっていることを目視確認する。

- [ ] **Step 3: Commit**

```bash
git add style.css
git commit -m "style: ラッキートリガー見出し・連チャン中表記のスタイルを追加"
```

---

### Task 3: 連チャン表示ヘルパーの導入とDOM参照の追加（script.js）

**Files:**
- Modify: `script.js:42-52`（変数宣言）
- Modify: `script.js:54-95`（`cacheDomRefs`）

- [ ] **Step 1: DOM参照用の変数を追加する**

現在のコード（`script.js:48`）:

```js
    rushBallsRowEl, rushBallsValueEl, statsDetailEl, logAreaEl,
```

これを次のように書き換える:

```js
    rushBallsRowEl, rushBallsValueEl, rushBallsChainValueEl, statsDetailEl, logAreaEl,
```

- [ ] **Step 2: `cacheDomRefs()` に取得処理を追加する**

現在のコード（`script.js:79-80`）:

```js
  rushBallsRowEl = document.getElementById('rush-balls-row');
  rushBallsValueEl = document.getElementById('rush-balls-value');
```

これを次のように書き換える:

```js
  rushBallsRowEl = document.getElementById('rush-balls-row');
  rushBallsValueEl = document.getElementById('rush-balls-value');
  rushBallsChainValueEl = document.getElementById('rush-balls-chain-value');
```

- [ ] **Step 3: `displayChainCount()` ヘルパーを追加する**

`script.js` の `applyRushSpin` 呼び出し等が始まる前、`cacheDomRefs` 関数の直後
（`script.js:95` の `}` の次の行、`populateSelects` 関数の手前）に以下を追加する:

```js

// logic.js の内部カウンタは0始まり(RUSH突入時点で0、ST中の当たりごとに+1)。
// 「初当たり＝1連目」として画面に見せるため、表示箇所ではこのヘルパー経由の値を使う。
// logic.js自体はpachinko-simulator-ghoulからの無改造移植のため変更しない。
function displayChainCount(rawChainCount) {
  return rawChainCount + 1;
}
```

- [ ] **Step 4: Commit**

```bash
git add script.js
git commit -m "feat: 連チャン数の表示用ヘルパーとDOM参照を追加"
```

---

### Task 4: render() での反映と連チャン数の適用箇所の統一（script.js）

**Files:**
- Modify: `script.js:259-265`（`render()` のRUSH中表示部分）
- Modify: `script.js:628-633`（`enterRush()`）
- Modify: `script.js:637-647`（`rushHitPopupHtml()`）
- Modify: `script.js:671-701`（`runRushSpinIdle()`）
- Modify: `script.js:703-716`（`finishRush()`）

- [ ] **Step 1: `render()` を書き換える**

現在のコード（`script.js:259-265`）:

```js
  rushRowEl.hidden = game.mode !== 'rush';
  rushBallsRowEl.hidden = game.mode !== 'rush';
  if (game.mode === 'rush' && game.rush) {
    stRemainingValueEl.textContent = game.rush.stRemaining;
    chainCountValueEl.textContent = game.rush.chainCount;
    rushBallsValueEl.textContent = game.bonusSequenceDisplayBalls.toLocaleString();
  }
```

これを次のように書き換える:

```js
  rushRowEl.hidden = game.mode !== 'rush';
  rushBallsRowEl.hidden = game.mode !== 'rush';
  if (game.mode === 'rush' && game.rush) {
    stRemainingValueEl.textContent = game.rush.stRemaining;
    chainCountValueEl.textContent = displayChainCount(game.rush.chainCount);
    rushBallsChainValueEl.textContent = displayChainCount(game.rush.chainCount);
    rushBallsValueEl.textContent = game.bonusSequenceDisplayBalls.toLocaleString();
  }
```

- [ ] **Step 2: `enterRush()` を書き換えて、RUSH突入時点で最大連チャン数に最低1連を反映する**

現在のコード（`script.js:628-633`）:

```js
function enterRush() {
  game.mode = 'rush';
  game.rush = createRushState();
  game.rushEntryCount++;
  render();
}
```

これを次のように書き換える:

```js
function enterRush() {
  game.mode = 'rush';
  game.rush = createRushState();
  game.rushEntryCount++;
  game.maxChainCount = Math.max(game.maxChainCount, displayChainCount(game.rush.chainCount));
  render();
}
```

- [ ] **Step 3: `rushHitPopupHtml()` の呼び出し元とログ・最大連チャン数の更新箇所を書き換える**

現在のコード（`script.js:687-696`）:

```js
  const isBig = outcome === 'hit_big';
  const balls = isBig ? 5600 : 2800;
  game.balls += balls;
  game.hits.rushHit++;
  addBonusBalls(balls);
  addBonusDisplayBalls(isBig ? 6000 : 3000);
  game.maxChainCount = Math.max(game.maxChainCount, game.rush.chainCount);
  render();
  addLog(`${isBig ? '6000個' : '3000個'}！ ＋${balls}球 (${game.rush.chainCount}連)`, 'rush');
  showOverlay(rushHitPopupHtml(isBig, game.rush.chainCount));
```

これを次のように書き換える:

```js
  const isBig = outcome === 'hit_big';
  const balls = isBig ? 5600 : 2800;
  const chainForDisplay = displayChainCount(game.rush.chainCount);
  game.balls += balls;
  game.hits.rushHit++;
  addBonusBalls(balls);
  addBonusDisplayBalls(isBig ? 6000 : 3000);
  game.maxChainCount = Math.max(game.maxChainCount, chainForDisplay);
  render();
  addLog(`${isBig ? '6000個' : '3000個'}！ ＋${balls}球 (${chainForDisplay}連)`, 'rush');
  showOverlay(rushHitPopupHtml(isBig, chainForDisplay));
```

（`rushHitPopupHtml(isBig, chainCount)` 自体の実装は変更不要。呼び出し元で
すでに変換済みの値を渡すため、関数内部の `${chainCount}連` 表記はそのまま使える。）

- [ ] **Step 4: `finishRush()` を書き換える**

現在のコード（`script.js:703-707`）:

```js
function finishRush() {
  const finalChain = game.rush.chainCount;
  const totalBalls = game.bonusSequenceDisplayBalls;
  addLog(`RUSH終了（${finalChain}連）`, 'rush');
  showOverlay(rushResultPopupHtml(finalChain, totalBalls));
```

これを次のように書き換える:

```js
function finishRush() {
  const finalChain = displayChainCount(game.rush.chainCount);
  const totalBalls = game.bonusSequenceDisplayBalls;
  addLog(`RUSH終了（${finalChain}連）`, 'rush');
  showOverlay(rushResultPopupHtml(finalChain, totalBalls));
```

- [ ] **Step 5: 既存の自動テストがすべて通ることを確認する**

Run: `npm test`
Expected: 既存の `test/idle-engine.test.js` のテストがすべてPASSする
（この変更は `idle-engine.js` に触れていないため、失敗する場合は変更箇所を見直す）。

- [ ] **Step 6: Commit**

```bash
git add script.js
git commit -m "feat: RUSH中の連チャン数表示を初当たり=1連目の数え方に統一"
```

---

### Task 5: ブラウザでの手動確認

**Files:** なし（動作確認のみ）

- [ ] **Step 1: RUSH突入直後の表示を確認する**

`index.html` をブラウザで開き、スタートしてRUSHに突入するまで進める（`低速`/`高速` ボタンや
コンソールで `Math.random` を差し替えて早めるなどして到達させる）。

確認項目:
- RUSH突入直後、ヘッダーの「連チャン」が `1`、新設の「○連チャン中」も `1連チャン中` になっている
  （ST中でまだ一度も当たっていない状態で「1連」）
- 「3000ラッキートリガー」がレインボーでアニメーションしている
- ST中に当たるたびに両方の連チャン数値が同時に1ずつ増える

- [ ] **Step 2: RUSH終了時の整合性を確認する**

RUSHが終了するまで進め、結果画面の「連チャン数」がRUSH中に最後に表示されていた値と
一致していることを確認する。あわせて詳細欄（▶詳細を見る）の「ラッシュ最大連チャン数」が
その値以上になっていることを確認する。

- [ ] **Step 3: このタスクはコード変更を伴わないため commit は不要**

---

## 完了条件

- Task 1〜4の全ステップが完了し、各タスクごとにcommit済みである
- `npm test` が通る
- Task 5の手動確認で、連チャン数の表示（ヘッダー・新設テキスト・ポップアップ・ログ・結果画面・詳細欄）が
  すべて「初当たり＝1連目」の数え方で一致している
