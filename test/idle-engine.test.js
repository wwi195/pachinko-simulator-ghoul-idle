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
  calcFinalResult,
  judgeGuess,
  TIME_OF_DAY_START_SECONDS,
  DEFAULT_TIME_OF_DAY,
  CLOSING_TIME_SECONDS,
  SPIN_TIME_SECONDS,
  spinTimeSeconds,
  calcBonusTimeChunks,
  formatClock,
  formatDuration,
  calcHourlyRate,
  TOILET_BREAK_TRIGGER_SECONDS,
  TOILET_BREAK_GAME_SECONDS,
  TOILET_BREAK_REAL_MS,
  ATM_TIME_ADD_SECONDS,
  exchangeForSpin,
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

test('exchangeForSpin: 持ち球が足りていれば所持金は減らず持ち球だけ減る', () => {
  const result = exchangeForSpin({ balls: 100, money: 100000, costBalls: 15 });
  assert.equal(result.balls, 85);
  assert.equal(result.money, 100000);
  assert.equal(result.affordable, true);
});

test('exchangeForSpin: 持ち球が足りない分は所持金から1000円単位で交換する', () => {
  const result = exchangeForSpin({ balls: 5, money: 100000, costBalls: 15 });
  // 不足10球 -> 1000円分(250球)交換 -> 250-10=240球残る
  assert.equal(result.balls, 240);
  assert.equal(result.money, 99000);
  assert.equal(result.affordable, true);
});

test('exchangeForSpin: 所持金0で持ち球も足りなければ交換できない', () => {
  const result = exchangeForSpin({ balls: 0, money: 500, costBalls: 15 });
  assert.equal(result.affordable, false);
  assert.equal(result.balls, 0);
  assert.equal(result.money, 500);
});

test('exchangeForSpin: 所持金がちょうど1000円あれば交換できる', () => {
  const result = exchangeForSpin({ balls: 0, money: 1000, costBalls: 15 });
  assert.equal(result.affordable, true);
  assert.equal(result.balls, 235);
  assert.equal(result.money, 0);
});

test('exchangeForSpin: 不足分が250球を超える場合は複数単位を交換する', () => {
  const result = exchangeForSpin({ balls: 0, money: 5000, costBalls: 300 });
  // 不足300球 -> ceil(300/250)=2単位(2000円) -> 500-300=200球残る
  assert.equal(result.balls, 200);
  assert.equal(result.money, 3000);
  assert.equal(result.affordable, true);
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

test('TIME_OF_DAY_START_SECONDS と DEFAULT_TIME_OF_DAY は仕様通り', () => {
  assert.deepEqual(TIME_OF_DAY_START_SECONDS, {
    morning: 9 * 3600,
    noon: 13 * 3600,
    night: 18 * 3600,
  });
  assert.equal(DEFAULT_TIME_OF_DAY, 'morning');
});

test('CLOSING_TIME_SECONDS は22:30', () => {
  assert.equal(CLOSING_TIME_SECONDS, 22 * 3600 + 30 * 60);
});

test('SPIN_TIME_SECONDS と spinTimeSeconds は仕様通り', () => {
  assert.deepEqual(SPIN_TIME_SECONDS, { 17: 9.70, 15: 11.0, 19: 8.68 });
  assert.equal(spinTimeSeconds(17), 9.70);
  assert.equal(spinTimeSeconds(15), 11.0);
  assert.equal(spinTimeSeconds(19), 8.68);
});

test('calcBonusTimeChunks: 出玉0は0チャンク', () => {
  assert.equal(calcBonusTimeChunks(0), 0);
});

test('calcBonusTimeChunks: 1500発以下は1チャンク(10分)', () => {
  assert.equal(calcBonusTimeChunks(1), 1);
  assert.equal(calcBonusTimeChunks(280), 1);
  assert.equal(calcBonusTimeChunks(1500), 1);
});

test('calcBonusTimeChunks: 1500発超は5000発ごとに追加、端数は切り上げ', () => {
  assert.equal(calcBonusTimeChunks(1501), 2);
  assert.equal(calcBonusTimeChunks(6500), 2);
  assert.equal(calcBonusTimeChunks(6501), 3);
  assert.equal(calcBonusTimeChunks(11500), 3);
  assert.equal(calcBonusTimeChunks(11501), 4);
});

test('formatClock: 9時ちょうどは09:00', () => {
  assert.equal(formatClock(9 * 3600), '09:00');
});

test('formatClock: 22:30は22:30', () => {
  assert.equal(formatClock(CLOSING_TIME_SECONDS), '22:30');
});

test('formatClock: 分の端数は切り捨て', () => {
  assert.equal(formatClock(9 * 3600 + 65), '09:01');
});

test('formatDuration: 5時間30分', () => {
  assert.equal(formatDuration(5 * 3600 + 30 * 60), '5時間30分');
});

test('formatDuration: 1時間未満は分のみ', () => {
  assert.equal(formatDuration(10 * 60), '10分');
});

test('calcHourlyRate: 1時間経過で5000円の収支なら時給5000円', () => {
  assert.equal(calcHourlyRate(5000, 3600), 5000);
});

test('calcHourlyRate: 2時間経過で10000円の収支なら時給5000円', () => {
  assert.equal(calcHourlyRate(10000, 7200), 5000);
});

test('calcHourlyRate: 経過0秒なら0円(ゼロ除算しない)', () => {
  assert.equal(calcHourlyRate(1000, 0), 0);
});

test('トイレ休憩・ATM関連の定数が仕様通り', () => {
  assert.equal(TOILET_BREAK_TRIGGER_SECONDS, 5 * 3600);
  assert.equal(TOILET_BREAK_GAME_SECONDS, 3 * 60);
  assert.equal(TOILET_BREAK_REAL_MS, 3000);
  assert.equal(ATM_TIME_ADD_SECONDS, 15 * 60);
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
  assert.deepEqual(SPEED_INTERVAL_MS, { low: 500, mid: 150, high: 50 });
  assert.equal(DEFAULT_SPEED, 'mid');
  assert.equal(ATM_WAIT_MS, 3000);
  assert.equal(ATM_REFILL_YEN, 30000);
  assert.equal(INITIAL_MONEY, 100000);
  assert.deepEqual(EFFECT_DURATIONS_MS, {
    enzoku: 1500,
    enzokuJudge: 1200,
    zugarWin: 1200,
    ltChallenge: 1500,
    ltEntryAnnounce: 2000,
    charge: 1200,
    chargeLtAnnounce: 1500,
    rushHit: 1200,
    rushResult: 1500,
  });
});
