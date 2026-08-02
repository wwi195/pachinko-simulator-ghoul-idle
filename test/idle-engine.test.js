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
