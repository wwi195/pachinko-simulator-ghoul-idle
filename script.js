'use strict';

const game = {
  money: INITIAL_MONEY, // 所持金(現金)。持ち球が足りない時だけ1000円単位で交換される
  balls: 0,             // 持ち球。回転のコスト消費・大当たりの払い出しはすべてここで行う
  displayedProfit: 0,
  lifetimeSpins: 0,  // 通常時のみカウント。RUSH中のST消化は含まない。最終結果の「総回転数」に使用
  currentSpins: 0,   // ボーナス間（チャージ含む）の回転数。ヘッダー表示に使用し、大当たり発生でリセット
  timeOfDay: DEFAULT_TIME_OF_DAY,
  clockSeconds: TIME_OF_DAY_START_SECONDS[DEFAULT_TIME_OF_DAY], // ゲーム内時計(真夜中からの秒数)
  dayNumber: 1,
  totalPlayedSeconds: 0, // 実際にプレイした分だけの累計(閉店→翌朝のジャンプ分は含まない)
  bonusSequenceBalls: 0,        // 大当たり〜RUSH終了の一連の流れの累計獲得出玉(実数、時間加算の計算用)
  bonusMinutesChunksApplied: 0, // ↑に対してすでに加算済みの10分チャンク数
  bonusSequenceDisplayBalls: 0, // 同じ一連の流れの累計出玉(表示用、各演出と同じ呼称の数字を積算)
  rushEntryCount: 0,
  maxChainCount: 0,
  toiletBreakDone: false,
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
  started: false,
  paused: false,
  userPaused: false,
  pausedAt: null,
  pauseOnEffect: false,
  effectResumeAction: null,
  ended: false,
  pendingTimeoutId: null,
  log: [],
};

let moneyValueEl, clockValueEl, totalSpinsValueEl, rushRowEl,
    stRemainingValueEl, chainCountValueEl, speedBtnEls, pauseBtnEl, rateSelectEl,
    hideRateCheckboxEl, hiddenRateLabelEl, revealAnswerLinkEl,
    revealAnswerButtonsEl, revealAnswerResultEl, confidenceSelectEl,
    endBtnEl, overlayEl, overlayBoxEl, logListEl, startBtnEl, idleHintEl,
    pauseOnEffectCheckboxEl, detailMoneyValueEl, todBtnEls,
    rushBallsRowEl, rushBallsValueEl, rushBallsChainValueEl, statsDetailEl, logAreaEl,
    detailBallsValueEl, detailDurationValueEl, detailHourlyValueEl,
    statsDetailToggleEl, statsDetailExtraEl, detailLifetimeSpinsValueEl,
    detailTotalHitsValueEl, detailChargeCountValueEl, detailZugarCountValueEl,
    detailRushEntryCountValueEl, detailRushHitCountValueEl, detailMaxChainValueEl;

function cacheDomRefs() {
  moneyValueEl = document.getElementById('money-value');
  detailMoneyValueEl = document.getElementById('detail-money-value');
  clockValueEl = document.getElementById('clock-value');
  totalSpinsValueEl = document.getElementById('total-spins-value');
  rushRowEl = document.getElementById('rush-row');
  stRemainingValueEl = document.getElementById('st-remaining-value');
  chainCountValueEl = document.getElementById('chain-count-value');
  speedBtnEls = Array.from(document.querySelectorAll('.speed-btn'));
  pauseBtnEl = document.getElementById('pause-btn');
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
  startBtnEl = document.getElementById('start-btn');
  idleHintEl = document.getElementById('idle-hint');
  pauseOnEffectCheckboxEl = document.getElementById('pause-on-effect-checkbox');
  todBtnEls = Array.from(document.querySelectorAll('.tod-btn'));
  rushBallsRowEl = document.getElementById('rush-balls-row');
  rushBallsValueEl = document.getElementById('rush-balls-value');
  rushBallsChainValueEl = document.getElementById('rush-balls-chain-value');
  statsDetailEl = document.getElementById('stats-detail');
  logAreaEl = document.getElementById('log-area');
  detailBallsValueEl = document.getElementById('detail-balls-value');
  detailDurationValueEl = document.getElementById('detail-duration-value');
  detailHourlyValueEl = document.getElementById('detail-hourly-value');
  statsDetailToggleEl = document.getElementById('stats-detail-toggle');
  statsDetailExtraEl = document.getElementById('stats-detail-extra');
  detailLifetimeSpinsValueEl = document.getElementById('detail-lifetime-spins-value');
  detailTotalHitsValueEl = document.getElementById('detail-total-hits-value');
  detailChargeCountValueEl = document.getElementById('detail-charge-count-value');
  detailZugarCountValueEl = document.getElementById('detail-zugar-count-value');
  detailRushEntryCountValueEl = document.getElementById('detail-rush-entry-count-value');
  detailRushHitCountValueEl = document.getElementById('detail-rush-hit-count-value');
  detailMaxChainValueEl = document.getElementById('detail-max-chain-value');
}

// logic.js の内部カウンタは0始まり(RUSH突入時点で0、ST中の当たりごとに+1)。
// 「初当たり＝1連目」として画面に見せるため、表示箇所ではこのヘルパー経由の値を使う。
// logic.js自体はpachinko-simulator-ghoulからの無改造移植のため変更しない。
function displayChainCount(rawChainCount) {
  return rawChainCount + 1;
}

function populateSelects() {
  rateSelectEl.innerHTML = IDLE_SPIN_RATE_OPTIONS.map(
    (rate) => `<option value="${rate}" ${rate === DEFAULT_IDLE_SPIN_RATE ? 'selected' : ''}>${rate}回転／千円</option>`
  ).join('');
  confidenceSelectEl.innerHTML = ENZOKU_CONFIDENCE_OPTIONS.map(
    (c) => `<option value="${c}" ${c === DEFAULT_ENZOKU_CONFIDENCE ? 'selected' : ''}>${c}%</option>`
  ).join('');
  renderSpeedButtons();
  renderTodButtons();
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

  pauseBtnEl.addEventListener('click', () => {
    if (game.userPaused) {
      resumeGame();
    } else {
      pauseGame();
    }
  });

  pauseOnEffectCheckboxEl.addEventListener('change', () => {
    game.pauseOnEffect = pauseOnEffectCheckboxEl.checked;
  });

  revealAnswerLinkEl.addEventListener('click', (e) => {
    e.preventDefault();
    showRevealAnswerButtons();
  });

  startBtnEl.addEventListener('click', () => {
    startGame();
  });

  todBtnEls.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (game.started) return;
      game.timeOfDay = btn.dataset.tod;
      game.clockSeconds = TIME_OF_DAY_START_SECONDS[game.timeOfDay];
      renderTodButtons();
      render();
    });
  });

  statsDetailToggleEl.addEventListener('click', () => {
    const nowHidden = !statsDetailExtraEl.hidden;
    statsDetailExtraEl.hidden = nowHidden;
    statsDetailToggleEl.textContent = nowHidden ? '▶ 詳細を見る' : '▼ 詳細を閉じる';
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

function renderTodButtons() {
  todBtnEls.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tod === game.timeOfDay);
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

// 収支の表示値は実際の金額とは別に持つ。増加は即座にそのまま反映し、
// 減少は500円分たまるたびに500円ずつ表示を減らす（実際の所持金は
// 1回転ごとに端数まで変動するが、見た目はチャンク単位で動かす）。
function updateDisplayedProfit() {
  const trueProfit = calcTrueProfit();
  const before = game.displayedProfit;
  if (trueProfit > game.displayedProfit) {
    game.displayedProfit = Math.round(trueProfit);
  } else {
    while (game.displayedProfit - trueProfit >= 500) {
      game.displayedProfit -= 500;
    }
  }
  if (game.displayedProfit > before) flashMoney('flash-up');
  else if (game.displayedProfit < before) flashMoney('flash-down');
}

// 収支 = 現在の総資産(所持金＋持ち球を円換算した価値) − 投入した総額(初期資金＋ATM補充)
function calcTrueProfit() {
  const totalWealth = game.money + ballsToYen(game.balls);
  return totalWealth - INITIAL_MONEY - game.atmRefillCount * ATM_REFILL_YEN;
}

function render() {
  updateDisplayedProfit();
  moneyValueEl.textContent = `${game.displayedProfit >= 0 ? '+' : ''}${game.displayedProfit.toLocaleString()}`;
  moneyValueEl.classList.remove('gold', 'green', 'red');
  moneyValueEl.classList.add(game.displayedProfit > 0 ? 'green' : game.displayedProfit < 0 ? 'red' : 'gold');

  detailMoneyValueEl.textContent = `${Math.max(0, Math.round(game.money)).toLocaleString()}円`;
  detailBallsValueEl.textContent = `${Math.max(0, Math.round(game.balls)).toLocaleString()}球`;

  detailDurationValueEl.textContent = formatDuration(game.totalPlayedSeconds);
  const hourly = Math.round(calcHourlyRate(calcTrueProfit(), game.totalPlayedSeconds));
  detailHourlyValueEl.textContent = `${hourly >= 0 ? '+' : ''}${hourly.toLocaleString()}円`;

  detailLifetimeSpinsValueEl.textContent = `${game.lifetimeSpins.toLocaleString()}回`;
  detailTotalHitsValueEl.textContent = `${(game.hits.zugar + game.hits.charge + game.hits.rushHit).toLocaleString()}回`;
  detailChargeCountValueEl.textContent = `${game.hits.charge}回`;
  detailZugarCountValueEl.textContent = `${game.hits.zugar}回`;
  detailRushEntryCountValueEl.textContent = `${game.rushEntryCount}回`;
  detailRushHitCountValueEl.textContent = `${game.hits.rushHit}回`;
  detailMaxChainValueEl.textContent = `${game.maxChainCount}連`;

  clockValueEl.textContent = `${game.dayNumber}日目 ${formatClock(game.clockSeconds)}`;

  totalSpinsValueEl.textContent = game.currentSpins.toLocaleString();

  rushRowEl.hidden = game.mode !== 'rush';
  rushBallsRowEl.hidden = game.mode !== 'rush';
  if (game.mode === 'rush' && game.rush) {
    stRemainingValueEl.textContent = game.rush.stRemaining;
    chainCountValueEl.textContent = displayChainCount(game.rush.chainCount);
    rushBallsChainValueEl.textContent = displayChainCount(game.rush.chainCount);
    rushBallsValueEl.textContent = game.bonusSequenceDisplayBalls.toLocaleString();
  }

  confidenceSelectEl.disabled = game.mode === 'rush';

  renderRateDisplay();
}

function activeSpinRate() {
  return game.hideRate ? game.hiddenActualRate : game.spinRate;
}

function lockRateControlsIfNeeded() {
  if (!game.rateLocked && game.lifetimeSpins >= 1) {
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
  pauseBtnEl.disabled = disabled;
  pauseOnEffectCheckboxEl.disabled = disabled;
}

function updatePauseButton() {
  pauseBtnEl.textContent = game.userPaused ? '再開する' : '一時停止';
  pauseBtnEl.classList.toggle('active', game.userPaused);
}

function pauseGame() {
  if (game.userPaused || game.paused || game.ended) return;
  game.userPaused = true;
  if (overlayEl.hidden && game.pendingTimeoutId) {
    clearTimeout(game.pendingTimeoutId);
    game.pendingTimeoutId = null;
  }
  updatePauseButton();
}

function resumeGame() {
  if (!game.userPaused) return;
  game.userPaused = false;
  updatePauseButton();

  if (game.effectResumeAction) {
    const action = game.effectResumeAction;
    game.effectResumeAction = null;
    action();
    return;
  }

  if (overlayEl.hidden) {
    scheduleNextSpin();
  }
}

// 演出の各ステップの後にどう進行するかを一箇所にまとめる。
// 「演出発生時に一時停止する」がONなら手動再開待ちにし、OFFなら従来通り
// 固定時間で自動的に次へ進む。
function advanceAfterEffect(durationMs, next) {
  if (game.pauseOnEffect) {
    game.userPaused = true;
    game.effectResumeAction = next;
    updatePauseButton();
    return;
  }
  pauseTimeout(durationMs, next);
}

// 演出表示中はメイン画面の高さを確保するため、詳細欄・履歴欄を一時的に隠す
function showOverlay(html) {
  overlayBoxEl.innerHTML = html;
  overlayEl.hidden = false;
  statsDetailEl.hidden = true;
  logAreaEl.hidden = true;
  rushRowEl.hidden = true;
  rushBallsRowEl.hidden = true;
}

function hideOverlay() {
  overlayEl.hidden = true;
  overlayBoxEl.innerHTML = '';
  statsDetailEl.hidden = false;
  logAreaEl.hidden = false;
  // RUSH表示は演出終了時点のモードに合わせて復元する(演出中にRUSHへ入る/抜けることがあるため)
  rushRowEl.hidden = game.mode !== 'rush';
  rushBallsRowEl.hidden = game.mode !== 'rush';
}

function pauseTimeout(durationMs, callback) {
  game.pendingTimeoutId = setTimeout(callback, durationMs);
}

function scheduleNextSpin() {
  if (game.paused || game.userPaused || game.ended) return;
  if (game.clockSeconds >= CLOSING_TIME_SECONDS) {
    closeShop();
    return;
  }
  if (
    game.mode === 'normal' &&
    !game.toiletBreakDone &&
    game.clockSeconds - TIME_OF_DAY_START_SECONDS[game.timeOfDay] >= TOILET_BREAK_TRIGGER_SECONDS
  ) {
    triggerToiletBreak();
    return;
  }
  const interval = SPEED_INTERVAL_MS[game.speed];
  game.pendingTimeoutId = setTimeout(runSpin, interval);
}

function toiletBreakPopupHtml() {
  return `
    <div class="screen">
      <div class="result-main charge">トイレ中…</div>
    </div>
  `;
}

// 通常時のみ発生。回転は止め、収支は動かさずゲーム内時計だけ3分進める
function triggerToiletBreak() {
  game.toiletBreakDone = true;
  game.paused = true;
  addLog('トイレ休憩', 'add');
  showOverlay(toiletBreakPopupHtml());
  setControlsDisabled(true);
  game.pendingTimeoutId = setTimeout(() => {
    game.clockSeconds += TOILET_BREAK_GAME_SECONDS;
    game.totalPlayedSeconds += TOILET_BREAK_GAME_SECONDS;
    game.paused = false;
    setControlsDisabled(false);
    hideOverlay();
    render();
    scheduleNextSpin();
  }, TOILET_BREAK_REAL_MS);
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

function payoutPopupHtml(title) {
  return `
    <div class="screen">
      <div class="result-main win">${title}</div>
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

function ltEntryAnnouncePopupHtml() {
  return `
    <div class="screen">
      <div class="rush-title">LT突入！</div>
    </div>
  `;
}

function chargePopupHtml() {
  return `
    <div class="screen">
      <div class="result-main charge">喰種CHARGE！</div>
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

// ---- 大当たり〜RUSH終了の累計時間加算 ----
// 大当たり当選からRUSH終了までの一連の流れを通した累計獲得出玉に応じて
// ゲーム内時計を進める。しきい値を新たに超えた分だけその都度加算し、
// 一連の流れが終わったら resetBonusSequence() でリセットする。

function addBonusBalls(balls) {
  game.bonusSequenceBalls += balls;
  const targetChunks = calcBonusTimeChunks(game.bonusSequenceBalls);
  const newChunks = targetChunks - game.bonusMinutesChunksApplied;
  if (newChunks > 0) {
    const addedSeconds = newChunks * 10 * 60;
    game.clockSeconds += addedSeconds;
    game.totalPlayedSeconds += addedSeconds;
    game.bonusMinutesChunksApplied = targetChunks;
  }
}

// 表示用の累計出玉。各演出の呼称(1500/3000/6000)をそのまま積算する。
function addBonusDisplayBalls(balls) {
  game.bonusSequenceDisplayBalls += balls;
}

function resetBonusSequence() {
  game.bonusSequenceBalls = 0;
  game.bonusMinutesChunksApplied = 0;
  game.bonusSequenceDisplayBalls = 0;
}

// ---- 通常時フロー ----

function runNormalSpinIdle() {
  const rate = activeSpinRate();
  const costBalls = rollSpinCostBalls(rate, Math.random);
  const exchange = exchangeForSpin({ balls: game.balls, money: game.money, costBalls });
  game.balls = exchange.balls;
  game.money = exchange.money;

  if (!exchange.affordable) {
    // 持ち球も所持金も足りず、この回転自体が成立しない
    render();
    showZeroMoneyPopup();
    return;
  }

  game.lifetimeSpins++;
  game.currentSpins++;
  lockRateControlsIfNeeded();
  game.clockSeconds += spinTimeSeconds(rate);
  game.totalPlayedSeconds += spinTimeSeconds(rate);
  render();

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
  advanceAfterEffect(EFFECT_DURATIONS_MS.enzoku, () => {
    if (result === 'false_enzoku') {
      showOverlay(resultPopupHtml('はずれ', 'lose'));
      addLog('はずれ');
      advanceAfterEffect(EFFECT_DURATIONS_MS.enzokuJudge, () => {
        hideOverlay();
        scheduleNextSpin();
      });
      return;
    }
    showOverlay(resultPopupHtml('図柄ぞろい！', 'win'));
    addLog('図柄ぞろい！', 'win');
    advanceAfterEffect(EFFECT_DURATIONS_MS.enzokuJudge, () => {
      awardZugarPayout();
    });
  });
}

function awardZugarPayout() {
  game.balls += 1400;
  game.hits.zugar++;
  game.currentSpins = 0;
  addBonusBalls(1400);
  addBonusDisplayBalls(1500);
  addLog('1500大当たり ＋1400球(5,600円)', 'win');
  showOverlay(payoutPopupHtml('1500大当たり'));
  render();
  advanceAfterEffect(EFFECT_DURATIONS_MS.zugarWin, () => {
    runZugarLtChallenge();
  });
}

function runZugarLtChallenge() {
  showOverlay(ltChallengePopupHtml());
  const success = rollZugarLtChallenge();
  advanceAfterEffect(EFFECT_DURATIONS_MS.ltChallenge, () => {
    if (success) {
      addLog('LTチャレンジ成功！ → RUSH突入', 'rush');
      showOverlay(ltEntryAnnouncePopupHtml());
      advanceAfterEffect(EFFECT_DURATIONS_MS.ltEntryAnnounce, () => {
        enterRush();
        hideOverlay();
        scheduleNextSpin();
      });
      return;
    }
    addLog('LTチャレンジ失敗 → 通常へ');
    showOverlay(resultPopupHtml('RUSH突入ならず', 'lose'));
    advanceAfterEffect(EFFECT_DURATIONS_MS.ltChallenge, () => {
      hideOverlay();
      resetBonusSequence();
      scheduleNextSpin();
    });
  });
}

function handleChargeFlow() {
  game.balls += 280;
  game.hits.charge++;
  game.currentSpins = 0;
  addBonusBalls(280);
  addBonusDisplayBalls(280);
  render();
  showOverlay(chargePopupHtml());
  addLog('チャージ ＋280球(1,120円)', 'charge');
  const ltWin = rollChargeLt();
  advanceAfterEffect(EFFECT_DURATIONS_MS.charge, () => {
    if (!ltWin) {
      hideOverlay();
      resetBonusSequence();
      scheduleNextSpin();
      return;
    }
    showOverlay(chargeLtAnnouncePopupHtml());
    addLog('LT当選！', 'rush');
    advanceAfterEffect(EFFECT_DURATIONS_MS.chargeLtAnnounce, () => {
      enterRush();
      hideOverlay();
      scheduleNextSpin();
    });
  });
}

function enterRush() {
  game.mode = 'rush';
  game.rush = createRushState();
  game.rushEntryCount++;
  game.maxChainCount = Math.max(game.maxChainCount, displayChainCount(game.rush.chainCount));
  render();
}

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

function rushResultPopupHtml(chainCount, totalBalls) {
  return `
    <div class="screen">
      <div class="rush-result-title">RUSH終了</div>
      <div class="rush-result-box">
        <div class="result-row highlight">
          <span class="rr-label">連チャン数</span>
          <span class="rr-val gold">${chainCount}連</span>
        </div>
        <div class="result-row">
          <span class="rr-label">獲得出玉</span>
          <span class="rr-val gold">${totalBalls.toLocaleString()}発</span>
        </div>
      </div>
    </div>
  `;
}

// ---- RUSH中フロー ----
// 連チャン数は logic.js の rushState.chainCount（applyRushSpinが大当たりのたびに
// 自動加算する）をそのまま使う。script.js側では二重管理しない。

function runRushSpinIdle() {
  // RUSH中のST消化は累計回転数に含めない（仕様）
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
  const chainForDisplay = displayChainCount(game.rush.chainCount);
  game.balls += balls;
  game.hits.rushHit++;
  addBonusBalls(balls);
  addBonusDisplayBalls(isBig ? 6000 : 3000);
  game.maxChainCount = Math.max(game.maxChainCount, chainForDisplay);
  render();
  addLog(`${isBig ? '6000個' : '3000個'}！ ＋${balls}球 (${chainForDisplay}連)`, 'rush');
  showOverlay(rushHitPopupHtml(isBig, chainForDisplay));
  advanceAfterEffect(EFFECT_DURATIONS_MS.rushHit, () => {
    hideOverlay();
    scheduleNextSpin();
  });
}

function finishRush() {
  const finalChain = displayChainCount(game.rush.chainCount);
  const totalBalls = game.bonusSequenceDisplayBalls;
  addLog(`RUSH終了（${finalChain}連）`, 'rush');
  showOverlay(rushResultPopupHtml(finalChain, totalBalls));
  advanceAfterEffect(EFFECT_DURATIONS_MS.rushResult, () => {
    hideOverlay();
    game.mode = 'normal';
    game.rush = null;
    resetBonusSequence();
    render();
    scheduleNextSpin();
  });
}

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
  pauseBtnEl.disabled = true;
  showOverlay(zeroMoneyPopupHtml());
  document.getElementById('continue-btn').addEventListener('click', () => {
    if (game.pendingTimeoutId) clearTimeout(game.pendingTimeoutId);
    handleContinueAfterZero();
  });
  document.getElementById('end-from-zero-btn').addEventListener('click', () => {
    if (game.pendingTimeoutId) clearTimeout(game.pendingTimeoutId);
    handleEndAfterZero();
  });
  // 3秒操作がなければ、自動的に「継続する」(ATMへ向かう)方向へ進める
  game.pendingTimeoutId = setTimeout(handleContinueAfterZero, 3000);
}

function handleContinueAfterZero() {
  showOverlay(atmWaitPopupHtml());
  setControlsDisabled(true);
  game.pendingTimeoutId = setTimeout(() => {
    game.money += ATM_REFILL_YEN;
    game.atmRefillCount++;
    game.clockSeconds += ATM_TIME_ADD_SECONDS;
    game.totalPlayedSeconds += ATM_TIME_ADD_SECONDS;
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

function finalResultPopupHtml(result, title) {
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
  const canContinueNextDay = title === '閉店';
  const actionButtons = canContinueNextDay
    ? `<button type="button" class="btn-action" id="continue-day-btn">翌日も続ける</button>
       <button type="button" class="btn-sub" id="restart-btn">最初に戻る</button>`
    : `<button type="button" class="btn-action" id="restart-btn">最初に戻る</button>`;
  return `
    <div class="screen">
      <div class="rush-result-title">${game.dayNumber}日目 ${title}</div>
      <div class="rush-result-box">
        <div class="result-row">
          <span class="rr-label">最終所持金</span>
          <span class="rr-val">${Math.round(game.money).toLocaleString()}円</span>
        </div>
        <div class="result-row">
          <span class="rr-label">最終持ち球</span>
          <span class="rr-val">${Math.round(game.balls).toLocaleString()}球</span>
        </div>
        <div class="result-row highlight">
          <span class="rr-label">収支</span>
          <span class="rr-val gold">${result.profit >= 0 ? '+' : ''}${result.profit.toLocaleString()}円</span>
        </div>
        <div class="result-row">
          <span class="rr-label">閉店時刻</span>
          <span class="rr-val">${formatClock(game.clockSeconds)}</span>
        </div>
        <div class="result-row">
          <span class="rr-label">プレイ時間</span>
          <span class="rr-val">${formatDuration(game.totalPlayedSeconds)}</span>
        </div>
        <div class="result-row">
          <span class="rr-label">総回転数</span>
          <span class="rr-val">${game.lifetimeSpins.toLocaleString()}回</span>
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
      ${actionButtons}
    </div>
  `;
}

function showFinalResult(title) {
  game.ended = true;
  game.paused = true;
  if (game.pendingTimeoutId) clearTimeout(game.pendingTimeoutId);
  setControlsDisabled(true);
  const finalWealth = Math.round(game.money + ballsToYen(game.balls));
  const result = calcFinalResult({ finalMoney: finalWealth, atmRefillCount: game.atmRefillCount });
  showOverlay(finalResultPopupHtml(result, title));
  document.getElementById('restart-btn').addEventListener('click', () => {
    location.reload();
  });
  const continueDayBtn = document.getElementById('continue-day-btn');
  if (continueDayBtn) {
    continueDayBtn.addEventListener('click', () => {
      continueNextDay();
    });
  }
}

function endGame() {
  if (game.ended) return;
  showFinalResult('結果');
}

// ゲーム内時計が22:30に達した時点で、状態に関わらず強制的に閉店する。
// 「演出発生時に一時停止する」がOFFの場合は結果画面を出さずそのまま翌日へ続け、
// ONの場合は結果画面を出して手動で「翌日も続ける」/「最初に戻る」を選ばせる。
function closeShop() {
  if (game.ended) return;
  if (!game.pauseOnEffect) {
    continueNextDay();
    return;
  }
  showFinalResult('閉店');
}

// 持ち球を所持金に精算し、翌朝の開店時刻からプレイを続ける。
// 通算成績(累計回転数・大当たり回数など)はリセットしない。
function continueNextDay() {
  game.money += ballsToYen(game.balls);
  game.balls = 0;
  game.dayNumber++;
  game.timeOfDay = 'morning';
  game.clockSeconds = TIME_OF_DAY_START_SECONDS.morning;
  game.toiletBreakDone = false;
  game.mode = 'normal';
  game.rush = null;
  resetBonusSequence();
  game.ended = false;
  game.paused = false;
  addLog(`${game.dayNumber}日目 開始（${formatClock(game.clockSeconds)}〜）`, 'add');
  setControlsDisabled(false);
  hideOverlay();
  render();
  scheduleNextSpin();
}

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
  render();
}

function startGame() {
  if (game.started) return;
  game.started = true;
  todBtnEls.forEach((btn) => { btn.disabled = true; });
  startBtnEl.hidden = true;
  idleHintEl.hidden = false;
  pauseBtnEl.disabled = false;
  endBtnEl.disabled = false;
  scheduleNextSpin();
}

document.addEventListener('DOMContentLoaded', () => {
  cacheDomRefs();
  populateSelects();
  bindEvents();
  initGame();
});
