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
  SPEED_INTERVAL_MS,
  DEFAULT_SPEED,
  EFFECT_DURATIONS_MS,
  ATM_WAIT_MS,
  ATM_REFILL_YEN,
  INITIAL_MONEY,
  formatElapsed,
  calcFinalResult,
  judgeGuess,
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
