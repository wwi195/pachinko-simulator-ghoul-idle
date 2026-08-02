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
