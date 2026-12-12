// ★ 배포한 Google Apps Script 웹 앱 URL을 입력하세요.
const GAS_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxP3PiboebyqRklmB47mRBmz6iDHx_MznplEakZybpEjY-AX6ZedthyU2Bsah4lOr-ATg/exec';
const STUDENT_SESSION_STORAGE_KEY = 'mymelody_sticker_student_session_v1';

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
const regPw = document.getElementById('regPw');
const regPwConfirm = document.getElementById('regPwConfirm');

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

const rewardModal = document.getElementById('rewardModal');
const rewardGiftBtn = document.getElementById('rewardGiftBtn');
const closeRewardModalBtn = document.getElementById('closeRewardModalBtn');
const modalRewardList = document.getElementById('modalRewardList');

const logsModal = document.getElementById('logsModal');
const logsListBtn = document.getElementById('logsListBtn');
const closeLogsModalBtn = document.getElementById('closeLogsModalBtn');

const toast = document.getElementById('toast');

let currentSession = null;
let lastRefreshedAt = '';
let isHandlingHistory = false;
let activeModalType = null; // 'reward' | 'logs' | null
let modalTouchStartY = 0;
let progressAnimRaf = null;
let odometerAnimRaf = null;
let hasRenderedBoardOnce = false;
let lastRenderedStickerCount = null;
let lastRenderedPercent = null;
let currentState = {
  stickers: 0,
  goalCount: 30,
  rewards: {},
  logs: []
};

// PWA 서비스 워커 등록
(function registerPwaServiceWorker() {
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('./sw.js').catch((err) => {
        console.warn('서비스 워커 등록 실패:', err);
      });
    });
  }
})();

// 전체 항목 복사 / 선택 / 우클릭·길게누르기 메뉴 차단 (크롬, 삼성인터넷, 사파리 대응)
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

// 핀치 줌 / 멀티터치 줌 / 더블탭 줌 차단 (크롬, 삼성인터넷, 사파리 대응)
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

// 팝업 열린 상태에서 뒷화면(메인화면) 및 고정 헤더(.modal-header-fixed) 드래그/터치 스크롤 차단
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

// 영구 세션 저장 / 조회 / 삭제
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

// 아래에서 위로 올라와 3초 유지된 뒤 아래로 내려가며 사라지는 토스트 알림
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

// 오도미터 숫자 롤 애니메이션 (0 → targetNumber)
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

// 게이지 0부터 목표 퍼센트까지 차오르는 애니메이션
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
  return null;
}

function isAnyModalOpen() {
  return Boolean(activeModalType);
}

// 팝업 열기 (아래 → 위로 등장 + 뒷화면 스크롤/드래그 잠금)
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

// 팝업 닫기 (위 → 아래로 내려가며 퇴장 + 뒷화면 잠금 해제)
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

function showRegisterScreenOnly() {
  authSection.classList.add('hidden');
  registerSection.classList.remove('hidden');
  hideNotice();
  hideRegisterNotice();
  window.history.pushState({ authView: 'register' }, '', '#register');
  regName.focus();
}

// 브라우저/기기 뒤로가기 처리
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

// 로그인 → 메인 스티커 판 전환 (아래에서 위로 올라오는 애니메이션)
function enterBoardView(session, data, options = {}) {
  const { showWelcomeToast = false, animateSlideUp = false, isFreshLogin = false } = options;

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

  renderBoard(data.student, currentState.goalCount, currentState.rewards, currentState.logs);
  restoringSection.classList.add('hidden');
  authSection.classList.add('hidden');
  authSection.classList.remove('screen-enter-up', 'screen-exit-down');
  registerSection.classList.add('hidden');

  boardSection.classList.remove('hidden');
  boardSection.classList.remove('screen-enter-up', 'screen-exit-down');
  if (animateSlideUp) {
    void boardSection.offsetWidth;
    boardSection.classList.add('screen-enter-up');
    setTimeout(() => {
      boardSection.classList.remove('screen-enter-up');
    }, 340);
  }

  if (showWelcomeToast && data.student && data.student.name) {
    showToast(`${data.student.name} 학생 환영합니다!`, 3000);
  }
}

// 로그아웃 → 로그인 화면 전환 (위에서 아래로 내려가는 애니메이션)
function logoutToAuthScreen() {
  if (isAnyModalOpen()) {
    hideModalElementImmediate(activeModalType);
  }
  document.body.classList.remove('modal-open');

  currentSession = null;
  lastRefreshedAt = '';
  hasRenderedBoardOnce = false;
  lastRenderedStickerCount = null;
  lastRenderedPercent = null;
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

// 앱 시작 / 페이지 새로고침 시 저장된 세션 자동 복원
async function restoreSessionOnBoot() {
  const saved = loadPersistentSession();
  if (!saved) {
    restoringSection.classList.add('hidden');
    authSection.classList.remove('hidden');
    return;
  }

  authSection.classList.add('hidden');
  registerSection.classList.add('hidden');
  restoringSection.classList.remove('hidden');

  try {
    const data = await postApi({
      action: 'getStudentMe',
      username: saved.username,
      password: saved.password
    });

    if (data.status === 'success') {
      enterBoardView(saved, data, { showWelcomeToast: false, animateSlideUp: false, isFreshLogin: true });
    } else {
      clearPersistentSession();
      currentSession = null;
      lastRefreshedAt = '';
      restoringSection.classList.add('hidden');
      registerSection.classList.add('hidden');
      boardSection.classList.add('hidden');
      authSection.classList.remove('hidden');
      if (data.message) {
        showToast(data.message, 3000);
      }
    }
  } catch (err) {
    console.error('자동 로그인 복원 오류:', err);
    restoringSection.classList.add('hidden');
    authSection.classList.remove('hidden');
    showToast('서버와 연결하지 못했습니다.', 3000);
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

// 회원가입 신청 (비밀번호와 비밀번호 확인 일치 검사 + 토스트 알림)
registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideRegisterNotice();

  const name = regName.value.trim();
  const username = regId.value.trim().toLowerCase();
  const password = regPw.value;
  const passwordConfirm = regPwConfirm.value;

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

  try {
    const data = await postApi({
      action: 'registerStudent',
      name,
      username,
      password
    });

    if (data.status === 'success') {
      registerForm.reset();
      registerSection.classList.add('hidden');
      authSection.classList.remove('hidden');
      showNotice(data.message, true);
      showToast(data.message, 3000);
    } else {
      const errMsg = data.message || '신청 처리에 실패했습니다.';
      showToast(errMsg, 3000);
    }
  } catch (err) {
    showToast('서버 연결에 실패했습니다.', 3000);
  }
});

// 로그인 (required 대신 토스트 알림으로 안내)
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
  if (!currentSession) return;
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

function renderBoard(student, goalCount, rewards, logs) {
  const count = Math.max(0, Number(student.stickers) || 0);
  const safeGoal = Math.max(1, Number(goalCount) || 30);
  const percent = Math.min(100, Math.round((count / safeGoal) * 100));
  const remain = Math.max(0, safeGoal - count);

  const isFirstRender = !hasRenderedBoardOnce;
  const prevCount = lastRenderedStickerCount === null ? 0 : lastRenderedStickerCount;
  const stickerCountChanged = lastRenderedStickerCount !== count;
  const percentChanged = lastRenderedPercent !== percent;

  userIdBadge.textContent = `#${student.username}`;
  studentGreeting.textContent = `${student.name} 학생`;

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

  if (remain === 0) {
    goalHint.textContent = '목표 스티커를 모두 달성했어요!';
  } else {
    goalHint.textContent = `목표 달성까지 ${remain}개 남았어요!`;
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
      <span class="milestone-tag">${endNum}개 선물</span>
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
        slot.innerHTML = `<img src="mymelody.png" alt="스티커" onerror="this.outerHTML='★'" />`;
      } else if (isPopBurstSlot) {
        slot.innerHTML = `
          <span>${num}</span>
          <span class="sticker-pop-sprite" aria-hidden="true">
            <img src="mymelody.png" alt="" onerror="this.outerHTML='★'" />
          </span>
        `;
      } else {
        slot.textContent = num;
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

refreshBtn.addEventListener('click', refreshMyBoard);
logoutBtn.addEventListener('click', logoutToAuthScreen);

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// 페이지 로드 즉시 저장된 학생 세션 복원 실행
restoreSessionOnBoot();
