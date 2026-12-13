// ★ 배포한 Google Apps Script 웹 앱 URL을 입력하세요.
const GAS_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxP3PiboebyqRklmB47mRBmz6iDHx_MznplEakZybpEjY-AX6ZedthyU2Bsah4lOr-ATg/exec';
const STUDENT_SESSION_STORAGE_KEY = 'mymelody_sticker_student_session_v1';
const TUTORIAL_SEEN_STORAGE_KEY = 'mymelody_sticker_tutorial_seen_v1';
const STICKER_IMG_SRC = './mymelody.png';
const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;

const TUTORIAL_STEPS = [
  {
    badge: 'MY PROGRESS',
    text: 'MY Progress에선 총 스티커가 얼마나 있는지 볼 수 있어요!',
    targetType: 'card',
    targetId: 'progressSummaryCard'
  },
  {
    badge: 'STICKER BOARD',
    text: 'STICKER BOARD에선 내가 받은 상품 및 스티커 현황을 볼 수 있어요!',
    targetType: 'card',
    targetId: 'stickerBoardCard'
  },
  {
    badge: '🎁',
    text: '상자 박스를 클릭하면 어떤 상품이 있는 지 볼 수 있어요!',
    targetType: 'btn',
    targetId: 'rewardGiftBtn'
  },
  {
    badge: '📋',
    text: '상자 박스 오른쪽 버튼을 클릭하면 스티커 이력을 볼 수 있어요!',
    targetType: 'btn',
    targetId: 'logsListBtn'
  }
];

const restoringSection = document.getElementById('restoringSection');
const authSection = document.getElementById('authSection');
const registerSection = document.getElementById('registerSection');
const boardSection = document.getElementById('boardSection');

const openRegisterBtn = document.getElementById('openRegisterBtn');
const backToLoginBtn = document.getElementById('backToLoginBtn');
const loginForm = document.getElementById('loginForm');
const loginSubmitBtn = document.getElementById('loginSubmitBtn');
const loginSubmitLabel = loginSubmitBtn.querySelector('.btn-label');
const registerForm = document.getElementById('registerForm');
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

const userIdBadge = document.getElementById('userIdBadge');
const studentGreeting = document.getElementById('studentGreeting');
const stickerOdometer = document.getElementById('stickerOdometer');
const progressFill = document.getElementById('progressFill');
const goalHint = document.getElementById('goalHint');
const lastRefreshedText = document.getElementById('lastRefreshedText');
const updatedAtText = document.getElementById('updatedAtText');
const stickerRowsContainer = document.getElementById('stickerRowsContainer');
const myLogsList = document.getElementById('myLogsList');
const refreshBtn = document.getElementById('refreshBtn');
const logoutBtn = document.getElementById('logoutBtn');

const tutorialDimOverlay = document.getElementById('tutorialDimOverlay');
const tutorialModal = document.getElementById('tutorialModal');
const skipTutorialBtn = document.getElementById('skipTutorialBtn');
const tutorialSkipWrap = skipTutorialBtn ? skipTutorialBtn.closest('.tutorial-skip-wrap') : null;
const tutorialStepIndicator = document.getElementById('tutorialStepIndicator');
const tutorialGuideBadge = document.getElementById('tutorialGuideBadge');
const tutorialGuideText = document.getElementById('tutorialGuideText');
const tutorialDots = document.getElementById('tutorialDots');
const prevTutorialBtn = document.getElementById('prevTutorialBtn');
const nextTutorialBtn = document.getElementById('nextTutorialBtn');

const rewardModal = document.getElementById('rewardModal');
const rewardGiftBtn = document.getElementById('rewardGiftBtn');
const closeRewardModalBtn = document.getElementById('closeRewardModalBtn');
const modalRewardList = document.getElementById('modalRewardList');

const logsModal = document.getElementById('logsModal');
const logsListBtn = document.getElementById('logsListBtn');
const closeLogsModalBtn = document.getElementById('closeLogsModalBtn');

const logoutModal = document.getElementById('logoutModal');
const closeLogoutModalBtn = document.getElementById('closeLogoutModalBtn');
const cancelLogoutBtn = document.getElementById('cancelLogoutBtn');
const confirmLogoutBtn = document.getElementById('confirmLogoutBtn');

const toast = document.getElementById('toast');

let currentSession = null;
let lastRefreshedAt = '';
let isHandlingHistory = false;
let activeModalType = null; // 'reward' | 'logs' | 'logout' | 'tutorial' | null
let tutorialStepIndex = 0;
let modalTouchStartY = 0;
let progressAnimRaf = null;
let odometerAnimRaf = null;
let hasRenderedBoardOnce = false;
let lastRenderedStickerCount = null;
let lastRenderedPercent = null;
let isRefreshingBoard = false;
let currentCaptchaCode = '';
let verifiedUsername = '';
let isCheckingUsername = false;
let currentState = {
  stickers: 0,
  goalCount: 30,
  rewards: {},
  logs: []
};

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
  hideRegisterNotice();
  resetIdCheckState();
  refreshCaptcha(true);
}

function attachImageFallback(imgEl, fallbackText = '★') {
  if (!imgEl || imgEl.dataset.fallbackBound === '1') return;
  imgEl.dataset.fallbackBound = '1';
  imgEl.addEventListener('error', () => {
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

  let lastTouchEnd = 0;
  document.addEventListener(
    'touchend',
    (e) => {
      const now = Date.now();
      if (now - lastTouchEnd <= 300) {
        e.preventDefault();
      }
      lastTouchEnd = now;
    },
    { passive: false }
  );

  document.addEventListener('dblclick', (e) => {
    e.preventDefault();
  });

  ['gesturestart', 'gesturechange', 'gestureend'].forEach((evtName) => {
    document.addEventListener(evtName, (e) => {
      e.preventDefault();
    });
  });
})();

function bindModalDragGuard(backdropEl, blockAllDrag = false) {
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
      if (blockAllDrag) {
        if (e.touches && e.touches.length === 1) {
          const currentY = e.touches[0].clientY;
          if (Math.abs(currentY - modalTouchStartY) > 6) {
            e.preventDefault();
          }
        }
        return;
      }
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

bindModalDragGuard(rewardModal, false);
bindModalDragGuard(logsModal, false);
bindModalDragGuard(logoutModal, false);
bindModalDragGuard(tutorialModal, true);

if (tutorialDimOverlay) {
  tutorialDimOverlay.addEventListener(
    'touchmove',
    (e) => {
      if (activeModalType === 'tutorial') {
        e.preventDefault();
      }
    },
    { passive: false }
  );
}

function hasSeenTutorial() {
  try {
    return localStorage.getItem(TUTORIAL_SEEN_STORAGE_KEY) === '1';
  } catch (e) {
    return false;
  }
}

function markTutorialSeen() {
  try {
    localStorage.setItem(TUTORIAL_SEEN_STORAGE_KEY, '1');
  } catch (e) {
    console.warn('튜토리얼 상태 저장 실패:', e);
  }
}

function clearTutorialHighlight() {
  document.querySelectorAll('.tutorial-spotlight-card').forEach((el) => {
    el.classList.remove('tutorial-spotlight-card');
  });
  document.querySelectorAll('.tutorial-spotlight-btn').forEach((el) => {
    el.classList.remove('tutorial-spotlight-btn');
  });
  document.body.classList.remove('tutorial-active');
}

function scrollTutorialTargetIntoView(targetEl) {
  if (!targetEl) return;
  const headerEl = document.querySelector('.top-bar');
  const headerH = headerEl ? headerEl.getBoundingClientRect().height : 64;
  const rect = targetEl.getBoundingClientRect();
  const targetTop = window.scrollY + rect.top - headerH - 14;
  window.scrollTo({
    top: Math.max(0, targetTop),
    behavior: 'smooth'
  });
}

function renderTutorialStep(index) {
  const safeIdx = Math.max(0, Math.min(TUTORIAL_STEPS.length - 1, index));
  tutorialStepIndex = safeIdx;
  const step = TUTORIAL_STEPS[safeIdx];
  const isLastStep = safeIdx === TUTORIAL_STEPS.length - 1;

  clearTutorialHighlight();
  document.body.classList.add('tutorial-active');

  const targetEl = document.getElementById(step.targetId);
  const summaryCard = document.getElementById('progressSummaryCard');

  if (targetEl) {
    if (step.targetType === 'btn') {
      if (summaryCard) {
        summaryCard.classList.add('tutorial-spotlight-card');
      }
      targetEl.classList.add('tutorial-spotlight-btn');
      scrollTutorialTargetIntoView(summaryCard || targetEl);
    } else {
      targetEl.classList.add('tutorial-spotlight-card');
      scrollTutorialTargetIntoView(targetEl);
    }
  }

  tutorialStepIndicator.textContent = `${safeIdx + 1} / ${TUTORIAL_STEPS.length} 안내`;
  tutorialGuideBadge.textContent = step.badge;
  tutorialGuideText.textContent = step.text;

  tutorialDots.innerHTML = '';
  for (let i = 0; i < TUTORIAL_STEPS.length; i++) {
    const dot = document.createElement('span');
    dot.className = `tutorial-dot ${i === safeIdx ? 'is-active' : ''}`;
    tutorialDots.appendChild(dot);
  }

  prevTutorialBtn.disabled = safeIdx === 0;
  prevTutorialBtn.style.opacity = safeIdx === 0 ? '0.5' : '1';
  nextTutorialBtn.textContent = isLastStep ? '튜토리얼 종료' : '다음';

  if (skipTutorialBtn) {
    skipTutorialBtn.classList.toggle('hidden', isLastStep);
  }
  if (tutorialSkipWrap) {
    tutorialSkipWrap.classList.toggle('hidden', isLastStep);
  }
}

function openFirstVisitTutorial() {
  markTutorialSeen();
  renderTutorialStep(0);
  openModalWithAnimation('tutorial');
}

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

function setProgressStaticWidth(targetPercent) {
  const safePercent = Math.max(0, Math.min(100, Number(targetPercent) || 0));

  if (progressAnimRaf) {
    cancelAnimationFrame(progressAnimRaf);
  }

  progressFill.style.transition = 'none';
  progressFill.style.width = `${safePercent}%`;
}

function animateProgressFromZero(targetPercent) {
  const safePercent = Math.max(0, Math.min(100, Number(targetPercent) || 0));

  if (progressAnimRaf) {
    cancelAnimationFrame(progressAnimRaf);
  }

  progressFill.style.transition = 'none';
  progressFill.style.width = '0%';

  progressAnimRaf = requestAnimationFrame(() => {
    progressAnimRaf = requestAnimationFrame(() => {
      progressFill.style.transition = 'width 0.75s cubic-bezier(0.22, 1, 0.36, 1)';
      progressFill.style.width = `${safePercent}%`;
    });
  });
}

function getModalElement(type) {
  if (type === 'reward') return rewardModal;
  if (type === 'logs') return logsModal;
  if (type === 'logout') return logoutModal;
  if (type === 'tutorial') return tutorialModal;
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

  if (type === 'tutorial' && tutorialDimOverlay) {
    clearTimeout(tutorialDimOverlay._closeTimer);
    tutorialDimOverlay.classList.remove('closing', 'hidden');
  }

  void target.offsetWidth;
  window.history.pushState({ modal: type }, '', `#${type}`);
}

function hideModalElementImmediate(type) {
  const target = getModalElement(type);
  if (!target) return;
  if (type === 'tutorial') {
    clearTutorialHighlight();
    if (tutorialDimOverlay) {
      clearTimeout(tutorialDimOverlay._closeTimer);
      tutorialDimOverlay.classList.remove('closing');
      tutorialDimOverlay.classList.add('hidden');
    }
  }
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

  if (type === 'tutorial') {
    clearTutorialHighlight();
    if (tutorialDimOverlay) {
      clearTimeout(tutorialDimOverlay._closeTimer);
      tutorialDimOverlay.classList.add('closing');
      tutorialDimOverlay._closeTimer = setTimeout(() => {
        tutorialDimOverlay.classList.remove('closing');
        tutorialDimOverlay.classList.add('hidden');
      }, 220);
    }
  }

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

function showRegisterScreenOnly() {
  authSection.classList.add('hidden');
  registerSection.classList.remove('hidden');
  hideNotice();
  resetRegisterFormState();
  window.history.pushState({ authView: 'register' }, '', '#register');
  regName.focus();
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

  if (isRegisterScreenOpen()) {
    isHandlingHistory = true;
    registerSection.classList.add('hidden');
    authSection.classList.remove('hidden');
    hideRegisterNotice();
    setTimeout(() => {
      isHandlingHistory = false;
    }, 0);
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
    void nextSectionEl.offsetWidth;
    nextSectionEl.classList.add('screen-fade-in');
    setTimeout(() => {
      nextSectionEl.classList.remove('screen-fade-in');
      if (typeof onFadeInComplete === 'function') {
        onFadeInComplete();
      }
    }, 380);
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

  currentSession = session;
  savePersistentSession(session);
  lastRefreshedAt = formatNowKorean();
  currentState = {
    stickers: Number(data.student.stickers) || 0,
    goalCount: Number(data.goalCount) || 30,
    rewards: data.rewards || {},
    logs: data.logs || []
  };

  authSection.classList.add('hidden');
  authSection.classList.remove('screen-enter-up', 'screen-exit-down', 'screen-fade-in', 'screen-fade-out');
  registerSection.classList.add('hidden');
  boardSection.classList.remove('screen-enter-up', 'screen-exit-down', 'screen-fade-in', 'screen-fade-out');

  const shouldShowTutorial = !hasSeenTutorial();

  const afterBoardShown = () => {
    if (data.student && data.student.name) {
      updateStudentGreetingMarquee(`${data.student.name} 학생`);
    }
    if (shouldShowTutorial) {
      setTimeout(() => {
        openFirstVisitTutorial();
      }, 120);
    }
    if (showWelcomeToast && data.student && data.student.name) {
      showToast(`${data.student.name} 학생 환영합니다!`, 3000);
    }
  };

  if (fadeInFromRestoring) {
    transitionAfterDataReady(
      boardSection,
      () => {
        renderBoard(data.student, currentState.goalCount, currentState.rewards, currentState.logs);
      },
      afterBoardShown
    );
  } else {
    restoringSection.classList.add('hidden');
    boardSection.classList.remove('hidden');
    renderBoard(data.student, currentState.goalCount, currentState.rewards, currentState.logs);

    if (animateSlideUp) {
      void boardSection.offsetWidth;
      boardSection.classList.add('screen-enter-up');
      setTimeout(() => {
        boardSection.classList.remove('screen-enter-up');
        afterBoardShown();
      }, 340);
    } else {
      afterBoardShown();
    }
  }
}

function openLogoutConfirmPopup() {
  openModalWithAnimation('logout');
}

function performLogoutToAuthScreen() {
  if (isAnyModalOpen()) {
    hideModalElementImmediate(activeModalType);
  }
  document.body.classList.remove('modal-open');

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

backToLoginBtn.addEventListener('click', () => {
  registerSection.classList.add('hidden');
  authSection.classList.remove('hidden');
  hideRegisterNotice();
  if (!isHandlingHistory && window.history.state && window.history.state.authView === 'register') {
    isHandlingHistory = true;
    window.history.back();
    setTimeout(() => {
      isHandlingHistory = false;
    }, 0);
  }
});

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

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideRegisterNotice();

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
      registerSection.classList.add('hidden');
      authSection.classList.remove('hidden');
      showNotice(data.message, true);
      showToast(data.message, 3000);
    } else {
      const errMsg = data.message || '신청 처리에 실패했습니다.';
      refreshCaptcha(true);
      showToast(errMsg, 3000);
    }
  } catch (err) {
    refreshCaptcha(true);
    showToast('서버 연결에 실패했습니다.', 3000);
  }
});

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideNotice();

  const username = loginId.value.trim().toLowerCase();
  const password = loginPw.value;

  if (!username) {
    showToast('아이디를 입력하세요', 3000);
    loginId.focus();
    return;
  }

  if (!password) {
    showToast('비밀번호를 입력하세요', 3000);
    loginPw.focus();
    return;
  }

  setLoginButtonLoading(true);

  try {
    const data = await postApi({
      action: 'loginStudent',
      username,
      password
    });

    if (data.status === 'success') {
      loginForm.reset();
      enterBoardView({ username, password }, data, {
        showWelcomeToast: true,
        animateSlideUp: true,
        isFreshLogin: true
      });
    } else {
      showToast(data.message || '로그인에 실패했습니다.', 3000);
    }
  } catch (err) {
    showToast('서버 연결에 실패했습니다.', 3000);
  } finally {
    setLoginButtonLoading(false);
  }
});

async function refreshMyBoard() {
  if (!currentSession || isRefreshingBoard) return;
  setRefreshButtonSpinning(true);
  showToast('새로고침 중', 0);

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
        stickers: Number(data.student.stickers) || 0,
        goalCount: Number(data.goalCount) || 30,
        rewards: data.rewards || {},
        logs: data.logs || []
      };
      renderBoard(data.student, currentState.goalCount, currentState.rewards, currentState.logs);
      showToast(`새로고침 완료\n(${doneTime})`, 3000);
    } else {
      clearPersistentSession();
      currentSession = null;
      lastRefreshedAt = '';
      restoringSection.classList.add('hidden');
      registerSection.classList.add('hidden');
      boardSection.classList.add('hidden');
      authSection.classList.remove('hidden');
      hideToastImmediately();
      if (data.message) showToast(data.message, 3000);
    }
  } catch (err) {
    console.error(err);
    showToast('새로고침 실패', 3000);
  } finally {
    setRefreshButtonSpinning(false);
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

function renderBoard(student, goalCount, rewards, logs) {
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
    goalHint.textContent = '';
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
    const rewardName = rewards[String(endNum)] || '선생님 지정 상품';

    const rowBlock = document.createElement('div');
    rowBlock.className = 'sticker-row-block';

    const headerBar = document.createElement('div');
    headerBar.className = 'row-header-bar';
    headerBar.innerHTML = `
      <span class="milestone-tag">${endNum}개 상품</span>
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

function openRewardPopup() {
  const count = currentState.stickers;
  const maxMilestone = Math.max(30, Math.ceil(Math.max(currentState.goalCount, count) / 10) * 10);
  modalRewardList.innerHTML = '';

  for (let m = 10; m <= maxMilestone; m += 10) {
    const title = currentState.rewards[String(m)] || '선생님 지정 상품';
    const reached = count >= m;

    const row = document.createElement('div');
    row.className = `modal-reward-row ${reached ? 'reached' : ''}`;
    row.innerHTML = `
      <div class="modal-reward-left">
        <span class="milestone-tag">${m}개</span>
        <span class="modal-reward-title">${escapeHtml(title)}</span>
      </div>
      <span class="modal-reward-badge">${reached ? '달성 완료' : `${Math.max(0, m - count)}개 남음`}</span>
    `;
    modalRewardList.appendChild(row);
  }

  openModalWithAnimation('reward');
}

function openLogsPopup() {
  renderLogsList(currentState.logs);
  openModalWithAnimation('logs');
}

skipTutorialBtn.addEventListener('click', (e) => {
  e.preventDefault();
  e.stopPropagation();
  closeModalWithAnimation('tutorial', true);
});
prevTutorialBtn.addEventListener('click', (e) => {
  e.preventDefault();
  e.stopPropagation();
  if (tutorialStepIndex > 0) {
    renderTutorialStep(tutorialStepIndex - 1);
  }
});
nextTutorialBtn.addEventListener('click', (e) => {
  e.preventDefault();
  e.stopPropagation();
  if (tutorialStepIndex < TUTORIAL_STEPS.length - 1) {
    renderTutorialStep(tutorialStepIndex + 1);
  } else {
    closeModalWithAnimation('tutorial', true);
  }
});

rewardGiftBtn.addEventListener('click', openRewardPopup);
closeRewardModalBtn.addEventListener('click', () => closeModalWithAnimation('reward', true));
rewardModal.addEventListener('click', (e) => {
  if (e.target === rewardModal) closeModalWithAnimation('reward', true);
});

logsListBtn.addEventListener('click', openLogsPopup);
closeLogsModalBtn.addEventListener('click', () => closeModalWithAnimation('logs', true));
logsModal.addEventListener('click', (e) => {
  if (e.target === logsModal) closeModalWithAnimation('logs', true);
});

closeLogoutModalBtn.addEventListener('click', () => closeModalWithAnimation('logout', true));
cancelLogoutBtn.addEventListener('click', () => closeModalWithAnimation('logout', true));
confirmLogoutBtn.addEventListener('click', performLogoutToAuthScreen);
logoutModal.addEventListener('click', (e) => {
  if (e.target === logoutModal) closeModalWithAnimation('logout', true);
});

refreshBtn.addEventListener('click', refreshMyBoard);
logoutBtn.addEventListener('click', openLogoutConfirmPopup);

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

refreshCaptcha(true);
restoreSessionOnBoot();
