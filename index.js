// ★ 배포한 Google Apps Script 웹 앱 URL을 입력하세요.
const GAS_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxP3PiboebyqRklmB47mRBmz6iDHx_MznplEakZybpEjY-AX6ZedthyU2Bsah4lOr-ATg/exec';
const STUDENT_SESSION_STORAGE_KEY = 'mymelody_sticker_student_session_v1';
const STICKER_IMG_SRC = './mymelody.png';
const LOADING_GIFS = [
  './loading1.gif',
  './loading2.gif',
  './loading3.gif',
  './loading4.gif',
  './loading5.gif'
];
const LOADING_TEXT_FRAMES = ['loading.', 'loading..', 'loading...'];
const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;
const LOGOUT_TAP_WINDOW_MS = 5000;
const LOGOUT_TAP_REQUIRED_COUNT = 10;

const actionLoadingOverlay = document.getElementById('actionLoadingOverlay');
const actionLoadingGif = document.getElementById('actionLoadingGif');
const actionLoadingText = document.getElementById('actionLoadingText');

const restoringSection = document.getElementById('restoringSection');
const restoringGif = document.getElementById('restoringGif');
const authSection = document.getElementById('authSection');
const authCard = authSection ? authSection.querySelector('.auth-card') : null;
const registerSection = document.getElementById('registerSection');
const boardSection = document.getElementById('boardSection');

const openRegisterBtn = document.getElementById('openRegisterBtn');
const backToLoginBtn = document.getElementById('backToLoginBtn');
const loginForm = document.getElementById('loginForm');
const loginSubmitBtn = document.getElementById('loginSubmitBtn');
const loginSubmitLabel = loginSubmitBtn.querySelector('.btn-label');
const registerForm = document.getElementById('registerForm');
const registerSubmitBtn = document.getElementById('registerSubmitBtn');
const authNotice = document.getElementById('authNotice');
const registerNotice = document.getElementById('registerNotice');

const loginId = document.getElementById('loginId');
const loginPw = document.getElementById('loginPw');
const regName = document.getElementById('regName');
const regId = document.getElementById('regId');
const checkIdBtn = document.getElementById('checkIdBtn');
const idCheckStatus = document.getElementById('idCheckStatus');
const regPw = document.getElementById('regPw');
const regPwConfirm = document.getElementById('regPwConfirm');
const captchaCodeDisplay = document.getElementById('captchaCodeDisplay');
const refreshCaptchaBtn = document.getElementById('refreshCaptchaBtn');
const regCaptchaInput = document.getElementById('regCaptchaInput');

const miniCharEl = document.querySelector('.board-wrap .mini-char');
const userIdBadge = document.getElementById('userIdBadge');
const studentGreeting = document.getElementById('studentGreeting');
const stickerOdometer = document.getElementById('stickerOdometer');
const progressFill = document.getElementById('progressFill');
const progressBarPercent = document.getElementById('progressBarPercent');
const goalHint = document.getElementById('goalHint');
const lastRefreshedText = document.getElementById('lastRefreshedText');
const updatedAtText = document.getElementById('updatedAtText');
const stickerRowsContainer = document.getElementById('stickerRowsContainer');
const myLogsList = document.getElementById('myLogsList');
const refreshBtn = document.getElementById('refreshBtn');

const rewardModal = document.getElementById('rewardModal');
const rewardGiftBtn = document.getElementById('rewardGiftBtn');
const closeRewardModalBtn = document.getElementById('closeRewardModalBtn');
const modalRewardList = document.getElementById('modalRewardList');

const logsModal = document.getElementById('logsModal');
const logsListBtn = document.getElementById('logsListBtn');
const closeLogsModalBtn = document.getElementById('closeLogsModalBtn');

const logoutModal = document.getElementById('logoutModal');
const cancelLogoutBtn = document.getElementById('cancelLogoutBtn');
const confirmLogoutBtn = document.getElementById('confirmLogoutBtn');

const toast = document.getElementById('toast');

let currentSession = null;
let lastRefreshedAt = '';
let isHandlingHistory = false;
let isTransitioningRegister = false;
let lastRegisterOriginOffset = { x: 0, y: 120 };
let activeModalType = null; // 'reward' | 'logs' | 'logout' | null
let modalTouchStartY = 0;
let progressAnimRaf = null;
let odometerAnimRaf = null;
let hasRenderedBoardOnce = false;
let lastRenderedStickerCount = null;
let lastRenderedPercent = null;
let isRefreshingBoard = false;
let isUsingReward = false;
let currentCaptchaCode = '';
let verifiedUsername = '';
let isCheckingUsername = false;
let isSubmittingRegister = false;
let loadingFadeTimer = null;
let loadingTextTimer = null;
let loadingTextIndex = 0;
let boardEnterTimer = null;
let loginErrorShakeTimer = null;
let logoutTapTimestamps = [];
let lastLogoutTriggerAt = 0;
let currentState = {
  student: { name: '', username: '', stickers: 0, updatedAt: '' },
  stickers: 0,
  goalCount: 30,
  rewards: {},
  rewardClaims: {},
  logs: []
};

function enforceNoAutocompleteOnAuthInputs() {
  const inputs = [
    loginId,
    loginPw,
    regName,
    regId,
    regPw,
    regPwConfirm,
    regCaptchaInput
  ];
  inputs.forEach((el) => {
    if (!el) return;
    el.setAttribute('autocomplete', el.type === 'password' ? 'new-password' : 'off');
    el.setAttribute('autocorrect', 'off');
    el.setAttribute('autocapitalize', 'off');
    el.setAttribute('spellcheck', 'false');
  });
}

function dismissMobileKeyboard(targetScope = 'all') {
  const activeEl = document.activeElement;
  if (activeEl && typeof activeEl.blur === 'function') {
    activeEl.blur();
  }

  const loginFields = [loginId, loginPw, loginSubmitBtn];
  const registerFields = [regName, regId, checkIdBtn, regPw, regPwConfirm, regCaptchaInput, registerSubmitBtn];

  const targets =
    targetScope === 'login'
      ? loginFields
      : targetScope === 'register'
      ? registerFields
      : [...loginFields, ...registerFields];

  targets.forEach((el) => {
    if (el && typeof el.blur === 'function') {
      el.blur();
    }
  });
}

function triggerLoginErrorShake() {
  if (!authCard || authSection.classList.contains('hidden')) return;
  clearTimeout(loginErrorShakeTimer);
  authCard.classList.remove('login-error-shake');
  void authCard.offsetWidth;
  authCard.classList.add('login-error-shake');
  loginErrorShakeTimer = setTimeout(() => {
    authCard.classList.remove('login-error-shake');
  }, 540);
}

function triggerBoardStaggerEntrance() {
  clearTimeout(boardEnterTimer);
  boardSection.classList.remove('is-entering-board');
  void boardSection.offsetWidth;
  boardSection.classList.add('is-entering-board');
  boardEnterTimer = setTimeout(() => {
    boardSection.classList.remove('is-entering-board');
  }, 720);
}

function startLoadingTextLoop() {
  stopLoadingTextLoop();
  loadingTextIndex = 0;
  if (actionLoadingText) {
    actionLoadingText.textContent = LOADING_TEXT_FRAMES[0];
  }
  loadingTextTimer = setInterval(() => {
    loadingTextIndex = (loadingTextIndex + 1) % LOADING_TEXT_FRAMES.length;
    if (actionLoadingText) {
      actionLoadingText.textContent = LOADING_TEXT_FRAMES[loadingTextIndex];
    }
  }, 360);
}

function stopLoadingTextLoop() {
  if (loadingTextTimer) {
    clearInterval(loadingTextTimer);
    loadingTextTimer = null;
  }
}

function pickRandomLoadingGif() {
  const idx = Math.floor(Math.random() * LOADING_GIFS.length);
  return LOADING_GIFS[idx];
}

function applyRandomLoadingGifToImage(imgEl) {
  if (!imgEl) return;
  const chosenGif = pickRandomLoadingGif();
  const loopSrc = `${chosenGif}?loop=${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  imgEl.dataset.retried = '';
  imgEl.dataset.fallbackIdx = '0';
  imgEl.src = '';
  void imgEl.offsetWidth;
  imgEl.src = loopSrc;
}

function showActionLoadingOverlay() {
  if (!actionLoadingOverlay) return;
  clearTimeout(loadingFadeTimer);
  applyRandomLoadingGifToImage(actionLoadingGif);
  startLoadingTextLoop();
  actionLoadingOverlay.classList.remove('hidden', 'is-fading-out');
  void actionLoadingOverlay.offsetWidth;
}

function hideActionLoadingOverlay(onDone) {
  if (!actionLoadingOverlay || actionLoadingOverlay.classList.contains('hidden')) {
    stopLoadingTextLoop();
    if (typeof onDone === 'function') onDone();
    return;
  }
  clearTimeout(loadingFadeTimer);
  actionLoadingOverlay.classList.add('is-fading-out');
  loadingFadeTimer = setTimeout(() => {
    stopLoadingTextLoop();
    actionLoadingOverlay.classList.add('hidden');
    actionLoadingOverlay.classList.remove('is-fading-out');
    if (typeof onDone === 'function') onDone();
  }, 280);
}

if (actionLoadingOverlay) {
  actionLoadingOverlay.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
  });
  actionLoadingOverlay.addEventListener(
    'touchstart',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
    },
    { passive: false }
  );
  actionLoadingOverlay.addEventListener(
    'touchend',
    (e) => {
      e.preventDefault();
      e.stopPropagation();
    },
    { passive: false }
  );
}

function generateCaptchaCode(length = 6) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let result = '';
  for (let i = 0; i < length; i++) {
    const idx = Math.floor(Math.random() * chars.length);
    result += chars[idx];
  }
  return result;
}

function refreshCaptcha(clearInput = true) {
  currentCaptchaCode = generateCaptchaCode(6);
  if (captchaCodeDisplay) {
    captchaCodeDisplay.textContent = currentCaptchaCode;
  }
  if (clearInput && regCaptchaInput) {
    regCaptchaInput.value = '';
  }
}

function resetIdCheckState(message = '', type = '') {
  verifiedUsername = '';
  if (checkIdBtn) {
    checkIdBtn.classList.remove('is-verified');
    checkIdBtn.textContent = '중복확인';
  }
  if (idCheckStatus) {
    if (!message) {
      idCheckStatus.textContent = '';
      idCheckStatus.className = 'field-status hidden';
    } else {
      idCheckStatus.textContent = message;
      idCheckStatus.className = `field-status ${type}`;
    }
  }
}

function setIdCheckVerified(username, message = '사용 가능한 아이디입니다.') {
  verifiedUsername = username;
  if (checkIdBtn) {
    checkIdBtn.classList.add('is-verified');
    checkIdBtn.textContent = '확인완료';
  }
  if (idCheckStatus) {
    idCheckStatus.textContent = message;
    idCheckStatus.className = 'field-status ok';
  }
}

function resetRegisterFormState() {
  registerForm.reset();
  enforceNoAutocompleteOnAuthInputs();
  hideRegisterNotice();
  resetIdCheckState();
  refreshCaptcha(true);
}

function attachImageFallback(imgEl, fallbackText = '★') {
  if (!imgEl || imgEl.dataset.fallbackBound === '1') return;
  imgEl.dataset.fallbackBound = '1';
  imgEl.addEventListener('error', () => {
    if (imgEl.id === 'actionLoadingGif' || imgEl.id === 'restoringGif') {
      if (!imgEl.dataset.fallbackIdx) {
        imgEl.dataset.fallbackIdx = '0';
      }
      const nextIdx = Number(imgEl.dataset.fallbackIdx);
      if (nextIdx < LOADING_GIFS.length) {
        imgEl.dataset.fallbackIdx = String(nextIdx + 1);
        imgEl.src = `${LOADING_GIFS[nextIdx]}?loop=${Date.now()}`;
        return;
      }
    }
    if (imgEl.dataset.retried !== '1') {
      imgEl.dataset.retried = '1';
      imgEl.src = `${STICKER_IMG_SRC}?v=${Date.now()}`;
      return;
    }
    const span = document.createElement('span');
    span.textContent = fallbackText;
    span.style.fontSize = '0.85em';
    span.style.lineHeight = '1';
    imgEl.replaceWith(span);
  });
}

document.querySelectorAll('img').forEach((img) => attachImageFallback(img, '♡'));

(function registerPwaServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('서비스 워커 등록 실패:', err);
      });
    });
  }
})();

(function preventCopyAndSelection() {
  document.addEventListener('copy', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    e.preventDefault();
  });

  document.addEventListener('cut', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    e.preventDefault();
  });

  document.addEventListener('selectstart', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    e.preventDefault();
  });

  document.addEventListener('contextmenu', (e) => {
    if (e.target && e.target.tagName === 'INPUT') return;
    e.preventDefault();
  });
})();

(function preventMobileZoom() {
  document.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
      }
    },
    { passive: false }
  );

  document.addEventListener(
    'dblclick',
    (e) => {
      e.preventDefault();
    }
  );

  ['gesturestart', 'gesturechange', 'gestureend'].forEach((evtName) => {
    document.addEventListener(evtName, (e) => {
      e.preventDefault();
    });
  });
})();

function bindModalDragGuard(backdropEl) {
  const bodyEl = backdropEl.querySelector('.modal-body');

  backdropEl.addEventListener(
    'touchstart',
    (e) => {
      if (e.touches && e.touches.length === 1) {
        modalTouchStartY = e.touches[0].clientY;
      }
    },
    { passive: true }
  );

  backdropEl.addEventListener(
    'touchmove',
    (e) => {
      if (!isAnyModalOpen()) return;
      if (!bodyEl || !bodyEl.contains(e.target)) {
        e.preventDefault();
        return;
      }

      const canScroll = bodyEl.scrollHeight > bodyEl.clientHeight;
      if (!canScroll) {
        e.preventDefault();
        return;
      }

      const currentY = e.touches[0].clientY;
      const deltaY = currentY - modalTouchStartY;
      const atTop = bodyEl.scrollTop <= 0;
      const atBottom = bodyEl.scrollTop + bodyEl.clientHeight >= bodyEl.scrollHeight - 1;

      if ((atTop && deltaY > 0) || (atBottom && deltaY < 0)) {
        e.preventDefault();
      }
    },
    { passive: false }
  );
}

bindModalDragGuard(rewardModal);
bindModalDragGuard(logsModal);
bindModalDragGuard(logoutModal);

function savePersistentSession(session) {
  try {
    localStorage.setItem(
      STUDENT_SESSION_STORAGE_KEY,
      JSON.stringify({
        username: session.username,
        password: session.password
      })
    );
  } catch (e) {
    console.warn('세션 저장 실패:', e);
  }
}

function loadPersistentSession() {
  try {
    const raw = localStorage.getItem(STUDENT_SESSION_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.username && parsed.password) {
      return {
        username: String(parsed.username),
        password: String(parsed.password)
      };
    }
  } catch (e) {
    console.warn('세션 읽기 실패:', e);
  }
  return null;
}

function clearPersistentSession() {
  try {
    localStorage.removeItem(STUDENT_SESSION_STORAGE_KEY);
  } catch (e) {
    console.warn('세션 삭제 실패:', e);
  }
}

function formatNowKorean(date = new Date()) {
  const year = date.getFullYear();
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hour24 = date.getHours();
  const minute = date.getMinutes();

  const period = hour24 < 12 ? '오전' : '오후';
  let hour12 = hour24 % 12;
  if (hour12 === 0) hour12 = 12;

  return `${year}년 ${month}월 ${day}일 ${period} ${hour12}시 ${minute}분`;
}

function hideToastImmediately() {
  clearTimeout(toast._timer);
  clearTimeout(toast._closeTimer);
  toast.classList.remove('closing');
  toast.classList.add('hidden');
}

function showToast(message, autoHideMs = 3000) {
  clearTimeout(toast._timer);
  clearTimeout(toast._closeTimer);

  toast.classList.remove('closing');
  toast.classList.add('hidden');
  toast.textContent = message;
  void toast.offsetWidth;
  toast.classList.remove('hidden');

  if (autoHideMs > 0) {
    toast._timer = setTimeout(() => {
      toast.classList.add('closing');
      toast._closeTimer = setTimeout(() => {
        toast.classList.remove('closing');
        toast.classList.add('hidden');
      }, 220);
    }, autoHideMs);
  }
}

function setLoginButtonLoading(isLoading) {
  loginSubmitBtn.disabled = isLoading;
  loginSubmitBtn.classList.toggle('is-loading', isLoading);
  if (loginSubmitLabel) {
    loginSubmitLabel.textContent = isLoading ? '로그인 시도 중..' : '로그인하기';
  }
}

function setRefreshButtonSpinning(isSpinning) {
  isRefreshingBoard = isSpinning;
  refreshBtn.disabled = isSpinning;
  refreshBtn.classList.toggle('is-refreshing', isSpinning);
}

function updateStudentGreetingMarquee(text) {
  const safeText = String(text || '');
  studentGreeting.dataset.greetingText = safeText;
  studentGreeting.innerHTML = `
    <span class="marquee-box" id="greetingMarqueeBox">
      <span class="marquee-inner" id="greetingMarqueeInner">${escapeHtml(safeText)}</span>
    </span>
  `;

  const applyMeasure = () => {
    const box = document.getElementById('greetingMarqueeBox');
    const inner = document.getElementById('greetingMarqueeInner');
    const topBarInner = document.querySelector('.top-bar-inner');
    const topActions = document.querySelector('.top-actions');
    if (!box || !inner) return;

    let boxWidth = box.clientWidth;
    if (topBarInner && topActions) {
      const innerRect = topBarInner.getBoundingClientRect();
      const actionsRect = topActions.getBoundingClientRect();
      const boxRect = box.getBoundingClientRect();
      if (actionsRect.left > 0 && boxRect.left > 0) {
        const usable = Math.floor(actionsRect.left - boxRect.left - 6);
        if (usable > 0) {
          boxWidth = usable;
          box.style.width = `${usable}px`;
        }
      } else if (innerRect.width > 0) {
        const estimated = Math.floor(innerRect.width - 140);
        if (estimated > 0) {
          boxWidth = estimated;
          box.style.width = `${estimated}px`;
        }
      }
    }

    const textWidth = Math.ceil(inner.scrollWidth);
    const overflowPx = textWidth - boxWidth;

    if (boxWidth > 0 && overflowPx > 1) {
      const shiftPx = overflowPx + 6;
      const durationSec = Math.max(4.5, Math.min(11, shiftPx / 24));
      box.style.setProperty('--marquee-shift', `${shiftPx}px`);
      box.style.setProperty('--marquee-duration', `${durationSec.toFixed(2)}s`);
      box.classList.add('is-marquee');
    } else {
      box.classList.remove('is-marquee');
      box.style.removeProperty('--marquee-shift');
      box.style.removeProperty('--marquee-duration');
    }
  };

  requestAnimationFrame(() => {
    applyMeasure();
    setTimeout(applyMeasure, 360);
  });
}

window.addEventListener('resize', () => {
  if (!boardSection.classList.contains('hidden') && currentSession) {
    const currentText = studentGreeting.dataset.greetingText;
    if (currentText) {
      updateStudentGreetingMarquee(currentText);
    }
  }
});

function setOdometerStaticValue(targetNum) {
  const safeTarget = Math.max(0, Math.floor(Number(targetNum) || 0));
  const digitsStr = String(safeTarget);
  stickerOdometer.setAttribute('aria-label', String(safeTarget));
  stickerOdometer.innerHTML = '';

  for (let i = 0; i < digitsStr.length; i++) {
    const finalDigit = Number(digitsStr[i]);
    const slot = document.createElement('span');
    slot.className = 'odometer-digit-slot';

    const track = document.createElement('span');
    track.className = 'odometer-digit-track';
    track.style.transition = 'none';
    track.style.transform = `translateY(-${finalDigit * 10}%)`;

    for (let d = 0; d <= 9; d++) {
      const digitEl = document.createElement('span');
      digitEl.textContent = String(d);
      track.appendChild(digitEl);
    }

    slot.appendChild(track);
    stickerOdometer.appendChild(slot);
  }
}

function buildOdometerDigits(targetNum) {
  const safeTarget = Math.max(0, Math.floor(Number(targetNum) || 0));
  const digitsStr = String(safeTarget);
  stickerOdometer.setAttribute('aria-label', String(safeTarget));
  stickerOdometer.innerHTML = '';

  const tracks = [];
  for (let i = 0; i < digitsStr.length; i++) {
    const slot = document.createElement('span');
    slot.className = 'odometer-digit-slot';

    const track = document.createElement('span');
    track.className = 'odometer-digit-track';
    track.style.transition = 'none';
    track.style.transform = 'translateY(0%)';

    for (let d = 0; d <= 9; d++) {
      const digitEl = document.createElement('span');
      digitEl.textContent = String(d);
      track.appendChild(digitEl);
    }

    slot.appendChild(track);
    stickerOdometer.appendChild(slot);
    tracks.push({ track, finalDigit: Number(digitsStr[i]) });
  }

  if (odometerAnimRaf) {
    cancelAnimationFrame(odometerAnimRaf);
  }

  odometerAnimRaf = requestAnimationFrame(() => {
    odometerAnimRaf = requestAnimationFrame(() => {
      tracks.forEach(({ track, finalDigit }, idx) => {
        const delayMs = idx * 80;
        const durationMs = 680 + idx * 110;
        track.style.transition = `transform ${durationMs}ms cubic-bezier(0.2, 0.85, 0.25, 1) ${delayMs}ms`;
        track.style.transform = `translateY(-${finalDigit * 10}%)`;
      });
    });
  });
}

function updateProgressBarPercentLabel(targetPercent) {
  if (!progressBarPercent) return;
  const safePercent = Math.max(0, Math.min(100, Math.round(Number(targetPercent) || 0)));
  progressBarPercent.textContent = `${safePercent}%`;
}

function ensureWaveElementInsideFill() {
  if (!progressFill) return;
  if (!progressFill.querySelector('.progress-wave')) {
    const wave = document.createElement('span');
    wave.className = 'progress-wave';
    wave.setAttribute('aria-hidden', 'true');
    progressFill.appendChild(wave);
  }
}

function setProgressStaticWidth(targetPercent) {
  const safePercent = Math.max(0, Math.min(100, Number(targetPercent) || 0));

  if (progressAnimRaf) {
    cancelAnimationFrame(progressAnimRaf);
  }

  ensureWaveElementInsideFill();
  progressFill.style.transition = 'none';
  progressFill.style.width = `${safePercent}%`;
  updateProgressBarPercentLabel(safePercent);
}

function animateProgressFromZero(targetPercent) {
  const safePercent = Math.max(0, Math.min(100, Number(targetPercent) || 0));

  if (progressAnimRaf) {
    cancelAnimationFrame(progressAnimRaf);
  }

  ensureWaveElementInsideFill();
  progressFill.style.transition = 'none';
  progressFill.style.width = '0%';
  updateProgressBarPercentLabel(0);

  progressAnimRaf = requestAnimationFrame(() => {
    progressAnimRaf = requestAnimationFrame(() => {
      progressFill.style.transition = 'width 0.75s cubic-bezier(0.22, 1, 0.36, 1)';
      progressFill.style.width = `${safePercent}%`;
      updateProgressBarPercentLabel(safePercent);
    });
  });
}

function getClaimInfoForMilestone(milestone, count, rewards, rewardClaims, logs) {
  const safeRewards = rewards || {};
  const claims = rewardClaims || {};
  const fromDb = claims[String(milestone)];
  const title = (fromDb && fromDb.rewardTitle) || safeRewards[String(milestone)] || `${milestone}개 달성 상품`;

  if (fromDb && fromDb.achieved) {
    return {
      milestone,
      rewardTitle: title,
      achieved: true,
      status: fromDb.status === 'used' ? 'used' : 'owned',
      claimedAt: fromDb.claimedAt || '',
      usedAt: fromDb.usedAt || ''
    };
  }

  let peakStickers = count;
  if (Array.isArray(logs) && logs.length > 0) {
    let running = count;
    for (let i = 0; i < logs.length; i++) {
      const delta = Number(logs[i] && logs[i].delta) || 0;
      if (running > peakStickers) peakStickers = running;
      running -= delta;
      if (running > peakStickers) peakStickers = running;
    }
  }

  const achieved = count >= milestone || peakStickers >= milestone;
  return {
    milestone,
    rewardTitle: title,
    achieved,
    status: achieved ? 'owned' : 'locked',
    claimedAt: '',
    usedAt: ''
  };
}

function buildNextRewardHintText(count, safeGoal, rewards, rewardClaims, logs = []) {
  const maxMilestone = Math.max(
    10,
    Math.ceil(Math.max(safeGoal, count) / 10) * 10
  );

  for (let m = 10; m <= maxMilestone; m += 10) {
    const info = getClaimInfoForMilestone(m, count, rewards, rewardClaims, logs);
    if (!info.achieved && count < m) {
      const remaining = m - count;
      return `${info.rewardTitle} 상품까지 스티커 ${remaining}개가 남았어요!`;
    }
  }

  const nextMilestone = (Math.floor(Math.max(safeGoal, count) / 10) + 1) * 10;
  const info = getClaimInfoForMilestone(nextMilestone, count, rewards, rewardClaims, logs);
  const remaining = Math.max(1, nextMilestone - count);
  return `${info.rewardTitle} 상품까지 스티커 ${remaining}개가 남았어요!`;
}

function getModalElement(type) {
  if (type === 'reward') return rewardModal;
  if (type === 'logs') return logsModal;
  if (type === 'logout') return logoutModal;
  return null;
}

function isAnyModalOpen() {
  return Boolean(activeModalType);
}

function openModalWithAnimation(type) {
  const target = getModalElement(type);
  if (!target) return;

  if (activeModalType && activeModalType !== type) {
    hideModalElementImmediate(activeModalType);
  }

  const bodyEl = target.querySelector('.modal-body');
  if (bodyEl) bodyEl.scrollTop = 0;

  activeModalType = type;
  document.body.classList.add('modal-open');
  clearTimeout(target._closeTimer);
  target.classList.remove('closing');
  target.classList.remove('hidden');

  void target.offsetWidth;
  window.history.pushState({ modal: type }, '', `#${type}`);
}

function hideModalElementImmediate(type) {
  const target = getModalElement(type);
  if (!target) return;
  clearTimeout(target._closeTimer);
  target.classList.remove('closing');
  target.classList.add('hidden');
  if (activeModalType === type) {
    activeModalType = null;
  }
  if (!activeModalType) {
    document.body.classList.remove('modal-open');
  }
}

function closeModalWithAnimation(type = activeModalType, syncHistory = true) {
  if (!type) return;
  const target = getModalElement(type);
  if (!target || target.classList.contains('hidden')) return;

  if (activeModalType === type) {
    activeModalType = null;
  }
  if (!activeModalType) {
    document.body.classList.remove('modal-open');
  }

  clearTimeout(target._closeTimer);
  target.classList.add('closing');
  target._closeTimer = setTimeout(() => {
    target.classList.remove('closing');
    target.classList.add('hidden');
  }, 220);

  if (syncHistory && !isHandlingHistory && window.history.state && window.history.state.modal === type) {
    isHandlingHistory = true;
    window.history.back();
    setTimeout(() => {
      isHandlingHistory = false;
    }, 0);
  }
}

function isRegisterScreenOpen() {
  return !registerSection.classList.contains('hidden');
}

function computeRegisterOriginOffset() {
  if (!openRegisterBtn) return { x: 0, y: 120 };
  const rect = openRegisterBtn.getBoundingClientRect();
  if (!rect || rect.width === 0) return { x: 0, y: 120 };
  const btnCenterX = rect.left + rect.width / 2;
  const btnCenterY = rect.top + rect.height / 2;
  const screenCenterX = window.innerWidth / 2;
  const screenCenterY = window.innerHeight / 2;
  return {
    x: Math.round(btnCenterX - screenCenterX),
    y: Math.round(btnCenterY - screenCenterY)
  };
}

function applyRegisterOriginVars(offset) {
  registerSection.style.setProperty('--reg-origin-x', `${offset.x}px`);
  registerSection.style.setProperty('--reg-origin-y', `${offset.y}px`);
}

function showRegisterScreenOnly() {
  if (isTransitioningRegister) return;
  isTransitioningRegister = true;

  const offset = computeRegisterOriginOffset();
  lastRegisterOriginOffset = offset;
  applyRegisterOriginVars(offset);

  authSection.classList.add('hidden');
  registerSection.classList.remove('hidden', 'register-expand-in', 'register-suction-out');
  hideNotice();
  resetRegisterFormState();

  void registerSection.offsetWidth;
  registerSection.classList.add('register-expand-in');
  window.history.pushState({ authView: 'register' }, '', '#register');

  setTimeout(() => {
    registerSection.classList.remove('register-expand-in');
    isTransitioningRegister = false;
    regName.focus();
  }, 390);
}

function runRegisterBackAnimation(onComplete) {
  dismissMobileKeyboard('register');

  const finishToLogin = () => {
    registerSection.classList.remove('register-expand-in', 'register-suction-out');
    registerSection.classList.add('hidden');
    authSection.classList.remove('hidden', 'screen-exit-down', 'screen-enter-up');
    void authSection.offsetWidth;
    authSection.classList.add('screen-enter-up');
    hideRegisterNotice();
    setTimeout(() => {
      authSection.classList.remove('screen-enter-up');
      isTransitioningRegister = false;
      if (typeof onComplete === 'function') onComplete();
    }, 340);
  };

  if (isRegisterScreenOpen() && !registerSection.classList.contains('register-suction-out')) {
    isTransitioningRegister = true;
    const offset = computeRegisterOriginOffset();
    const activeOffset =
      offset.x === 0 && offset.y === 120 ? lastRegisterOriginOffset : offset;
    applyRegisterOriginVars(activeOffset);

    registerSection.classList.remove('register-expand-in');
    void registerSection.offsetWidth;
    registerSection.classList.add('register-suction-out');
    hideRegisterNotice();

    setTimeout(() => {
      finishToLogin();
    }, 310);
  } else {
    finishToLogin();
  }
}

function returnToLoginScreenFromRegister(syncHistory = true) {
  dismissMobileKeyboard('register');

  if (syncHistory && !isHandlingHistory && window.history.state && window.history.state.authView === 'register') {
    window.history.back();
    return;
  }

  runRegisterBackAnimation();
}

window.addEventListener('popstate', () => {
  if (isAnyModalOpen()) {
    isHandlingHistory = true;
    closeModalWithAnimation(activeModalType, false);
    setTimeout(() => {
      isHandlingHistory = false;
    }, 0);
    return;
  }

  if (isRegisterScreenOpen() || registerSection.classList.contains('register-suction-out')) {
    isHandlingHistory = true;
    runRegisterBackAnimation(() => {
      isHandlingHistory = false;
    });
  }
});

// 정보가 모두 준비/렌더링된 후 복원 화면에서 다음 화면으로 페이드인 전환
function transitionAfterDataReady(nextSectionEl, prepareDataFn, onFadeInComplete) {
  const isRestoringVisible = !restoringSection.classList.contains('hidden');
  registerSection.classList.add('hidden');

  if (typeof prepareDataFn === 'function') {
    prepareDataFn();
  }

  const revealWithFadeIn = () => {
    nextSectionEl.classList.remove('hidden', 'screen-fade-out', 'screen-slide-up-in');
    if (nextSectionEl === boardSection) {
      triggerBoardStaggerEntrance();
    } else {
      void nextSectionEl.offsetWidth;
      nextSectionEl.classList.add('screen-fade-in');
      setTimeout(() => {
        nextSectionEl.classList.remove('screen-fade-in');
      }, 380);
    }
    if (typeof onFadeInComplete === 'function') {
      setTimeout(() => {
        onFadeInComplete();
      }, 360);
    }
  };

  if (isRestoringVisible) {
    restoringSection.classList.remove('screen-fade-in');
    restoringSection.classList.add('screen-fade-out');
    setTimeout(() => {
      restoringSection.classList.remove('screen-fade-out');
      restoringSection.classList.add('hidden');
      revealWithFadeIn();
    }, 220);
  } else {
    revealWithFadeIn();
  }
}

function enterBoardView(session, data, options = {}) {
  const {
    showWelcomeToast = false,
    animateSlideUp = false,
    fadeInFromRestoring = false,
    isFreshLogin = false
  } = options;

  if (isFreshLogin) {
    hasRenderedBoardOnce = false;
    lastRenderedStickerCount = null;
    lastRenderedPercent = null;
  }

  logoutTapTimestamps = [];
  lastLogoutTriggerAt = 0;
  currentSession = session;
  savePersistentSession(session);
  lastRefreshedAt = formatNowKorean();
  currentState = {
    student: data.student || { name: '', username: session.username, stickers: 0, updatedAt: '' },
    stickers: Number(data.student && data.student.stickers) || 0,
    goalCount: Number(data.goalCount) || 30,
    rewards: data.rewards || {},
    rewardClaims: data.rewardClaims || {},
    logs: data.logs || []
  };

  authSection.classList.add('hidden');
  authSection.classList.remove('screen-enter-up', 'screen-exit-down', 'screen-fade-in', 'screen-fade-out');
  registerSection.classList.add('hidden');
  boardSection.classList.remove('screen-enter-up', 'screen-exit-down', 'screen-fade-in', 'screen-fade-out');

  const afterBoardShown = () => {
    if (data.student && data.student.name) {
      updateStudentGreetingMarquee(`${data.student.name} 학생`);
    }
    if (showWelcomeToast && data.student && data.student.name) {
      showToast(`${data.student.name} 학생 환영합니다!`, 3000);
    }
  };

  if (fadeInFromRestoring) {
    transitionAfterDataReady(
      boardSection,
      () => {
        renderBoard(
          currentState.student,
          currentState.goalCount,
          currentState.rewards,
          currentState.logs,
          currentState.rewardClaims
        );
      },
      afterBoardShown
    );
  } else {
    restoringSection.classList.add('hidden');
    boardSection.classList.remove('hidden');
    renderBoard(
      currentState.student,
      currentState.goalCount,
      currentState.rewards,
      currentState.logs,
      currentState.rewardClaims
    );

    if (animateSlideUp) {
      triggerBoardStaggerEntrance();
      setTimeout(() => {
        afterBoardShown();
      }, 460);
    } else {
      afterBoardShown();
    }
  }
}

function openLogoutConfirmPopup() {
  openModalWithAnimation('logout');
}

function handleMiniCharLogoutTrigger() {
  if (!currentSession || boardSection.classList.contains('hidden')) return;
  const now = Date.now();
  logoutTapTimestamps = logoutTapTimestamps.filter((ts) => now - ts <= LOGOUT_TAP_WINDOW_MS);
  logoutTapTimestamps.push(now);

  if (logoutTapTimestamps.length >= LOGOUT_TAP_REQUIRED_COUNT) {
    logoutTapTimestamps = [];
    openLogoutConfirmPopup();
  }
}

function onMiniCharPressed() {
  const now = Date.now();
  if (now - lastLogoutTriggerAt < 70) return;
  lastLogoutTriggerAt = now;
  handleMiniCharLogoutTrigger();
}

function performLogoutToAuthScreen() {
  if (isAnyModalOpen()) {
    hideModalElementImmediate(activeModalType);
  }
  document.body.classList.remove('modal-open');

  clearTimeout(boardEnterTimer);
  boardSection.classList.remove('is-entering-board');

  logoutTapTimestamps = [];
  lastLogoutTriggerAt = 0;
  currentSession = null;
  lastRefreshedAt = '';
  hasRenderedBoardOnce = false;
  lastRenderedStickerCount = null;
  lastRenderedPercent = null;
  setRefreshButtonSpinning(false);
  clearPersistentSession();
  restoringSection.classList.add('hidden');
  registerSection.classList.add('hidden');
  hideNotice();
  hideRegisterNotice();

  const wasBoardVisible = !boardSection.classList.contains('hidden');
  if (wasBoardVisible) {
    boardSection.classList.remove('screen-enter-up');
    boardSection.classList.add('screen-exit-down');
    setTimeout(() => {
      boardSection.classList.remove('screen-exit-down');
      boardSection.classList.add('hidden');

      authSection.classList.remove('hidden');
      authSection.classList.remove('screen-exit-down');
      authSection.classList.add('screen-enter-up');
      setTimeout(() => {
        authSection.classList.remove('screen-enter-up');
      }, 340);
    }, 240);
  } else {
    boardSection.classList.add('hidden');
    authSection.classList.remove('hidden');
  }

  showToast('로그아웃 하였습니다.', 3000);
}

async function restoreSessionOnBoot() {
  const saved = loadPersistentSession();
  if (!saved) {
    restoringSection.classList.add('hidden');
    authSection.classList.remove('hidden');
    return;
  }

  applyRandomLoadingGifToImage(restoringGif);
  authSection.classList.add('hidden');
  registerSection.classList.add('hidden');
  restoringSection.classList.remove('hidden', 'screen-fade-out');
  restoringSection.classList.add('screen-fade-in');

  try {
    const data = await postApi({
      action: 'getStudentMe',
      username: saved.username,
      password: saved.password
    });

    if (data.status === 'success') {
      enterBoardView(saved, data, {
        showWelcomeToast: false,
        animateSlideUp: false,
        fadeInFromRestoring: true,
        isFreshLogin: true
      });
    } else {
      clearPersistentSession();
      currentSession = null;
      lastRefreshedAt = '';
      boardSection.classList.add('hidden');
      transitionAfterDataReady(authSection, null, () => {
        if (data.message) {
          showToast(data.message, 3000);
        }
      });
    }
  } catch (err) {
    console.error('자동 로그인 복원 오류:', err);
    transitionAfterDataReady(authSection, null, () => {
      showToast('서버와 연결하지 못했습니다.', 3000);
    });
  }
}

openRegisterBtn.addEventListener('click', showRegisterScreenOnly);

if (backToLoginBtn) {
  backToLoginBtn.addEventListener('pointerdown', () => {
    dismissMobileKeyboard('register');
  });
  backToLoginBtn.addEventListener('touchstart', () => {
    dismissMobileKeyboard('register');
  }, { passive: true });
  backToLoginBtn.addEventListener('click', (e) => {
    e.preventDefault();
    if (isTransitioningRegister || registerSection.classList.contains('register-suction-out')) {
      return;
    }
    returnToLoginScreenFromRegister(true);
  });
}

function showNotice(msg, isSuccess = false) {
  authNotice.textContent = msg;
  authNotice.className = `notice-box ${isSuccess ? 'success' : ''}`;
}

function hideNotice() {
  authNotice.className = 'notice-box hidden';
  authNotice.textContent = '';
}

function showRegisterNotice(msg, isSuccess = false) {
  registerNotice.textContent = msg;
  registerNotice.className = `notice-box ${isSuccess ? 'success' : ''}`;
}

function hideRegisterNotice() {
  registerNotice.className = 'notice-box hidden';
  registerNotice.textContent = '';
}

async function postApi(payload) {
  const res = await fetch(GAS_WEB_APP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  return await res.json();
}

regId.addEventListener('input', () => {
  const normalized = regId.value.trim().toLowerCase();
  if (!verifiedUsername || normalized !== verifiedUsername) {
    resetIdCheckState('아이디 중복확인을 진행해주세요.', 'err');
  }
});

refreshCaptchaBtn.addEventListener('click', () => {
  refreshCaptcha(true);
  regCaptchaInput.focus();
});

checkIdBtn.addEventListener('click', async () => {
  if (isCheckingUsername) return;
  const username = regId.value.trim().toLowerCase();
  regId.value = username;

  if (!username) {
    resetIdCheckState('아이디를 먼저 입력하세요.', 'err');
    showToast('아이디를 입력하세요', 3000);
    regId.focus();
    return;
  }

  if (!USERNAME_REGEX.test(username)) {
    resetIdCheckState('3~20자 영문 소문자, 숫자, _만 사용할 수 있어요.', 'err');
    showToast('아이디 형식을 확인해주세요.', 3000);
    regId.focus();
    return;
  }

  isCheckingUsername = true;
  checkIdBtn.disabled = true;
  checkIdBtn.textContent = '확인중';
  resetIdCheckState('아이디 중복 여부를 확인하고 있어요...', '');

  try {
    const data = await postApi({
      action: 'checkUsernameDuplicate',
      username
    });

    if (data && data.status === 'success') {
      if (data.available === false || data.exists === true || data.duplicate === true) {
        resetIdCheckState(data.message || '이미 사용 중인 아이디입니다.', 'err');
        showToast(data.message || '이미 사용 중인 아이디입니다.', 3000);
      } else {
        setIdCheckVerified(username, data.message || '사용 가능한 아이디입니다.');
        showToast('사용 가능한 아이디입니다.', 2500);
      }
    } else {
      resetIdCheckState(data && data.message ? data.message : '중복확인에 실패했습니다.', 'err');
      showToast(data && data.message ? data.message : '중복확인에 실패했습니다.', 3000);
    }
  } catch (err) {
    console.error('아이디 중복확인 오류:', err);
    resetIdCheckState('중복확인 중 서버 오류가 발생했습니다.', 'err');
    showToast('서버 연결에 실패했습니다.', 3000);
  } finally {
    isCheckingUsername = false;
    checkIdBtn.disabled = false;
    if (!verifiedUsername) {
      checkIdBtn.textContent = '중복확인';
    }
  }
});

if (registerSubmitBtn) {
  registerSubmitBtn.addEventListener('pointerdown', () => {
    dismissMobileKeyboard('register');
  });
  registerSubmitBtn.addEventListener('touchstart', () => {
    dismissMobileKeyboard('register');
  }, { passive: true });
}

if (regCaptchaInput) {
  regCaptchaInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      dismissMobileKeyboard('register');
    }
  });
}

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  dismissMobileKeyboard('register');
  requestAnimationFrame(() => dismissMobileKeyboard('register'));
  setTimeout(() => dismissMobileKeyboard('register'), 60);
  hideRegisterNotice();

  if (isSubmittingRegister) return;

  const name = regName.value.trim();
  const username = regId.value.trim().toLowerCase();
  const password = regPw.value;
  const passwordConfirm = regPwConfirm.value;
  const captchaInput = regCaptchaInput.value.trim().toUpperCase();

  if (!name) {
    showToast('이름을 입력하세요', 3000);
    regName.focus();
    return;
  }

  if (!username) {
    showToast('아이디를 입력하세요', 3000);
    regId.focus();
    return;
  }

  if (!USERNAME_REGEX.test(username)) {
    showToast('아이디는 3~20자 영문 소문자, 숫자, _만 가능합니다.', 3000);
    regId.focus();
    return;
  }

  if (verifiedUsername !== username) {
    resetIdCheckState('아이디 중복확인을 완료해주세요.', 'err');
    showToast('아이디 중복확인을 먼저 해주세요.', 3000);
    checkIdBtn.focus();
    return;
  }

  if (!password) {
    showToast('비밀번호를 입력하세요', 3000);
    regPw.focus();
    return;
  }

  if (password.length < 4) {
    showToast('비밀번호는 4자 이상 입력하세요', 3000);
    regPw.focus();
    return;
  }

  if (password !== passwordConfirm) {
    showToast('비밀번호와 비밀번호 확인이 다릅니다', 3000);
    regPwConfirm.focus();
    return;
  }

  if (!captchaInput) {
    showToast('캡차 문자를 입력하세요', 3000);
    regCaptchaInput.focus();
    return;
  }

  if (captchaInput !== currentCaptchaCode) {
    showToast('캡차 문자가 일치하지 않습니다. 다시 입력해주세요.', 3000);
    refreshCaptcha(true);
    regCaptchaInput.focus();
    return;
  }

  isSubmittingRegister = true;
  if (registerSubmitBtn) registerSubmitBtn.disabled = true;
  showActionLoadingOverlay();

  try {
    const data = await postApi({
      action: 'registerStudent',
      name,
      username,
      password,
      captchaVerified: true
    });

    if (data.status === 'success') {
      resetRegisterFormState();
      dismissMobileKeyboard('register');
      hideActionLoadingOverlay(() => {
        registerSection.classList.add('hidden');
        authSection.classList.remove('hidden');
        showNotice(data.message, true);
        showToast(data.message, 3000);
      });
    } else {
      const errMsg = data.message || '신청 처리에 실패했습니다.';
      refreshCaptcha(true);
      hideActionLoadingOverlay(() => {
        showToast(errMsg, 3000);
      });
    }
  } catch (err) {
    refreshCaptcha(true);
    hideActionLoadingOverlay(() => {
      showToast('서버 연결에 실패했습니다.', 3000);
    });
  } finally {
    isSubmittingRegister = false;
    if (registerSubmitBtn) registerSubmitBtn.disabled = false;
  }
});

if (loginSubmitBtn) {
  loginSubmitBtn.addEventListener('pointerdown', () => {
    dismissMobileKeyboard('login');
  });
  loginSubmitBtn.addEventListener('touchstart', () => {
    dismissMobileKeyboard('login');
  }, { passive: true });
}

if (loginId) {
  loginId.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      dismissMobileKeyboard('login');
    }
  });
}

if (loginPw) {
  loginPw.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      dismissMobileKeyboard('login');
    }
  });
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  dismissMobileKeyboard('login');
  requestAnimationFrame(() => dismissMobileKeyboard('login'));
  setTimeout(() => dismissMobileKeyboard('login'), 60);
  hideNotice();

  const username = loginId.value.trim().toLowerCase();
  const password = loginPw.value;

  if (!username) {
    triggerLoginErrorShake();
    showToast('아이디를 입력하세요', 3000);
    loginId.focus();
    return;
  }

  if (!password) {
    triggerLoginErrorShake();
    showToast('비밀번호를 입력하세요', 3000);
    loginPw.focus();
    return;
  }

  setLoginButtonLoading(true);
  showActionLoadingOverlay();

  try {
    const data = await postApi({
      action: 'loginStudent',
      username,
      password
    });

    if (data.status === 'success') {
      loginForm.reset();
      enforceNoAutocompleteOnAuthInputs();
      dismissMobileKeyboard('login');
      hideActionLoadingOverlay(() => {
        enterBoardView({ username, password }, data, {
          showWelcomeToast: true,
          animateSlideUp: true,
          isFreshLogin: true
        });
      });
    } else {
      hideActionLoadingOverlay(() => {
        triggerLoginErrorShake();
        showToast(data.message || '로그인에 실패했습니다.', 3000);
      });
    }
  } catch (err) {
    hideActionLoadingOverlay(() => {
      triggerLoginErrorShake();
      showToast('서버 연결에 실패했습니다.', 3000);
    });
  } finally {
    setLoginButtonLoading(false);
  }
});

async function refreshMyBoard() {
  if (!currentSession || isRefreshingBoard) return;
  setRefreshButtonSpinning(true);
  showToast('새로고침 요청', 2000);
  showActionLoadingOverlay();

  try {
    const data = await postApi({
      action: 'getStudentMe',
      username: currentSession.username,
      password: currentSession.password
    });

    if (data.status === 'success') {
      const doneTime = formatNowKorean();
      lastRefreshedAt = doneTime;
      currentState = {
        student: data.student || currentState.student,
        stickers: Number(data.student.stickers) || 0,
        goalCount: Number(data.goalCount) || 30,
        rewards: data.rewards || {},
        rewardClaims: data.rewardClaims || {},
        logs: data.logs || []
      };
      renderBoard(
        currentState.student,
        currentState.goalCount,
        currentState.rewards,
        currentState.logs,
        currentState.rewardClaims
      );
      hideActionLoadingOverlay(() => {
        showToast(`새로고침 완료\n(${doneTime})`, 3000);
      });
    } else {
      clearPersistentSession();
      currentSession = null;
      lastRefreshedAt = '';
      restoringSection.classList.add('hidden');
      registerSection.classList.add('hidden');
      boardSection.classList.add('hidden');
      authSection.classList.remove('hidden');
      hideToastImmediately();
      hideActionLoadingOverlay(() => {
        if (data.message) showToast(data.message, 3000);
      });
    }
  } catch (err) {
    console.error(err);
    hideActionLoadingOverlay(() => {
      showToast('새로고침 실패', 3000);
    });
  } finally {
    setRefreshButtonSpinning(false);
  }
}

async function handleUseReward(milestone) {
  if (!currentSession || isUsingReward) return;
  isUsingReward = true;
  showActionLoadingOverlay();

  try {
    const data = await postApi({
      action: 'useStudentReward',
      username: currentSession.username,
      password: currentSession.password,
      milestone
    });

    if (data && data.status === 'success') {
      currentState.rewardClaims = data.rewardClaims || currentState.rewardClaims;
      renderBoard(
        currentState.student,
        currentState.goalCount,
        currentState.rewards,
        currentState.logs,
        currentState.rewardClaims
      );
      openRewardPopup(false);
      hideActionLoadingOverlay(() => {
        showToast(data.message || '상품을 사용 완료 처리했어요!', 3000);
      });
    } else {
      hideActionLoadingOverlay(() => {
        showToast((data && data.message) || '상품 사용 처리에 실패했습니다.', 3000);
      });
    }
  } catch (err) {
    console.error(err);
    hideActionLoadingOverlay(() => {
      showToast('서버 연결에 실패했습니다.', 3000);
    });
  } finally {
    isUsingReward = false;
  }
}

function renderLogsList(logs) {
  myLogsList.innerHTML = '';
  if (!logs || logs.length === 0) {
    myLogsList.innerHTML = '<li class="log-item"><div class="log-content"><span class="log-reason">아직 기록된 칭찬 내역이 없어요.</span></div></li>';
    return;
  }

  logs.forEach(log => {
    const isPlus = log.delta > 0;
    const periodText = log.period || log.timestamp || '';
    const li = document.createElement('li');
    li.className = 'log-item';
    li.innerHTML = `
      <span class="log-delta ${isPlus ? 'plus' : 'minus'}">${isPlus ? '+' + log.delta : log.delta}</span>
      <div class="log-content">
        <span class="log-reason">${escapeHtml(log.reason)}</span>
        ${periodText ? `<span class="log-time">${escapeHtml(periodText)}</span>` : ''}
      </div>
    `;
    myLogsList.appendChild(li);
  });
}

function createStickerImage(altText = '스티커', fallbackText = '★') {
  const img = document.createElement('img');
  img.src = STICKER_IMG_SRC;
  img.alt = altText;
  attachImageFallback(img, fallbackText);
  return img;
}

function renderBoard(student, goalCount, rewards, logs, rewardClaims = {}) {
  const count = Math.max(0, Number(student.stickers) || 0);
  const safeGoal = Math.max(1, Number(goalCount) || 30);
  const percent = Math.min(100, Math.round((count / safeGoal) * 100));

  const isFirstRender = !hasRenderedBoardOnce;
  const prevCount = lastRenderedStickerCount === null ? 0 : lastRenderedStickerCount;
  const stickerCountChanged = lastRenderedStickerCount !== count;
  const percentChanged = lastRenderedPercent !== percent;

  userIdBadge.textContent = `#${student.username}`;
  updateStudentGreetingMarquee(`${student.name} 학생`);

  if (isFirstRender || stickerCountChanged) {
    buildOdometerDigits(count);
  } else {
    setOdometerStaticValue(count);
  }

  if (isFirstRender || percentChanged) {
    animateProgressFromZero(percent);
  } else {
    setProgressStaticWidth(percent);
  }

  lastRefreshedText.textContent = lastRefreshedAt ? `마지막 새로고침: ${lastRefreshedAt}` : '마지막 새로고침: -';
  updatedAtText.textContent = student.updatedAt ? `스티커 반영: ${student.updatedAt}` : '';

  if (goalHint) {
    goalHint.textContent = buildNextRewardHintText(count, safeGoal, rewards, rewardClaims, logs);
  }

  const maxStickerNum = Math.max(safeGoal, count);
  const totalRows = Math.max(1, Math.ceil(maxStickerNum / 10));
  stickerRowsContainer.innerHTML = '';

  const newlyAddedStart = !isFirstRender && count > prevCount ? prevCount + 1 : null;
  const hasRemovedStickers = !isFirstRender && count < prevCount;
  const removedStart = hasRemovedStickers ? count + 1 : null;
  const removedEnd = hasRemovedStickers ? prevCount : null;

  for (let r = 0; r < totalRows; r++) {
    const startNum = r * 10 + 1;
    const endNum = (r + 1) * 10;
    const claimInfo = getClaimInfoForMilestone(endNum, count, rewards, rewardClaims, logs);
    const rewardName = claimInfo.rewardTitle;

    const rowBlock = document.createElement('div');
    rowBlock.className = 'sticker-row-block';

    const headerBar = document.createElement('div');
    headerBar.className = 'row-header-bar';

    let statusBadgeHtml = '';
    if (claimInfo.achieved) {
      if (claimInfo.status === 'used') {
        statusBadgeHtml = '<span class="row-status-pill used">달성 완료 · 사용완료</span>';
      } else {
        statusBadgeHtml = '<span class="row-status-pill owned">달성 완료 · 보유</span>';
      }
    }

    headerBar.innerHTML = `
      <div class="row-header-left">
        <span class="milestone-tag">${endNum}개 상품</span>
        ${statusBadgeHtml}
      </div>
      <span class="row-reward-preview">${escapeHtml(rewardName)}</span>
    `;

    const tenGrid = document.createElement('div');
    tenGrid.className = 'ten-grid';

    for (let num = startNum; num <= endNum; num++) {
      const slot = document.createElement('div');
      const isStamped = num <= count;
      const isMilestoneEnd = num % 10 === 0;
      const isPopBurstSlot =
        hasRemovedStickers && removedStart !== null && removedEnd !== null && num >= removedStart && num <= removedEnd;

      let popClass = '';
      if (isStamped && isFirstRender) {
        popClass = 'stamp-pop';
        const stepIndex = num - 1;
        const delayMs = Math.min(stepIndex * 45, 900);
        slot.style.setProperty('--stamp-delay', `${delayMs}ms`);
      } else if (isStamped && newlyAddedStart !== null && num >= newlyAddedStart) {
        popClass = 'stamp-pop';
        const addedIndex = num - newlyAddedStart;
        const delayMs = Math.min(addedIndex * 65, 650);
        slot.style.setProperty('--stamp-delay', `${delayMs}ms`);
      } else if (isPopBurstSlot) {
        popClass = 'pop-burst';
        const burstIndex = removedEnd - num;
        const delayMs = Math.min(burstIndex * 55, 600);
        slot.style.setProperty('--pop-delay', `${delayMs}ms`);
      }

      slot.className = `sticker-slot ${isStamped ? 'stamped' : ''} ${isMilestoneEnd ? 'milestone-end' : ''} ${popClass}`;
      if (isStamped) {
        slot.appendChild(createStickerImage('스티커', '★'));
      } else if (isPopBurstSlot) {
        const numSpan = document.createElement('span');
        numSpan.textContent = String(num);

        const spriteSpan = document.createElement('span');
        spriteSpan.className = 'sticker-pop-sprite';
        spriteSpan.setAttribute('aria-hidden', 'true');
        spriteSpan.appendChild(createStickerImage('', '★'));

        slot.appendChild(numSpan);
        slot.appendChild(spriteSpan);
      } else {
        slot.textContent = String(num);
      }
      tenGrid.appendChild(slot);
    }

    rowBlock.appendChild(headerBar);
    rowBlock.appendChild(tenGrid);
    stickerRowsContainer.appendChild(rowBlock);
  }

  hasRenderedBoardOnce = true;
  lastRenderedStickerCount = count;
  lastRenderedPercent = percent;

  renderLogsList(logs);
}

function openRewardPopup(shouldOpenModal = true) {
  const count = currentState.stickers;
  const maxMilestone = Math.max(30, Math.ceil(Math.max(currentState.goalCount, count) / 10) * 10);
  modalRewardList.innerHTML = '';

  for (let m = 10; m <= maxMilestone; m += 10) {
    const info = getClaimInfoForMilestone(
      m,
      count,
      currentState.rewards,
      currentState.rewardClaims,
      currentState.logs
    );

    const row = document.createElement('div');
    let rowClass = 'modal-reward-row';
    let badgeText = `${Math.max(0, m - count)}개 남음`;
    let subText = '';
    let actionHtml = `<span class="modal-reward-badge">${escapeHtml(badgeText)}</span>`;

    if (info.achieved) {
      if (info.status === 'used') {
        rowClass += ' reached used';
        badgeText = '사용완료';
        subText = info.usedAt ? `달성 완료 · 사용일: ${info.usedAt}` : '달성 완료';
        actionHtml = `<span class="modal-reward-badge">${escapeHtml(badgeText)}</span>`;
      } else {
        rowClass += ' reached';
        badgeText = '달성 완료 · 보유';
        subText = info.claimedAt ? `달성 완료 · 획득일: ${info.claimedAt}` : '달성 완료 · 보유 중';
        actionHtml = `
          <span class="modal-reward-badge">${escapeHtml(badgeText)}</span>
          <button type="button" class="btn-use-reward" data-milestone="${m}">사용하기</button>
        `;
      }
    }

    row.className = rowClass;
    row.innerHTML = `
      <div class="modal-reward-left">
        <span class="milestone-tag">${m}개</span>
        <div class="modal-reward-meta">
          <span class="modal-reward-title">${escapeHtml(info.rewardTitle)}</span>
          ${subText ? `<span class="modal-reward-sub">${escapeHtml(subText)}</span>` : ''}
        </div>
      </div>
      <div class="modal-reward-actions">
        ${actionHtml}
      </div>
    `;

    const useBtn = row.querySelector('.btn-use-reward');
    if (useBtn) {
      useBtn.addEventListener('click', () => {
        handleUseReward(m);
      });
    }

    modalRewardList.appendChild(row);
  }

  if (shouldOpenModal) {
    openModalWithAnimation('reward');
  }
}

function openLogsPopup() {
  renderLogsList(currentState.logs);
  openModalWithAnimation('logs');
}

if (miniCharEl) {
  miniCharEl.addEventListener('pointerdown', onMiniCharPressed);
  miniCharEl.addEventListener('click', onMiniCharPressed);
}

rewardGiftBtn.addEventListener('click', () => openRewardPopup(true));
closeRewardModalBtn.addEventListener('click', () => closeModalWithAnimation('reward', true));
rewardModal.addEventListener('click', (e) => {
  if (e.target === rewardModal) closeModalWithAnimation('reward', true);
});

logsListBtn.addEventListener('click', openLogsPopup);
closeLogsModalBtn.addEventListener('click', () => closeModalWithAnimation('logs', true));
logsModal.addEventListener('click', (e) => {
  if (e.target === logsModal) closeModalWithAnimation('logs', true);
});

cancelLogoutBtn.addEventListener('click', () => closeModalWithAnimation('logout', true));
confirmLogoutBtn.addEventListener('click', performLogoutToAuthScreen);

refreshBtn.addEventListener('click', refreshMyBoard);

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

enforceNoAutocompleteOnAuthInputs();
refreshCaptcha(true);
restoreSessionOnBoot();
