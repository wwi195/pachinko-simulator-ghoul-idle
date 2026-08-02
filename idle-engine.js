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
    SPEED_INTERVAL_MS,
    DEFAULT_SPEED,
    EFFECT_DURATIONS_MS,
    ATM_WAIT_MS,
    ATM_REFILL_YEN,
    INITIAL_MONEY,
    formatElapsed,
    calcFinalResult,
    judgeGuess,
  };
}
