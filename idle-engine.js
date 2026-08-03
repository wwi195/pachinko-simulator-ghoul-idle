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

// 所持金(現金)と持ち球は別々のプール。持ち球が1回転のコストに足りない場合のみ、
// 不足分を1000円単位で所持金から持ち球に交換する(実機の「球を借りる」動作に相当)。
// 所持金がその交換に足りなければ交換せず affordable:false を返す。
function exchangeForSpin({ balls, money, costBalls }) {
  if (balls >= costBalls) {
    return { balls: balls - costBalls, money, affordable: true };
  }
  const shortfall = costBalls - balls;
  const units = Math.ceil(shortfall / BALLS_PER_1000YEN);
  const yenNeeded = units * 1000;
  if (money < yenNeeded) {
    return { balls, money, affordable: false };
  }
  return {
    balls: units * BALLS_PER_1000YEN - shortfall,
    money: money - yenNeeded,
    affordable: true,
  };
}

function pickHiddenRate(options = IDLE_SPIN_RATE_OPTIONS, rng = Math.random) {
  const index = Math.floor(rng() * options.length);
  return options[Math.min(index, options.length - 1)];
}

const SPEED_INTERVAL_MS = { low: 500, mid: 150, high: 50 };
const DEFAULT_SPEED = 'mid';

const EFFECT_DURATIONS_MS = {
  enzoku: 1500,
  enzokuJudge: 1200,
  zugarWin: 1200,
  ltChallenge: 1500,
  ltEntryAnnounce: 2000,
  charge: 1200,
  chargeLtAnnounce: 1500,
  rushHit: 1200,
  rushResult: 1500,
};

const ATM_WAIT_MS = 3000;
const ATM_REFILL_YEN = 30000;
const ATM_TIME_ADD_SECONDS = 15 * 60; // ATM往復中、ゲーム内時計を15分進める
const INITIAL_MONEY = 100000;

// 5時間(ゲーム内経過)おきに一度、回転を止めてゲーム内時計だけを3分進める休憩
const TOILET_BREAK_TRIGGER_SECONDS = 5 * 3600;
const TOILET_BREAK_GAME_SECONDS = 3 * 60;
const TOILET_BREAK_REAL_MS = 3000;

// 経過時間(秒)に対する時給。経過0秒はゼロ除算を避けて0円を返す。
function calcHourlyRate(profit, elapsedSeconds) {
  if (elapsedSeconds <= 0) return 0;
  return profit / (elapsedSeconds / 3600);
}

// ---- ゲーム内時計 ----
// 実時間(壁時計)とは切り離し、回転・大当たりの発生イベントに応じて進む
// 「営業時間内の体感時刻」を扱う。単位は真夜中からの秒数。

const TIME_OF_DAY_START_SECONDS = {
  morning: 9 * 3600,
  noon: 13 * 3600,
  night: 18 * 3600,
};
const DEFAULT_TIME_OF_DAY = 'morning';
const CLOSING_TIME_SECONDS = 22 * 3600 + 30 * 60;

// 通常時、回転効率ごとに1回転で進む秒数
const SPIN_TIME_SECONDS = { 17: 9.70, 15: 11.0, 19: 8.68 };

function spinTimeSeconds(rate) {
  return SPIN_TIME_SECONDS[rate];
}

// 大当たり〜RUSH終了までの累計獲得出玉に応じた、加算すべき10分単位のチャンク数。
// 1500発までは1チャンク、以降は5000発ごとに1チャンク追加（端数切り上げ）。
function calcBonusTimeChunks(cumulativeBalls) {
  if (cumulativeBalls <= 0) return 0;
  if (cumulativeBalls <= 1500) return 1;
  return 1 + Math.ceil((cumulativeBalls - 1500) / 5000);
}

function formatClock(totalSeconds) {
  const totalMinutes = Math.floor(totalSeconds / 60);
  const hours = Math.floor(totalMinutes / 60) % 24;
  const minutes = totalMinutes % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(hours)}:${pad(minutes)}`;
}

function formatDuration(totalSeconds) {
  const totalMinutes = Math.floor(totalSeconds / 60);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return hours > 0 ? `${hours}時間${minutes}分` : `${minutes}分`;
}

function calcFinalResult({ finalMoney, atmRefillCount }) {
  const atmRefillTotal = atmRefillCount * ATM_REFILL_YEN;
  const profit = finalMoney - INITIAL_MONEY - atmRefillTotal;
  return { atmRefillTotal, profit };
}

function judgeGuess(actualRate, guessRate) {
  return { correct: guessRate === actualRate, actualRate };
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
    exchangeForSpin,
    pickHiddenRate,
    SPEED_INTERVAL_MS,
    DEFAULT_SPEED,
    EFFECT_DURATIONS_MS,
    ATM_WAIT_MS,
    ATM_REFILL_YEN,
    ATM_TIME_ADD_SECONDS,
    INITIAL_MONEY,
    TOILET_BREAK_TRIGGER_SECONDS,
    TOILET_BREAK_GAME_SECONDS,
    TOILET_BREAK_REAL_MS,
    calcHourlyRate,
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
  };
}
