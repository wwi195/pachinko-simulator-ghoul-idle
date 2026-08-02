# 東京喰種版パチンコシミュレーター「放置フォーマット」 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `C:\Users\ab_99\pachinko-simulator-ghoul-idle` に、所持金が自動で増減する様子を見続ける「放置フォーマット」版の東京喰種パチンコシミュレーターを実装する。

**Architecture:** 確率・RUSH状態遷移ロジックは `pachinko-simulator-ghoul/logic.js` を無改造で流用する。金額換算・バラつき計算・タイマー定数などの新しい純粋関数は `idle-engine.js` にまとめてユニットテストする。`script.js` はタイマーで自動的に回転を進める新規のゲームループとして実装し、既存の演出画像・カラースキームは `style.css` に流用する。

**Tech Stack:** 素の HTML / CSS / JavaScript（フレームワークなし）。テストは Node.js標準の `node --test`。手動検証は Playwright で `Math.random` をモックする。

参照設計書: `docs/superpowers/specs/2026-08-02-ghoul-idle-format-design.md`

---

## Task 1: プロジェクト雛形（ロジック・画像の流用、パッケージ設定）

**Files:**
- Create: `C:\Users\ab_99\pachinko-simulator-ghoul-idle\logic.js`（コピー、無改造）
- Create: `C:\Users\ab_99\pachinko-simulator-ghoul-idle\画像\グール先バレ.webp`（コピー）
- Create: `C:\Users\ab_99\pachinko-simulator-ghoul-idle\画像\RUSH中　追加ボーナス演出.png`（コピー）
- Create: `C:\Users\ab_99\pachinko-simulator-ghoul-idle\package.json`
- Create: `C:\Users\ab_99\pachinko-simulator-ghoul-idle\.gitignore`

- [ ] **Step 1: logic.js と画像をコピー**

```bash
cp "/c/Users/ab_99/pachinko-simulator-ghoul/logic.js" "/c/Users/ab_99/pachinko-simulator-ghoul-idle/logic.js"
mkdir -p "/c/Users/ab_99/pachinko-simulator-ghoul-idle/画像"
cp "/c/Users/ab_99/pachinko-simulator-ghoul/画像/グール先バレ.webp" "/c/Users/ab_99/pachinko-simulator-ghoul-idle/画像/"
cp "/c/Users/ab_99/pachinko-simulator-ghoul/画像/RUSH中　追加ボーナス演出.png" "/c/Users/ab_99/pachinko-simulator-ghoul-idle/画像/"
```

- [ ] **Step 2: コピーが成功したことを確認**

Run: `ls -la "/c/Users/ab_99/pachinko-simulator-ghoul-idle/画像/" && diff "/c/Users/ab_99/pachinko-simulator-ghoul/logic.js" "/c/Users/ab_99/pachinko-simulator-ghoul-idle/logic.js"`
Expected: 画像2ファイルが一覧に表示され、`diff` の出力は空（差分なし）

- [ ] **Step 3: package.json を作成**

```json
{
  "name": "pachinko-simulator-ghoul-idle",
  "private": true,
  "version": "0.1.0",
  "scripts": {
    "test": "node --test \"test/**/*.test.js\""
  }
}
```

- [ ] **Step 4: .gitignore を作成**

```
node_modules/
```

- [ ] **Step 5: コミット**

```bash
cd "/c/Users/ab_99/pachinko-simulator-ghoul-idle"
git add logic.js 画像 package.json .gitignore
git commit -m "feat: logic.jsと演出画像を既存プロジェクトから流用"
```

---

## Task 2: idle-engine.js ①（金額・回転効率のバラつき計算）

**Files:**
- Create: `C:\Users\ab_99\pachinko-simulator-ghoul-idle\idle-engine.js`
- Create: `C:\Users\ab_99\pachinko-simulator-ghoul-idle\test\idle-engine.test.js`

**重要:** `logic.js` はすでにグローバルスコープで `SPIN_RATE_OPTIONS` / `DEFAULT_SPIN_RATE` という定数名を使っている。同じ名前を `idle-engine.js` で再宣言すると、ブラウザで両方の `<script>` を読み込んだ際に `SyntaxError: Identifier has already been declared` になる。そのため放置フォーマット側は `IDLE_SPIN_RATE_OPTIONS` / `DEFAULT_IDLE_SPIN_RATE` という別名を使う。

- [ ] **Step 1: 失敗するテストを書く**

`test/idle-engine.test.js` を新規作成:

```js
'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {
  IDLE_SPIN_RATE_OPTIONS,
  DEFAULT_IDLE_SPIN_RATE,
  avgBallsPerSpin,
  rollSpinCostBalls,
  ballsToYen,
  pickHiddenRate,
} = require('../idle-engine.js');

test('avgBallsPerSpin: 17回転なら250/17球', () => {
  assert.equal(avgBallsPerSpin(17), 250 / 17);
});

test('avgBallsPerSpin: 15回転なら250/15球', () => {
  assert.equal(avgBallsPerSpin(15), 250 / 15);
});

test('rollSpinCostBalls: 乱数(0,0)のとき最小1球にクランプされる', () => {
  const balls = rollSpinCostBalls(17, () => 0);
  assert.equal(balls, 1);
});

test('rollSpinCostBalls: 乱数(0.5,0.5)のとき平均値ちょうどになる', () => {
  const balls = rollSpinCostBalls(17, () => 0.5);
  assert.equal(balls, avgBallsPerSpin(17));
});

test('rollSpinCostBalls: 乱数(1,1)のとき平均値の2倍になる', () => {
  const balls = rollSpinCostBalls(17, () => 1);
  assert.equal(balls, avgBallsPerSpin(17) * 2);
});

test('ballsToYen: 280球は1120円', () => {
  assert.equal(ballsToYen(280), 1120);
});

test('ballsToYen: 1400球は5600円', () => {
  assert.equal(ballsToYen(1400), 5600);
});

test('pickHiddenRate: 乱数0は選択肢の先頭を返す', () => {
  assert.equal(pickHiddenRate(IDLE_SPIN_RATE_OPTIONS, () => 0), IDLE_SPIN_RATE_OPTIONS[0]);
});

test('pickHiddenRate: 乱数0.999は選択肢の末尾を返す', () => {
  assert.equal(
    pickHiddenRate(IDLE_SPIN_RATE_OPTIONS, () => 0.999),
    IDLE_SPIN_RATE_OPTIONS[IDLE_SPIN_RATE_OPTIONS.length - 1]
  );
});

test('IDLE_SPIN_RATE_OPTIONS と DEFAULT_IDLE_SPIN_RATE は仕様通り', () => {
  assert.deepEqual(IDLE_SPIN_RATE_OPTIONS, [17, 15, 19]);
  assert.equal(DEFAULT_IDLE_SPIN_RATE, 17);
});
```

- [ ] **Step 2: テストが失敗することを確認**

Run: `cd "/c/Users/ab_99/pachinko-simulator-ghoul-idle" && npm test`
Expected: FAIL（`Cannot find module '../idle-engine.js'`）

- [ ] **Step 3: idle-engine.js に最小実装を書く**

```js
'use strict';

const IDLE_SPIN_RATE_OPTIONS = [17, 15, 19];
const DEFAULT_IDLE_SPIN_RATE = 17;

const YEN_PER_BALL = 4;
const BALLS_PER_1000YEN = 250;

function avgBallsPerSpin(spinRate) {
  return BALLS_PER_1000YEN / spinRate;
}

function rollSpinCostBalls(spinRate, rng = Math.random) {
  const avg = avgBallsPerSpin(spinRate);
  const balls = avg * (rng() + rng());
  return Math.max(1, balls);
}

function ballsToYen(balls) {
  return balls * YEN_PER_BALL;
}

function pickHiddenRate(options = IDLE_SPIN_RATE_OPTIONS, rng = Math.random) {
  const index = Math.floor(rng() * options.length);
  return options[Math.min(index, options.length - 1)];
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    IDLE_SPIN_RATE_OPTIONS,
    DEFAULT_IDLE_SPIN_RATE,
    YEN_PER_BALL,
    BALLS_PER_1000YEN,
    avgBallsPerSpin,
    rollSpinCostBalls,
    ballsToYen,
    pickHiddenRate,
  };
}
```

- [ ] **Step 4: テストが通ることを確認**

Run: `npm test`
Expected: PASS（Task 2で書いた10テストすべて緑）

- [ ] **Step 5: コミット**

```bash
git add idle-engine.js test/idle-engine.test.js
git commit -m "feat: 回転コストのバラつき計算と回転効率非表示用の抽選関数を追加"
```

---

## Task 3: idle-engine.js ②（経過時間・最終結果・予想判定）

**Files:**
- Modify: `C:\Users\ab_99\pachinko-simulator-ghoul-idle\idle-engine.js`
- Modify: `C:\Users\ab_99\pachinko-simulator-ghoul-idle\test\idle-engine.test.js`

- [ ] **Step 1: 失敗するテストを追記**

`test/idle-engine.test.js` の末尾（既存のrequire行に `SPEED_INTERVAL_MS, DEFAULT_SPEED, EFFECT_DURATIONS_MS, ATM_WAIT_MS, ATM_REFILL_YEN, INITIAL_MONEY, formatElapsed, calcFinalResult, judgeGuess` を追加した上で）に追記:

```js
test('formatElapsed: 65000msは01:05', () => {
  assert.equal(formatElapsed(65000), '01:05');
});

test('formatElapsed: 5000msは00:05', () => {
  assert.equal(formatElapsed(5000), '00:05');
});

test('formatElapsed: 0msは00:00', () => {
  assert.equal(formatElapsed(0), '00:00');
});

test('calcFinalResult: ATM補充なしの収支は 最終所持金-初期値', () => {
  const result = calcFinalResult({ finalMoney: 150000, atmRefillCount: 0 });
  assert.equal(result.atmRefillTotal, 0);
  assert.equal(result.profit, 50000);
});

test('calcFinalResult: ATM2回補充した場合の収支', () => {
  const result = calcFinalResult({ finalMoney: 20000, atmRefillCount: 2 });
  assert.equal(result.atmRefillTotal, 60000);
  assert.equal(result.profit, 20000 - INITIAL_MONEY - 60000);
});

test('judgeGuess: 予想が的中', () => {
  const result = judgeGuess(15, 15);
  assert.equal(result.correct, true);
  assert.equal(result.actualRate, 15);
});

test('judgeGuess: 予想が外れ', () => {
  const result = judgeGuess(15, 19);
  assert.equal(result.correct, false);
  assert.equal(result.actualRate, 15);
});

test('定数が仕様通り', () => {
  assert.deepEqual(SPEED_INTERVAL_MS, { low: 1000, mid: 500, high: 150 });
  assert.equal(DEFAULT_SPEED, 'mid');
  assert.equal(ATM_WAIT_MS, 3000);
  assert.equal(ATM_REFILL_YEN, 30000);
  assert.equal(INITIAL_MONEY, 100000);
  assert.deepEqual(EFFECT_DURATIONS_MS, {
    enzoku: 1500,
    enzokuJudge: 1200,
    zugarWin: 1200,
    ltChallenge: 1500,
    charge: 1200,
    chargeLtAnnounce: 1500,
    rushHit: 1200,
    rushResult: 1500,
  });
});
```

- [ ] **Step 2: テストが失敗することを確認**

Run: `npm test`
Expected: FAIL（`formatElapsed is not a function` など、Step1で追加した分がすべて失敗）

- [ ] **Step 3: idle-engine.js に実装を追記**

`module.exports` の直前に追記:

```js
const SPEED_INTERVAL_MS = { low: 1000, mid: 500, high: 150 };
const DEFAULT_SPEED = 'mid';

const EFFECT_DURATIONS_MS = {
  enzoku: 1500,
  enzokuJudge: 1200,
  zugarWin: 1200,
  ltChallenge: 1500,
  charge: 1200,
  chargeLtAnnounce: 1500,
  rushHit: 1200,
  rushResult: 1500,
};

const ATM_WAIT_MS = 3000;
const ATM_REFILL_YEN = 30000;
const INITIAL_MONEY = 100000;

function formatElapsed(ms) {
  const totalSeconds = Math.floor(ms / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(minutes)}:${pad(seconds)}`;
}

function calcFinalResult({ finalMoney, atmRefillCount }) {
  const atmRefillTotal = atmRefillCount * ATM_REFILL_YEN;
  const profit = finalMoney - INITIAL_MONEY - atmRefillTotal;
  return { atmRefillTotal, profit };
}

function judgeGuess(actualRate, guessRate) {
  return { correct: guessRate === actualRate, actualRate };
}
```

`module.exports` のオブジェクトに以下を追加:

```js
    SPEED_INTERVAL_MS,
    DEFAULT_SPEED,
    EFFECT_DURATIONS_MS,
    ATM_WAIT_MS,
    ATM_REFILL_YEN,
    INITIAL_MONEY,
    formatElapsed,
    calcFinalResult,
    judgeGuess,
```

- [ ] **Step 4: テストが通ることを確認**

Run: `npm test`
Expected: PASS（全19テスト緑）

- [ ] **Step 5: コミット**

```bash
git add idle-engine.js test/idle-engine.test.js
git commit -m "feat: 経過時間表示・最終収支計算・回転効率予想判定の関数を追加"
```

---

## Task 4: index.html

**Files:**
- Create: `C:\Users\ab_99\pachinko-simulator-ghoul-idle\index.html`

- [ ] **Step 1: index.html を作成**

```html
<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
  <title>パチンコシミュレーター（放置ver）</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <div id="app">

    <div id="title-bar">パチンコ　e東京喰種 放置ver</div>

    <div id="header">
      <div class="hrow hrow1">
        <div class="money-block">
          <span class="money-label">所持金</span>
          <span class="money-value gold" id="money-value">100,000</span>
          <span class="money-unit">円</span>
        </div>
        <div class="time-block">
          <span class="time-label">経過</span>
          <span class="time-value" id="elapsed-value">00:00</span>
        </div>
        <div class="spins-block">
          <span class="spins-label">累計</span>
          <span class="spins-value" id="total-spins-value">0</span>
          <span class="spins-unit">回転</span>
        </div>
      </div>

      <div class="hrow hrow2" id="rush-row" hidden>
        <div id="mode-badge" class="rush">RUSH中</div>
        <div class="esup-block">
          <div class="esup-label">ST残り</div>
          <div class="esup-value" id="st-remaining-value">－</div>
        </div>
        <div class="esup-block">
          <div class="esup-label">連チャン</div>
          <div class="esup-value" id="chain-count-value">0</div>
        </div>
      </div>
    </div>

    <div id="main-screen">
      <div class="idle-hint">回転が自動で進行しています…</div>
    </div>

    <div id="controls">
      <div class="speed-btns">
        <button type="button" class="speed-btn" data-speed="low">低速</button>
        <button type="button" class="speed-btn" data-speed="mid">中速</button>
        <button type="button" class="speed-btn" data-speed="high">高速</button>
      </div>

      <div class="rate-select-block">
        <span class="ctrl-label">回転効率</span>
        <select id="rate-select"></select>
        <span id="hidden-rate-label" hidden>？？？回転／千円</span>
        <label class="hide-rate-label">
          <input type="checkbox" id="hide-rate-checkbox">
          回転数を非表示にする
        </label>
        <a href="#" id="reveal-answer-link" hidden>答えを見る</a>
        <div id="reveal-answer-buttons" hidden></div>
        <span id="reveal-answer-result" hidden></span>
      </div>

      <div class="confidence-select-block">
        <span class="ctrl-label">先バレ信頼度</span>
        <select id="confidence-select"></select>
      </div>

      <button type="button" id="end-btn">終了する</button>
    </div>

    <div id="log-area">
      <div id="log-title">履歴</div>
      <div id="log-list"></div>
    </div>

  </div>

  <div id="overlay" hidden>
    <div id="overlay-box"></div>
  </div>

  <script src="logic.js"></script>
  <script src="idle-engine.js"></script>
  <script src="script.js"></script>
</body>
</html>
```

- [ ] **Step 2: コミット**

```bash
git add index.html
git commit -m "feat: 放置フォーマット版の画面構造(index.html)を追加"
```

---

## Task 5: style.css

**Files:**
- Create: `C:\Users\ab_99\pachinko-simulator-ghoul-idle\style.css`

- [ ] **Step 1: pachinko-simulator-ghoul の style.css をコピーしてベースにする**

```bash
cp "/c/Users/ab_99/pachinko-simulator-ghoul/style.css" "/c/Users/ab_99/pachinko-simulator-ghoul-idle/style.css"
```

- [ ] **Step 2: 放置フォーマット用のスタイルをファイル末尾に追記**

`style.css` の末尾に追記:

```css
/* ========== 放置フォーマット 追加 ========== */

[hidden] { display: none !important; }

.time-block, .spins-block { display: flex; align-items: baseline; gap: 4px; }
.time-label, .spins-label { font-size: 10px; color: #666; }
.time-value { font-size: 16px; font-weight: bold; color: #ccc; }
.spins-value { font-size: 16px; font-weight: bold; color: #aaa; }

#main-screen { min-height: 120px; }
.idle-hint { font-size: 13px; color: #444; letter-spacing: 1px; }

@keyframes flashUp   { 0% { color: #44cc88; } 100% { color: #f0c040; } }
@keyframes flashDown { 0% { color: #ff5555; } 100% { color: #f0c040; } }
#money-value.flash-up   { animation: flashUp 0.4s ease; }
#money-value.flash-down { animation: flashDown 0.4s ease; }

#controls {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px;
  background: #111;
  border-top: 1px solid #1e1e1e;
}

.speed-btns { display: flex; gap: 8px; }
.speed-btn {
  flex: 1;
  padding: 10px 0;
  border-radius: 10px;
  background: #1a1a1a;
  border: 1px solid #444;
  font-size: 13px;
  font-weight: bold;
  color: #ccc;
  cursor: pointer;
}
.speed-btn.active {
  background: linear-gradient(135deg, #c9a227, #7a5c00);
  border-color: #f0e090;
  color: #fff;
}
.speed-btn:disabled { opacity: 0.4; cursor: not-allowed; }

.rate-select-block, .confidence-select-block {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 12px;
  color: #888;
}

.ctrl-label { font-size: 11px; color: #666; }

.rate-select-block select, .confidence-select-block select {
  background: #1a1a1a;
  color: #ccc;
  border: 1px solid #444;
  border-radius: 8px;
  padding: 6px 10px;
  font-size: 13px;
}
.rate-select-block select:disabled { opacity: 0.6; }

.hide-rate-label { display: flex; align-items: center; gap: 4px; font-size: 11px; color: #888; }

#hidden-rate-label { font-size: 13px; color: #888; letter-spacing: 2px; }

#reveal-answer-link { font-size: 11px; color: #88ccff; text-decoration: underline; cursor: pointer; }

#reveal-answer-buttons { display: flex; gap: 6px; }
.btn-guess {
  padding: 6px 10px;
  border-radius: 8px;
  background: #1a1a1a;
  border: 1px solid #444;
  color: #ccc;
  font-size: 12px;
  cursor: pointer;
}

#reveal-answer-result { font-size: 12px; color: #f0c040; font-weight: bold; }

#end-btn {
  align-self: flex-end;
  font-size: 12px;
  color: #666;
  background: none;
  border: 1px solid #333;
  border-radius: 8px;
  padding: 6px 18px;
  cursor: pointer;
}
#end-btn:disabled { opacity: 0.4; cursor: not-allowed; }

#overlay {
  position: fixed;
  inset: 0;
  background: rgba(0,0,0,0.75);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 100;
  padding: 20px;
}

#overlay-box { width: 100%; max-width: 340px; }
```

**注意:** `[hidden] { display: none !important; }` は、`.hrow` や `#overlay` など既存のCSSがID/クラスセレクタで `display` を指定している要素に対して `hidden` 属性が正しく効くようにするために必須（属性セレクタはID/クラスよりCSS詳細度が低く、`!important` なしだと上書きされて消えない）。

- [ ] **Step 3: コミット**

```bash
git add style.css
git commit -m "feat: 放置フォーマット用のスタイルを追加(既存CSSをベースに拡張)"
```

---

## Task 6: script.js（状態・描画・操作系のスケルトン）

**Files:**
- Create: `C:\Users\ab_99\pachinko-simulator-ghoul-idle\script.js`

- [ ] **Step 1: script.js に状態・DOM参照・描画・操作バインディングを実装**

```js
'use strict';

const game = {
  money: INITIAL_MONEY,
  lastRenderedMoney: null,
  totalSpins: 0,
  startTime: null,
  elapsedTimerId: null,
  speed: DEFAULT_SPEED,
  spinRate: DEFAULT_IDLE_SPIN_RATE,
  rateLocked: false,
  hideRate: false,
  hiddenActualRate: null,
  hiddenRevealed: false,
  hiddenGuessResult: null,
  confidence: DEFAULT_ENZOKU_CONFIDENCE,
  mode: 'normal',
  rush: null,
  hits: { zugar: 0, charge: 0, rushHit: 0 },
  atmRefillCount: 0,
  paused: false,
  ended: false,
  pendingTimeoutId: null,
  log: [],
};

let moneyValueEl, elapsedValueEl, totalSpinsValueEl, rushRowEl,
    stRemainingValueEl, chainCountValueEl, speedBtnEls, rateSelectEl,
    hideRateCheckboxEl, hiddenRateLabelEl, revealAnswerLinkEl,
    revealAnswerButtonsEl, revealAnswerResultEl, confidenceSelectEl,
    endBtnEl, overlayEl, overlayBoxEl, logListEl;

function cacheDomRefs() {
  moneyValueEl = document.getElementById('money-value');
  elapsedValueEl = document.getElementById('elapsed-value');
  totalSpinsValueEl = document.getElementById('total-spins-value');
  rushRowEl = document.getElementById('rush-row');
  stRemainingValueEl = document.getElementById('st-remaining-value');
  chainCountValueEl = document.getElementById('chain-count-value');
  speedBtnEls = Array.from(document.querySelectorAll('.speed-btn'));
  rateSelectEl = document.getElementById('rate-select');
  hideRateCheckboxEl = document.getElementById('hide-rate-checkbox');
  hiddenRateLabelEl = document.getElementById('hidden-rate-label');
  revealAnswerLinkEl = document.getElementById('reveal-answer-link');
  revealAnswerButtonsEl = document.getElementById('reveal-answer-buttons');
  revealAnswerResultEl = document.getElementById('reveal-answer-result');
  confidenceSelectEl = document.getElementById('confidence-select');
  endBtnEl = document.getElementById('end-btn');
  overlayEl = document.getElementById('overlay');
  overlayBoxEl = document.getElementById('overlay-box');
  logListEl = document.getElementById('log-list');
}

function populateSelects() {
  rateSelectEl.innerHTML = IDLE_SPIN_RATE_OPTIONS.map(
    (rate) => `<option value="${rate}" ${rate === DEFAULT_IDLE_SPIN_RATE ? 'selected' : ''}>${rate}回転／千円</option>`
  ).join('');
  confidenceSelectEl.innerHTML = ENZOKU_CONFIDENCE_OPTIONS.map(
    (c) => `<option value="${c}" ${c === DEFAULT_ENZOKU_CONFIDENCE ? 'selected' : ''}>${c}%</option>`
  ).join('');
  renderSpeedButtons();
}

function bindEvents() {
  speedBtnEls.forEach((btn) => {
    btn.addEventListener('click', () => {
      game.speed = btn.dataset.speed;
      renderSpeedButtons();
    });
  });

  rateSelectEl.addEventListener('change', () => {
    game.spinRate = Number(rateSelectEl.value);
  });

  hideRateCheckboxEl.addEventListener('change', () => {
    game.hideRate = hideRateCheckboxEl.checked;
    renderRateDisplay();
  });

  confidenceSelectEl.addEventListener('change', () => {
    game.confidence = Number(confidenceSelectEl.value);
  });

  endBtnEl.addEventListener('click', () => {
    endGame();
  });

  revealAnswerLinkEl.addEventListener('click', (e) => {
    e.preventDefault();
    showRevealAnswerButtons();
  });
}

function addLog(text, type = '') {
  game.log.unshift({ text, type });
  if (game.log.length > 50) game.log.pop();
  renderLog();
}

function renderLog() {
  logListEl.innerHTML = game.log
    .map((item) => `<div class="log-item ${item.type}">${item.text}</div>`)
    .join('');
}

function renderSpeedButtons() {
  speedBtnEls.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.speed === game.speed);
  });
}

function renderRateDisplay() {
  const showHidden = game.hideRate && !game.hiddenRevealed;
  rateSelectEl.hidden = showHidden;
  hiddenRateLabelEl.hidden = !showHidden;
  if (game.hideRate && game.hiddenRevealed) {
    rateSelectEl.hidden = false;
    rateSelectEl.value = String(game.hiddenActualRate);
  }
}

function flashMoney(cls) {
  moneyValueEl.classList.remove('flash-up', 'flash-down');
  void moneyValueEl.offsetWidth;
  moneyValueEl.classList.add(cls);
}

function render() {
  const rounded = Math.max(0, Math.round(game.money));
  if (game.lastRenderedMoney !== null) {
    if (rounded > game.lastRenderedMoney) flashMoney('flash-up');
    else if (rounded < game.lastRenderedMoney) flashMoney('flash-down');
  }
  game.lastRenderedMoney = rounded;
  moneyValueEl.textContent = rounded.toLocaleString();
  totalSpinsValueEl.textContent = game.totalSpins.toLocaleString();

  rushRowEl.hidden = game.mode !== 'rush';
  if (game.mode === 'rush' && game.rush) {
    stRemainingValueEl.textContent = game.rush.stRemaining;
    chainCountValueEl.textContent = game.rush.chainCount;
  }

  confidenceSelectEl.disabled = game.mode === 'rush';

  renderRateDisplay();
}

function renderElapsed() {
  elapsedValueEl.textContent = formatElapsed(Date.now() - game.startTime);
}

function activeSpinRate() {
  return game.hideRate ? game.hiddenActualRate : game.spinRate;
}

function lockRateControlsIfNeeded() {
  if (!game.rateLocked && game.totalSpins >= 1) {
    game.rateLocked = true;
    rateSelectEl.disabled = true;
    hideRateCheckboxEl.disabled = true;
    if (game.hideRate) {
      revealAnswerLinkEl.hidden = false;
    }
  }
}

function setControlsDisabled(disabled) {
  speedBtnEls.forEach((btn) => { btn.disabled = disabled; });
  endBtnEl.disabled = disabled;
  confidenceSelectEl.disabled = disabled;
  revealAnswerLinkEl.disabled = disabled;
}

function showOverlay(html) {
  overlayBoxEl.innerHTML = html;
  overlayEl.hidden = false;
}

function hideOverlay() {
  overlayEl.hidden = true;
  overlayBoxEl.innerHTML = '';
}

function pauseTimeout(durationMs, callback) {
  game.pendingTimeoutId = setTimeout(callback, durationMs);
}

function scheduleNextSpin() {
  if (game.paused || game.ended) return;
  const interval = SPEED_INTERVAL_MS[game.speed];
  game.pendingTimeoutId = setTimeout(runSpin, interval);
}

function runSpin() {
  if (game.mode === 'rush') {
    runRushSpinIdle();
  } else {
    runNormalSpinIdle();
  }
}
```

**この時点では `runNormalSpinIdle` / `runRushSpinIdle` / `endGame` / `showRevealAnswerButtons` は未定義。Task 7・8で追記するまでブラウザで開くとエラーになるのは想定通り。**

- [ ] **Step 2: コミット**

```bash
git add script.js
git commit -m "feat: ゲーム状態・描画・操作バインディングのスケルトンを追加"
```

---

## Task 7: script.js（通常時フロー：先バレ・チャージ・LTチャレンジ）

**Files:**
- Modify: `C:\Users\ab_99\pachinko-simulator-ghoul-idle\script.js`

- [ ] **Step 1: 演出ポップアップのHTMLテンプレート関数を追記**

`script.js` の末尾（`function runSpin() {...}` の後）に追記:

```js
// ---- 演出テンプレート ----

function enzokuPopupHtml() {
  return `
    <div class="screen">
      <div class="enzoku-label">先バレ発生！</div>
      <img src="画像/グール先バレ.webp" class="enzoku-img" alt="先バレ演出">
    </div>
  `;
}

function resultPopupHtml(text, cls) {
  return `
    <div class="screen">
      <div class="result-main ${cls}">${text}</div>
    </div>
  `;
}

function payoutPopupHtml(title, amountText) {
  return `
    <div class="screen">
      <div class="result-main win">${title}</div>
      <div class="result-balls">${amountText}</div>
    </div>
  `;
}

function ltChallengePopupHtml() {
  return `
    <div class="screen">
      <div class="result-main charge">LTチャレンジ中…</div>
    </div>
  `;
}

function chargePopupHtml() {
  return `
    <div class="screen">
      <div class="result-main charge">喰種CHARGE！</div>
      <div class="result-balls">＋280球(1,120円)</div>
    </div>
  `;
}

function chargeLtAnnouncePopupHtml() {
  return `
    <div class="screen">
      <div class="rush-announce">LT当選！</div>
    </div>
  `;
}
```

- [ ] **Step 2: 通常時フロー（先バレ・チャージ）を追記**

`script.js` の末尾に追記:

```js
// ---- 通常時フロー ----

function runNormalSpinIdle() {
  game.totalSpins++;
  lockRateControlsIfNeeded();

  const rate = activeSpinRate();
  const costBalls = rollSpinCostBalls(rate, Math.random);
  const costYen = ballsToYen(costBalls);
  game.money -= costYen;
  if (game.money <= 0) {
    game.money = 0;
  }
  render();

  if (game.money <= 0) {
    showZeroMoneyPopup();
    return;
  }

  const result = spinNormal(game.confidence);

  if (result === 'miss') {
    scheduleNextSpin();
    return;
  }

  if (result === 'zugar' || result === 'false_enzoku') {
    handleEnzokuFlow(result);
    return;
  }

  handleChargeFlow();
}

function handleEnzokuFlow(result) {
  showOverlay(enzokuPopupHtml());
  addLog('先バレ発生！');
  pauseTimeout(EFFECT_DURATIONS_MS.enzoku, () => {
    if (result === 'false_enzoku') {
      showOverlay(resultPopupHtml('はずれ', 'lose'));
      addLog('はずれ');
      pauseTimeout(EFFECT_DURATIONS_MS.enzokuJudge, () => {
        hideOverlay();
        scheduleNextSpin();
      });
      return;
    }
    showOverlay(resultPopupHtml('図柄ぞろい！', 'win'));
    addLog('図柄ぞろい！', 'win');
    pauseTimeout(EFFECT_DURATIONS_MS.enzokuJudge, () => {
      awardZugarPayout();
    });
  });
}

function awardZugarPayout() {
  game.money += ballsToYen(1400);
  game.hits.zugar++;
  addLog('1500大当たり ＋1400球(5,600円)', 'win');
  showOverlay(payoutPopupHtml('1500大当たり', '+5,600円'));
  render();
  pauseTimeout(EFFECT_DURATIONS_MS.zugarWin, () => {
    runZugarLtChallenge();
  });
}

function runZugarLtChallenge() {
  showOverlay(ltChallengePopupHtml());
  const success = rollZugarLtChallenge();
  pauseTimeout(EFFECT_DURATIONS_MS.ltChallenge, () => {
    if (success) {
      addLog('LTチャレンジ成功！ → RUSH突入', 'rush');
      enterRush();
    } else {
      addLog('LTチャレンジ失敗 → 通常へ');
    }
    hideOverlay();
    scheduleNextSpin();
  });
}

function handleChargeFlow() {
  game.money += ballsToYen(280);
  game.hits.charge++;
  render();
  showOverlay(chargePopupHtml());
  addLog('チャージ ＋280球(1,120円)', 'charge');
  const ltWin = rollChargeLt();
  pauseTimeout(EFFECT_DURATIONS_MS.charge, () => {
    if (!ltWin) {
      hideOverlay();
      scheduleNextSpin();
      return;
    }
    showOverlay(chargeLtAnnouncePopupHtml());
    addLog('LT当選！', 'rush');
    pauseTimeout(EFFECT_DURATIONS_MS.chargeLtAnnounce, () => {
      enterRush();
      hideOverlay();
      scheduleNextSpin();
    });
  });
}

function enterRush() {
  game.mode = 'rush';
  game.rush = createRushState();
  render();
}
```

**この時点でも `runRushSpinIdle` / `showZeroMoneyPopup` / `endGame` / `showRevealAnswerButtons` はまだ未定義（Task 8で追加）。**

- [ ] **Step 3: コミット**

```bash
git add script.js
git commit -m "feat: 通常時の自動進行フロー(先バレ・チャージ・LTチャレンジ)を実装"
```

---

## Task 8: script.js（RUSHフロー・所持金0円・終了・回転数非表示の答え合わせ・初期化）

**Files:**
- Modify: `C:\Users\ab_99\pachinko-simulator-ghoul-idle\script.js`

- [ ] **Step 1: RUSH演出テンプレートとRUSHフローを追記**

`script.js` の末尾に追記:

```js
// ---- RUSH演出テンプレート ----

function rushHitPopupHtml(isBig, chainCount) {
  const label = isBig ? '6000個' : '3000個';
  const balls = isBig ? 5600 : 2800;
  return `
    <div class="screen">
      <img src="画像/RUSH中　追加ボーナス演出.png" class="enzoku-img" alt="RUSHボーナス演出">
      <div class="add-rush-title">${label}！</div>
      <div class="chain-label">＋${balls}球 (${chainCount}連)</div>
    </div>
  `;
}

function rushResultPopupHtml(chainCount) {
  return `
    <div class="screen">
      <div class="rush-result-title">RUSH終了</div>
      <div class="rush-result-box">
        <div class="result-row highlight">
          <span class="rr-label">連チャン数</span>
          <span class="rr-val gold">${chainCount}連</span>
        </div>
      </div>
    </div>
  `;
}

// ---- RUSH中フロー ----
// 連チャン数は logic.js の rushState.chainCount（applyRushSpinが大当たりのたびに
// 自動加算する）をそのまま使う。script.js側では二重管理しない。

function runRushSpinIdle() {
  game.totalSpins++;
  const { rushState, outcome } = applyRushSpin(game.rush);
  game.rush = rushState;
  render();

  if (outcome === 'miss') {
    scheduleNextSpin();
    return;
  }

  if (outcome === 'st_end') {
    finishRush();
    return;
  }

  const isBig = outcome === 'hit_big';
  const balls = isBig ? 5600 : 2800;
  game.money += ballsToYen(balls);
  game.hits.rushHit++;
  render();
  addLog(`${isBig ? '6000個' : '3000個'}！ ＋${balls}球 (${game.rush.chainCount}連)`, 'rush');
  showOverlay(rushHitPopupHtml(isBig, game.rush.chainCount));
  pauseTimeout(EFFECT_DURATIONS_MS.rushHit, () => {
    hideOverlay();
    scheduleNextSpin();
  });
}

function finishRush() {
  const finalChain = game.rush.chainCount;
  addLog(`RUSH終了（${finalChain}連）`, 'rush');
  showOverlay(rushResultPopupHtml(finalChain));
  pauseTimeout(EFFECT_DURATIONS_MS.rushResult, () => {
    hideOverlay();
    game.mode = 'normal';
    game.rush = null;
    render();
    scheduleNextSpin();
  });
}
```

- [ ] **Step 2: 所持金0円フローと終了フローを追記**

`script.js` の末尾に追記:

```js
// ---- 所持金0円フロー ----

function zeroMoneyPopupHtml() {
  return `
    <div class="screen">
      <div class="result-main lose">所持金がなくなりました</div>
      <button type="button" class="btn-action" id="continue-btn">継続する</button>
      <button type="button" class="btn-sub" id="end-from-zero-btn">終了する</button>
    </div>
  `;
}

function atmWaitPopupHtml() {
  return `
    <div class="screen">
      <div class="result-main charge">ATMへ向かっています…</div>
    </div>
  `;
}

function showZeroMoneyPopup() {
  game.paused = true;
  showOverlay(zeroMoneyPopupHtml());
  document.getElementById('continue-btn').addEventListener('click', handleContinueAfterZero);
  document.getElementById('end-from-zero-btn').addEventListener('click', handleEndAfterZero);
}

function handleContinueAfterZero() {
  showOverlay(atmWaitPopupHtml());
  setControlsDisabled(true);
  game.pendingTimeoutId = setTimeout(() => {
    game.money += ATM_REFILL_YEN;
    game.atmRefillCount++;
    addLog(`ATM補充 ＋${ATM_REFILL_YEN.toLocaleString()}円`, 'add');
    game.paused = false;
    setControlsDisabled(false);
    hideOverlay();
    render();
    scheduleNextSpin();
  }, ATM_WAIT_MS);
}

function handleEndAfterZero() {
  endGame();
}

// ---- 終了フロー ----

function finalResultPopupHtml(result) {
  const hiddenLine = game.hideRate
    ? `<div class="result-row">
         <span class="rr-label">回転効率(非表示モード)</span>
         <span class="rr-val">${game.hiddenActualRate}回転／千円${
           game.hiddenGuessResult === null
             ? '（未回答）'
             : game.hiddenGuessResult.correct
               ? '（予想的中）'
               : '（予想はずれ）'
         }</span>
       </div>`
    : '';
  return `
    <div class="screen">
      <div class="rush-result-title">結果</div>
      <div class="rush-result-box">
        <div class="result-row highlight">
          <span class="rr-label">最終所持金</span>
          <span class="rr-val gold">${Math.round(game.money).toLocaleString()}円</span>
        </div>
        <div class="result-row">
          <span class="rr-label">収支</span>
          <span class="rr-val">${result.profit >= 0 ? '+' : ''}${result.profit.toLocaleString()}円</span>
        </div>
        <div class="result-row">
          <span class="rr-label">プレイ時間</span>
          <span class="rr-val">${formatElapsed(Date.now() - game.startTime)}</span>
        </div>
        <div class="result-row">
          <span class="rr-label">総回転数</span>
          <span class="rr-val">${game.totalSpins.toLocaleString()}回</span>
        </div>
        <hr class="result-hr">
        <div class="result-row">
          <span class="rr-label">図柄揃い</span>
          <span class="rr-val">${game.hits.zugar}回</span>
        </div>
        <div class="result-row">
          <span class="rr-label">チャージ</span>
          <span class="rr-val">${game.hits.charge}回</span>
        </div>
        <div class="result-row">
          <span class="rr-label">RUSH中大当たり</span>
          <span class="rr-val">${game.hits.rushHit}回</span>
        </div>
        ${hiddenLine}
      </div>
    </div>
  `;
}

function endGame() {
  if (game.ended) return;
  game.ended = true;
  game.paused = true;
  clearInterval(game.elapsedTimerId);
  if (game.pendingTimeoutId) clearTimeout(game.pendingTimeoutId);
  setControlsDisabled(true);
  const result = calcFinalResult({ finalMoney: game.money, atmRefillCount: game.atmRefillCount });
  showOverlay(finalResultPopupHtml(result));
}
```

- [ ] **Step 3: 「答えを見る」機能と初期化処理を追記**

`script.js` の末尾に追記:

```js
// ---- 答えを見る ----

function showRevealAnswerButtons() {
  revealAnswerLinkEl.hidden = true;
  revealAnswerButtonsEl.hidden = false;
  revealAnswerButtonsEl.innerHTML = IDLE_SPIN_RATE_OPTIONS.map(
    (rate) => `<button type="button" class="btn-guess" data-guess="${rate}">${rate}回転</button>`
  ).join('');
  revealAnswerButtonsEl.querySelectorAll('.btn-guess').forEach((btn) => {
    btn.addEventListener('click', () => {
      const guess = Number(btn.dataset.guess);
      const judged = judgeGuess(game.hiddenActualRate, guess);
      game.hiddenGuessResult = judged;
      game.hiddenRevealed = true;
      revealAnswerButtonsEl.hidden = true;
      revealAnswerResultEl.hidden = false;
      revealAnswerResultEl.textContent = judged.correct
        ? '正解！'
        : `不正解…正解は${judged.actualRate}回転でした`;
      renderRateDisplay();
    });
  });
}

// ---- 初期化 ----

function initGame() {
  game.hiddenActualRate = pickHiddenRate(IDLE_SPIN_RATE_OPTIONS, Math.random);
  game.startTime = Date.now();
  game.elapsedTimerId = setInterval(renderElapsed, 1000);
  render();
  renderElapsed();
  scheduleNextSpin();
}

document.addEventListener('DOMContentLoaded', () => {
  cacheDomRefs();
  populateSelects();
  bindEvents();
  initGame();
});
```

- [ ] **Step 4: Node の構文チェックで全体が壊れていないことを確認**

Run: `node --check "/c/Users/ab_99/pachinko-simulator-ghoul-idle/script.js"`
Expected: 何も出力されず終了コード0（構文エラーなし）

- [ ] **Step 5: コミット**

```bash
git add script.js
git commit -m "feat: RUSHフロー・所持金0円/ATM補充・終了・回転数予想機能・初期化処理を実装"
```

---

## Task 9: Playwright によるブラウザ動作確認

各分岐（先バレ→RUSH突入、チャージ→RUSH突入、外れ、所持金0円→ATM補充、回転数非表示モード、終了）を `Math.random` をモックしながら実際のブラウザで確認する。検証スクリプトは一時的な確認用のため、プロジェクトにはコミットせずスクラッチパッドに置く。

**Files:**
- Create: `C:\Users\ab_99\AppData\Local\Temp\claude\C--Users-ab-99\76799e86-0c8e-4fcb-89af-c7b5620c73d4\scratchpad\verify-ghoul-idle.js`

- [ ] **Step 1: Playwright がインストール済みか確認し、なければ導入**

Run: `npx --yes playwright --version`
Expected: バージョン番号が表示される。もし未インストールなら `npx --yes playwright install chromium` を実行する

- [ ] **Step 2: 検証スクリプトを作成**

```js
'use strict';
const { chromium } = require('playwright');
const path = require('path');

const URL = 'file://' + path.resolve(
  'C:/Users/ab_99/pachinko-simulator-ghoul-idle/index.html'
).replace(/\\/g, '/');

let pass = 0;
let fail = 0;

function assertEqual(actual, expected, label) {
  if (actual === expected) {
    pass++;
    console.log(`OK: ${label}`);
  } else {
    fail++;
    console.log(`NG: ${label} (expected=${JSON.stringify(expected)} actual=${JSON.stringify(actual)})`);
  }
}

function assertTrue(actual, label) {
  assertEqual(Boolean(actual), true, label);
}

// Math.random をキューで差し替える。キューが尽きたら常に0.9999(ほぼ確実にmiss)を返す。
async function mockRandomQueue(page, queue) {
  await page.evaluate((q) => {
    const values = q.slice();
    window.__origRandom = Math.random;
    Math.random = () => (values.length ? values.shift() : 0.9999);
  }, queue);
}

async function scenarioZugarToRush(browser) {
  const page = await browser.newPage();
  await page.goto(URL);
  await mockRandomQueue(page, [0.5, 0.5, 0.0001, 0.1]);
  // cost(0.5,0.5) -> zugar判定(0.0001<P_ZUGAR) -> zugar
  // LTチャレンジ(0.1<0.5) -> 成功
  await page.waitForTimeout(600 + 1500 + 1200 + 1200 + 1500 + 500);
  const mode = await page.evaluate(() => game.mode);
  const zugarCount = await page.evaluate(() => game.hits.zugar);
  assertEqual(mode, 'rush', 'zugar→LTチャレンジ成功でRUSHモードに入る');
  assertEqual(zugarCount, 1, 'zugar払い出しが1回カウントされる');
  await page.close();
}

async function scenarioChargeToRush(browser) {
  const page = await browser.newPage();
  await page.goto(URL);
  await mockRandomQueue(page, [0.5, 0.5, 0.5, 0.5, 0.0001, 0.0001]);
  // cost(0.5,0.5) -> zugar判定fail(0.5) -> false_enzoku判定fail(0.5) -> charge判定pass(0.0001)
  // rollChargeLt(0.0001<0.01) -> 成功
  await page.waitForTimeout(600 + 1200 + 1500 + 500);
  const mode = await page.evaluate(() => game.mode);
  const chargeCount = await page.evaluate(() => game.hits.charge);
  assertEqual(mode, 'rush', 'チャージ→LT当選でRUSHモードに入る');
  assertEqual(chargeCount, 1, 'チャージ払い出しが1回カウントされる');
  await page.close();
}

async function scenarioZeroMoneyAtm(browser) {
  const page = await browser.newPage();
  await page.goto(URL);
  await page.evaluate(() => {
    game.paused = true;
    if (game.pendingTimeoutId) clearTimeout(game.pendingTimeoutId);
    game.money = 0;
    render();
    showZeroMoneyPopup();
  });
  const popupVisible = await page.evaluate(() => !document.getElementById('overlay').hidden);
  assertTrue(popupVisible, '所持金0円でオーバーレイが表示される');
  await page.click('#continue-btn');
  await page.waitForTimeout(3200);
  const moneyAfter = await page.evaluate(() => game.money);
  const refillCount = await page.evaluate(() => game.atmRefillCount);
  assertEqual(moneyAfter, 30000, 'ATM補充後の所持金が30,000円になる');
  assertEqual(refillCount, 1, 'ATM補充回数が1回カウントされる');
  await page.close();
}

async function scenarioHiddenRateGuess(browser) {
  const page = await browser.newPage();
  await page.goto(URL);
  await page.check('#hide-rate-checkbox');
  const selectHiddenBefore = await page.evaluate(() => document.getElementById('rate-select').hidden);
  assertTrue(selectHiddenBefore, '非表示チェックON直後にプルダウンが隠れる');

  await mockRandomQueue(page, [0.5, 0.5, 0.9999, 0.9999, 0.9999]);
  await page.waitForTimeout(600);
  const locked = await page.evaluate(() => document.getElementById('rate-select').disabled);
  const linkVisible = await page.evaluate(() => !document.getElementById('reveal-answer-link').hidden);
  assertTrue(locked, '最初の1回転後にプルダウンがロックされる');
  assertTrue(linkVisible, '非表示モードでは「答えを見る」リンクが表示される');

  await page.click('#reveal-answer-link');
  const actualRate = await page.evaluate(() => game.hiddenActualRate);
  await page.click(`.btn-guess[data-guess="${actualRate}"]`);
  const resultText = await page.evaluate(() => document.getElementById('reveal-answer-result').textContent);
  assertEqual(resultText, '正解！', '実際の値を選ぶと「正解！」と表示される');
  await page.close();
}

async function scenarioEndButton(browser) {
  const page = await browser.newPage();
  await page.goto(URL);
  await page.click('#end-btn');
  const ended = await page.evaluate(() => game.ended);
  const overlayHidden = await page.evaluate(() => document.getElementById('overlay').hidden);
  assertTrue(ended, '終了するボタンでgame.endedがtrueになる');
  assertEqual(overlayHidden, false, '終了するボタンで結果オーバーレイが表示される');
  await page.close();
}

(async () => {
  const browser = await chromium.launch();
  await scenarioZugarToRush(browser);
  await scenarioChargeToRush(browser);
  await scenarioZeroMoneyAtm(browser);
  await scenarioHiddenRateGuess(browser);
  await scenarioEndButton(browser);
  await browser.close();

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail > 0 ? 1 : 0);
})();
```

- [ ] **Step 3: 検証スクリプトを実行**

Run: `node "C:\Users\ab_99\AppData\Local\Temp\claude\C--Users-ab-99\76799e86-0c8e-4fcb-89af-c7b5620c73d4\scratchpad\verify-ghoul-idle.js"`
Expected: すべて `OK:` で終了コード0。`NG:` が出た場合は該当箇所のロジック（`script.js` の該当フロー関数）を見直して修正し、再実行する

- [ ] **Step 4: 目視確認（任意）**

`file:///C:/Users/ab_99/pachinko-simulator-ghoul-idle/index.html` をブラウザで直接開き、数十秒放置して以下を目視確認する:
- 所持金が自動で増減し続ける
- 速度切替ボタンで間隔が変わる
- 回転効率プルダウンが最初の1回転後にグレーアウトする

---

## Task 10: README とスコープ外事項の記録・最終コミット

**Files:**
- Create: `C:\Users\ab_99\pachinko-simulator-ghoul-idle\README.md`

- [ ] **Step 1: README.md を作成**

```markdown
# パチンコシミュレーター（東京喰種版・放置ver）

`pachinko-simulator-ghoul`（手打ちタイプ）のスペック・抽選ロジックをそのまま流用し、
「所持金が自動で増減する様子を見続ける」新フォーマットにしたバージョン。

- ロジックの正: `logic.js`（`pachinko-simulator-ghoul` から無改造で移植）
- 放置フォーマット固有のロジック: `idle-engine.js`（`node --test` でユニットテスト済み）
- ゲームループ・描画: `script.js`

## ローカルでの動作確認

`index.html` をブラウザで直接開くだけで動作する（ビルド不要）。

## テスト

```bash
npm test
```

## 設計書・実装計画

- `docs/superpowers/specs/2026-08-02-ghoul-idle-format-design.md`
- `docs/superpowers/plans/2026-08-02-ghoul-idle-format.md`

## スコープ外（今回未実施）

- GitHubへのリモートリポジトリ作成・push
- `pachinko-simulator-ghoul`（既存の手打ちタイプ）側の変更
```

- [ ] **Step 2: 最終コミット**

```bash
cd "/c/Users/ab_99/pachinko-simulator-ghoul-idle"
git add README.md
git commit -m "docs: READMEを追加"
git log --oneline
```

Expected: Task 1〜10の一連のコミットが履歴に並んでいる
