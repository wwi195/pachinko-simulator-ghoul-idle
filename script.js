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
