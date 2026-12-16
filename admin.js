// ★ 배포한 Google Apps Script 웹 앱 URL을 입력하세요.
const GAS_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxP3PiboebyqRklmB47mRBmz6iDHx_MznplEakZybpEjY-AX6ZedthyU2Bsah4lOr-ATg/exec';
const API_TIMEOUT_MS = 20000;
const SESSION_DURATION_MS = 60 * 60 * 1000; // 로그인 유지 및 미동작 자동 로그아웃 기준: 1시간
const AUTH_STORAGE_KEY = 'mymelody_admin_session_v1';
const CATEGORY_ORDER = ['students', 'stickers', 'danger'];
const TOAST_DURATION_MS = 3000; // 모든 토스트 알림 3초 유지
const GOAL_OPTIONS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
const HEADER_FADE_SCROLL_THRESHOLD = 24;

let adminPassword = '';
let sessionExpiresAt = 0;
let activeCategory = null; // null이면 3개 카테고리 선택 화면 표시
let pendingStudents = [];
let approvedStudents = [];
let selectedPendingUsernames = new Set();
let pendingSearchQuery = '';
let stickerTips = [];
let goalCount = 30;
let rewards = {};
let lastAdminRefreshedAt = '';
let countdownInterval = null;
let isSavingGoal = false;

const LOADING_GIFS = [
  'loading1.gif',
  'loading2.gif',
  'loading3.gif',
  'loading4.gif',
  'loading5.gif'
];
const LOADING_DOT_FRAMES = ['loading.', 'loading..', 'loading...'];
const LOGIN_DOT_FRAMES = ['로그인 중.', '로그인 중..', '로그인 중...'];
let loadingDotsTimer = null;
let loadingHideTimer = null;
let loginDotsTimer = null;
let isHandlingPopState = false;
let scrollFadeRafId = null;

const loginSection = document.getElementById('loginSection');
const loadingOverlay = document.getElementById('loadingOverlay');
const loadingRandomImg = document.getElementById('loadingRandomImg');
const loadingDotsText = document.getElementById('loadingDotsText');
const dashboardSection = document.getElementById('dashboardSection');
const loginForm = document.getElementById('loginForm');
const passwordInput = document.getElementById('passwordInput');
const loginSubmitBtn = loginForm ? loginForm.querySelector('button[type="submit"]') : null;
const refreshBtn = document.getElementById('refreshBtn');
const logoutBtn = document.getElementById('logoutBtn');
const sessionCountdownText = document.getElementById('sessionCountdownText');

const categoryHubSection = document.getElementById('categoryHubSection');
const categoryDetailWrapper = document.getElementById('categoryDetailWrapper');
const stickyDetailBar = document.querySelector('.sticky-detail-bar');
const stickyTitleSlot = document.getElementById('stickyTitleSlot');
const backToCategoriesBtn = document.getElementById('backToCategoriesBtn');
const hubCards = document.querySelectorAll('.hub-card[data-category]');
const quickPills = document.querySelectorAll('.quick-pill[data-category]');
const categoryPanels = {
  students: document.getElementById('panel-students'),
  stickers: document.getElementById('panel-stickers'),
  danger: document.getElementById('panel-danger')
};

const hubPendingSummary = document.getElementById('hubPendingSummary');
const hubApprovedSummary = document.getElementById('hubApprovedSummary');
const hubTipsSummary = document.getElementById('hubTipsSummary');
const hubGoalSummary = document.getElementById('hubGoalSummary');

const adminLastRefreshedWrap = document.getElementById('adminLastRefreshedWrap');
const adminLastRefreshedTime = document.getElementById('adminLastRefreshedTime');
const adminLastRefreshedClone = adminLastRefreshedWrap ? adminLastRefreshedWrap.querySelector('.marquee-clone') : null;
const goalForm = document.getElementById('goalForm');
const goalInput = document.getElementById('goalInput');
const rewardsForm = document.getElementById('rewardsForm');
const rewardInputsContainer = document.getElementById('rewardInputsContainer');

const tipsCount = document.getElementById('tipsCount');
const saveTipsBtn = document.getElementById('saveTipsBtn');
const addTipForm = document.getElementById('addTipForm');
const newTipText = document.getElementById('newTipText');
const newTipDelta = document.getElementById('newTipDelta');
const tipsList = document.getElementById('tipsList');

const globalReason = document.getElementById('globalReason');
const pendingCount = document.getElementById('pendingCount');
const approvedCount = document.getElementById('approvedCount');
const pendingSearchInput = document.getElementById('pendingSearchInput');
const selectAllPendingBtn = document.getElementById('selectAllPendingBtn');
const approveSelectedPendingBtn = document.getElementById('approveSelectedPendingBtn');
const rejectSelectedPendingBtn = document.getElementById('rejectSelectedPendingBtn');
const pendingSelectedCount = document.getElementById('pendingSelectedCount');
const pendingList = document.getElementById('pendingList');
const approvedList = document.getElementById('approvedList');

const dangerStudentList = document.getElementById('dangerStudentList');
const deleteAllStudentsBtn = document.getElementById('deleteAllStudentsBtn');

const toast = document.getElementById('toast');

function setCategoryHeaderFaded(shouldFade) {
  if (stickyTitleSlot) {
    stickyTitleSlot.classList.toggle('is-header-faded', Boolean(shouldFade));
  }
  if (stickyDetailBar) {
    stickyDetailBar.classList.toggle('is-header-faded', Boolean(shouldFade));
  }
}

function syncCategoryHeaderByScroll() {
  if (!activeCategory || !dashboardSection || dashboardSection.classList.contains('hidden')) {
    setCategoryHeaderFaded(false);
    return;
  }
  const currentScrollY = window.scrollY || window.pageYOffset || 0;
  setCategoryHeaderFaded(currentScrollY > HEADER_FADE_SCROLL_THRESHOLD);
}

window.addEventListener('scroll', () => {
  if (scrollFadeRafId !== null) return;
  scrollFadeRafId = requestAnimationFrame(() => {
    scrollFadeRafId = null;
    syncCategoryHeaderByScroll();
  });
}, { passive: true });

function setLastRefreshedTimeText(timeText) {
  const safeText = timeText || '-';
  if (adminLastRefreshedTime) {
    adminLastRefreshedTime.textContent = safeText;
  }
  if (adminLastRefreshedClone) {
    adminLastRefreshedClone.textContent = safeText;
  }
  requestAnimationFrame(updateMarqueeOverflow);
}

function updateMarqueeOverflow() {
  if (!adminLastRefreshedWrap || !adminLastRefreshedTime) return;
  const track = adminLastRefreshedWrap.querySelector('.marquee-track');
  if (!track) return;

  adminLastRefreshedWrap.classList.remove('is-marquee');
  track.style.removeProperty('--marquee-distance');
  track.style.removeProperty('--marquee-duration');

  if (dashboardSection && dashboardSection.classList.contains('hidden')) return;

  const viewportWidth = adminLastRefreshedWrap.clientWidth;
  const textWidth = adminLastRefreshedTime.scrollWidth;

  if (viewportWidth > 0 && textWidth > viewportWidth + 2) {
    const gapPx = 28;
    const distance = textWidth + gapPx;
    const durationSec = Math.max(4.5, Math.min(18, distance / 42));
    track.style.setProperty('--marquee-distance', `${distance}px`);
    track.style.setProperty('--marquee-duration', `${durationSec.toFixed(2)}s`);
    adminLastRefreshedWrap.classList.add('is-marquee');
  }
}

window.addEventListener('resize', () => {
  requestAnimationFrame(updateMarqueeOverflow);
});

function normalizeGoalValue(val) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 30;
  const clamped = Math.min(100, Math.max(10, Math.round(num / 10) * 10));
  return GOAL_OPTIONS.includes(clamped) ? clamped : 30;
}

function syncGoalSelectValue(val) {
  if (!goalInput) return;
  const normalized = normalizeGoalValue(val);
  goalInput.value = String(normalized);
}

function persistAdminSession(pw) {
  const expiresAt = Date.now() + SESSION_DURATION_MS;
  sessionExpiresAt = expiresAt;
  try {
    sessionStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({
      password: pw,
      expiresAt
    }));
  } catch (err) {
    console.warn('세션 저장 불가:', err);
  }
  return expiresAt;
}

function readValidAdminSession() {
  try {
    const raw = sessionStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed.password !== 'string' || !parsed.password) {
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }
    const expiresAt = Number(parsed.expiresAt) || 0;
    if (Date.now() >= expiresAt) {
      sessionStorage.removeItem(AUTH_STORAGE_KEY);
      return null;
    }
    return {
      password: parsed.password,
      expiresAt
    };
  } catch (err) {
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
    return null;
  }
}

function clearAdminSession() {
  sessionExpiresAt = 0;
  try {
    sessionStorage.removeItem(AUTH_STORAGE_KEY);
  } catch (err) {
    console.warn('세션 삭제 불가:', err);
  }
}

function updateSessionCountdownDisplay() {
  if (!sessionCountdownText) return;
  if (!adminPassword || !sessionExpiresAt) {
    sessionCountdownText.textContent = '60분 0초 뒤 로그아웃 됩니다.';
    return;
  }
  const remainingMs = sessionExpiresAt - Date.now();
  if (remainingMs <= 0) {
    sessionCountdownText.textContent = '60분 0초 뒤 로그아웃 됩니다.';
    logout('', { skipConfirm: true });
    return;
  }
  const totalSeconds = Math.ceil(remainingMs / 1000);
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  sessionCountdownText.textContent = `${mins}분 ${secs}초 뒤 로그아웃 됩니다.`;
}

function startSessionCountdown(expiresAt = Date.now() + SESSION_DURATION_MS) {
  clearInterval(countdownInterval);
  countdownInterval = null;
  if (!adminPassword) {
    sessionExpiresAt = 0;
    updateSessionCountdownDisplay();
    return;
  }
  sessionExpiresAt = Number(expiresAt) || (Date.now() + SESSION_DURATION_MS);
  updateSessionCountdownDisplay();
  countdownInterval = setInterval(updateSessionCountdownDisplay, 1000);
}

function syncHubSummary() {
  if (hubPendingSummary) hubPendingSummary.textContent = `${pendingStudents.length}명`;
  if (hubApprovedSummary) hubApprovedSummary.textContent = `${approvedStudents.length}명`;
  if (hubTipsSummary) hubTipsSummary.textContent = `${stickerTips.length}개`;
  if (hubGoalSummary) hubGoalSummary.textContent = `${goalCount}개`;
}

/* 로그인 창 위로 사라짐 / 위에서 아래로 떨어짐 애니메이션 */
function animateLoginSectionOut() {
  return new Promise(resolve => {
    if (!loginSection || loginSection.classList.contains('hidden')) {
      resolve();
      return;
    }
    loginSection.classList.remove('login-drop-down-in', 'login-slide-up-out');
    void loginSection.offsetWidth;
    loginSection.classList.add('login-slide-up-out');
    setTimeout(() => {
      loginSection.classList.add('hidden');
      loginSection.classList.remove('login-slide-up-out');
      resolve();
    }, 320);
  });
}

function animateLoginSectionIn() {
  if (!loginSection) return;
  loginSection.classList.remove('hidden', 'login-slide-up-out', 'login-drop-down-in');
  void loginSection.offsetWidth;
  loginSection.classList.add('login-drop-down-in');
}

/* 로그인 시 항목별 아래에서 위로 순차 상승 애니메이션 적용 */
function playLoginStaggerAnimation() {
  const targets = [
    document.querySelector('.menubar-hero'),
    ...Array.from(hubCards),
    ...Array.from(document.querySelectorAll('.panel-card'))
  ].filter(Boolean);

  targets.forEach((el, idx) => {
    el.classList.remove('stagger-rise-item');
    el.style.setProperty('--stagger-index', String(idx));
    void el.offsetWidth;
    el.classList.add('stagger-rise-item');
  });
}

/* 뎁스/카테고리 전환 방향 애니메이션 적용
   - 오른쪽 카테고리 / 다음 뎁스 이동: 왼쪽에서 오른쪽(forward)
   - 왼쪽 카테고리 / 뒤로가기 이동: 오른쪽에서 왼쪽(backward) */
function triggerDepthAnimation(targetEl, direction) {
  if (!targetEl) return;
  targetEl.classList.remove('anim-depth-forward', 'anim-depth-backward');
  void targetEl.offsetWidth;
  if (direction === 'forward') {
    targetEl.classList.add('anim-depth-forward');
  } else if (direction === 'backward') {
    targetEl.classList.add('anim-depth-backward');
  }
}

function setLoginSubmitting(isSubmitting) {
  if (!loginSubmitBtn) return;
  if (!loginSubmitBtn.dataset.defaultText) {
    loginSubmitBtn.dataset.defaultText = loginSubmitBtn.textContent.trim() || '관리자 접속';
  }

  clearInterval(loginDotsTimer);
  loginDotsTimer = null;

  loginSubmitBtn.disabled = isSubmitting;
  if (passwordInput) passwordInput.disabled = isSubmitting;

  if (isSubmitting) {
    let frameIdx = 0;
    const applyFrame = () => {
      loginSubmitBtn.textContent = LOGIN_DOT_FRAMES[frameIdx];
      frameIdx = (frameIdx + 1) % LOGIN_DOT_FRAMES.length;
    };

    applyFrame();
    loginDotsTimer = setInterval(applyFrame, 380);
  } else {
    loginSubmitBtn.textContent = loginSubmitBtn.dataset.defaultText;
  }
}

function showLoadingScreen() {
  if (!loadingOverlay) return;
  clearTimeout(loadingHideTimer);
  loadingHideTimer = null;

  const randomIndex = Math.floor(Math.random() * LOADING_GIFS.length);
  const chosenGif = LOADING_GIFS[randomIndex];

  if (loadingRandomImg) {
    loadingRandomImg.style.display = '';
    loadingRandomImg.src = chosenGif;
  }

  let frameIdx = 0;
  if (loadingDotsText) {
    loadingDotsText.textContent = LOADING_DOT_FRAMES[0];
  }
  clearInterval(loadingDotsTimer);
  loadingDotsTimer = setInterval(() => {
    if (loadingDotsText) {
      loadingDotsText.textContent = LOADING_DOT_FRAMES[frameIdx];
    }
    frameIdx = (frameIdx + 1) % LOADING_DOT_FRAMES.length;
  }, 380);

  loadingOverlay.classList.remove('hidden', 'loading-fade-out', 'loading-fade-in');
  void loadingOverlay.offsetWidth;
  loadingOverlay.classList.add('loading-fade-in');
}

function hideLoadingScreen() {
  clearInterval(loadingDotsTimer);
  loadingDotsTimer = null;
  if (!loadingOverlay) return;

  if (loadingOverlay.classList.contains('hidden')) {
    loadingOverlay.classList.remove('loading-fade-in', 'loading-fade-out');
    return;
  }

  loadingOverlay.classList.remove('loading-fade-in');
  void loadingOverlay.offsetWidth;
  loadingOverlay.classList.add('loading-fade-out');

  clearTimeout(loadingHideTimer);
  loadingHideTimer = setTimeout(() => {
    loadingOverlay.classList.add('hidden');
    loadingOverlay.classList.remove('loading-fade-out');
    loadingHideTimer = null;
  }, 240);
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

function resetInactivityTimer() {
  if (!adminPassword || dashboardSection.classList.contains('hidden')) return;
  if (!sessionExpiresAt || Date.now() >= sessionExpiresAt) {
    logout('', { skipConfirm: true });
    return;
  }
  const nextExpiresAt = persistAdminSession(adminPassword);
  startSessionCountdown(nextExpiresAt);
}

['click', 'keydown', 'mousemove', 'touchstart'].forEach(evt => {
  document.addEventListener(evt, resetInactivityTimer);
});

async function callApi(payload) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  try {
    const res = await fetch(GAS_WEB_APP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      signal: controller.signal
    });

    const rawText = await res.text();
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    try {
      return JSON.parse(rawText);
    } catch (parseErr) {
      throw new Error('서버 응답이 올바른 JSON 형식이 아닙니다. GAS 배포 권한을 확인해주세요.');
    }
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new Error('서버 응답 시간이 초과되었습니다. 잠시 후 다시 시도해주세요.');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}

/* 변경사항 저장/반영 후 Loading 화면과 함께 최신 데이터 즉시 동기화 */
async function saveAndSyncLatest(mutationPayload, fallbackSuccessMsg = '저장되었습니다.') {
  showLoadingScreen();
  try {
    const res = await callApi({
      ...mutationPayload,
      password: adminPassword
    });

    if (!res || typeof res !== 'object') {
      throw new Error('응답 데이터를 읽을 수 없습니다.');
    }

    if (res.status === 'unauthorized') {
      logout(res.message || '인증이 만료되었습니다.', { skipConfirm: true });
      return false;
    }

    if (res.status !== 'success') {
      alert(res.message || '저장에 실패했습니다.');
      return false;
    }

    await loadAdminData(false);
    showToast(res.message || fallbackSuccessMsg, TOAST_DURATION_MS);
    return true;
  } catch (err) {
    console.error(err);
    alert(err.message || '처리 중 오류가 발생했습니다.');
    return false;
  } finally {
    hideLoadingScreen();
  }
}

/* 현재 열린 카테고리의 제목(.category-header-row)을 고정 바(#stickyTitleSlot)에 배치 */
function syncStickyCategoryHeader(categoryKey) {
  if (!stickyTitleSlot) return;

  const currentHeaderRow = stickyTitleSlot.querySelector('.category-header-row');
  if (currentHeaderRow) {
    const ownerKey = currentHeaderRow.dataset.ownerCategory;
    if (ownerKey && categoryPanels[ownerKey]) {
      categoryPanels[ownerKey].insertBefore(currentHeaderRow, categoryPanels[ownerKey].firstChild);
    }
  }

  if (!categoryKey || !categoryPanels[categoryKey]) return;
  const targetHeaderRow = categoryPanels[categoryKey].querySelector('.category-header-row');
  if (targetHeaderRow) {
    targetHeaderRow.dataset.ownerCategory = categoryKey;
    stickyTitleSlot.appendChild(targetHeaderRow);
  }
}

/* 브라우저 히스토리 & 뎁스 전환 제어 */
function applyCategoryView(categoryKey, options = {}) {
  const {
    pushHistory = false,
    replaceHistory = false,
    scrollTop = true,
    direction = null,
    animateTarget = null
  } = options;

  setCategoryHeaderFaded(false);

  if (!categoryKey) {
    activeCategory = null;
    syncStickyCategoryHeader(null);
    if (categoryDetailWrapper) categoryDetailWrapper.classList.add('hidden');
    if (categoryHubSection) {
      categoryHubSection.classList.remove('hidden');
      const target = animateTarget === 'panel' ? categoryHubSection : (animateTarget || categoryHubSection);
      if (direction) {
        triggerDepthAnimation(target, direction);
      }
    }

    Object.keys(categoryPanels).forEach(key => {
      if (categoryPanels[key]) categoryPanels[key].classList.add('hidden');
    });

    quickPills.forEach(pill => pill.classList.remove('is-active'));

    if (adminPassword && !isHandlingPopState) {
      if (pushHistory) {
        window.history.pushState({ adminDepth: 'hub', category: null }, '', '#menu');
      } else if (replaceHistory) {
        window.history.replaceState({ adminDepth: 'hub', category: null }, '', '#menu');
      }
    }

    if (scrollTop) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    requestAnimationFrame(updateMarqueeOverflow);
    return;
  }

  if (!categoryPanels[categoryKey]) return;
  activeCategory = categoryKey;
  syncStickyCategoryHeader(categoryKey);

  if (categoryHubSection) categoryHubSection.classList.add('hidden');
  if (categoryDetailWrapper) {
    categoryDetailWrapper.classList.remove('hidden');
  }

  Object.keys(categoryPanels).forEach(key => {
    if (categoryPanels[key]) {
      categoryPanels[key].classList.toggle('hidden', key !== categoryKey);
    }
  });

  quickPills.forEach(pill => {
    pill.classList.toggle('is-active', pill.getAttribute('data-category') === categoryKey);
  });

  if (direction) {
    const target = animateTarget === 'panel'
      ? categoryPanels[categoryKey]
      : (animateTarget || categoryDetailWrapper);
    triggerDepthAnimation(target, direction);
  }

  if (adminPassword && !isHandlingPopState) {
    if (pushHistory) {
      window.history.pushState({ adminDepth: 'detail', category: categoryKey }, '', `#${categoryKey}`);
    } else if (replaceHistory) {
      window.history.replaceState({ adminDepth: 'detail', category: categoryKey }, '', `#${categoryKey}`);
    }
  }

  if (scrollTop) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  requestAnimationFrame(() => {
    updateMarqueeOverflow();
    syncCategoryHeaderByScroll();
  });
}

function openCategoryFromHub(categoryKey) {
  applyCategoryView(categoryKey, {
    pushHistory: true,
    scrollTop: true,
    direction: 'forward',
    animateTarget: categoryDetailWrapper
  });
}

function switchCategoryFromTopBar(targetCategory) {
  if (!targetCategory || targetCategory === activeCategory) return;
  const fromIdx = CATEGORY_ORDER.indexOf(activeCategory);
  const toIdx = CATEGORY_ORDER.indexOf(targetCategory);
  const direction = toIdx > fromIdx ? 'forward' : 'backward';

  applyCategoryView(targetCategory, {
    pushHistory: false,
    replaceHistory: true,
    scrollTop: true,
    direction,
    animateTarget: categoryPanels[targetCategory]
  });
}

function showCategoryHub() {
  applyCategoryView(null, {
    pushHistory: false,
    replaceHistory: true,
    scrollTop: true,
    direction: 'backward',
    animateTarget: categoryHubSection
  });
}

window.addEventListener('popstate', () => {
  if (!adminPassword || dashboardSection.classList.contains('hidden')) return;

  isHandlingPopState = true;
  try {
    if (activeCategory !== null) {
      applyCategoryView(null, {
        pushHistory: false,
        replaceHistory: true,
        scrollTop: true,
        direction: 'backward',
        animateTarget: categoryHubSection
      });
    } else {
      window.history.pushState({ adminDepth: 'hub', category: null }, '', '#menu');
      applyCategoryView(null, {
        pushHistory: false,
        scrollTop: true,
        direction: 'backward',
        animateTarget: categoryHubSection
      });
    }
  } finally {
    isHandlingPopState = false;
  }
});

hubCards.forEach(card => {
  card.addEventListener('click', () => {
    openCategoryFromHub(card.getAttribute('data-category'));
  });
});

quickPills.forEach(pill => {
  pill.addEventListener('click', () => {
    switchCategoryFromTopBar(pill.getAttribute('data-category'));
  });
});

if (backToCategoriesBtn) {
  backToCategoriesBtn.addEventListener('click', () => {
    showCategoryHub();
  });
}

async function enterDashboardWithPassword(pw, options = {}) {
  const { isFreshLogin = false, presetExpiresAt = null } = options;
  clearInterval(countdownInterval);
  countdownInterval = null;
  adminPassword = pw;
  if (passwordInput) passwordInput.value = '';

  if (isFreshLogin) {
    await animateLoginSectionOut();
  } else if (loginSection) {
    loginSection.classList.add('hidden');
  }

  showLoadingScreen();

  const loaded = await loadAdminData(false);
  if (!loaded) {
    if (dashboardSection) dashboardSection.classList.add('hidden');
    adminPassword = '';
    clearAdminSession();
    clearInterval(countdownInterval);
    countdownInterval = null;
    updateSessionCountdownDisplay();
    animateLoginSectionIn();
    return false;
  }

  const expiresAt = isFreshLogin
    ? persistAdminSession(pw)
    : (presetExpiresAt && Number(presetExpiresAt) > Date.now()
        ? Number(presetExpiresAt)
        : persistAdminSession(pw));
  sessionExpiresAt = expiresAt;
  if (dashboardSection) dashboardSection.classList.remove('hidden');
  window.history.replaceState({ adminDepth: 'hub', category: null }, '', '#menu');
  applyCategoryView(null, { pushHistory: false, scrollTop: true });
  playLoginStaggerAnimation();
  startSessionCountdown(expiresAt);
  requestAnimationFrame(updateMarqueeOverflow);

  if (isFreshLogin) {
    showToast('환영해요~ 수아쌤!', TOAST_DURATION_MS);
  }
  return true;
}

if (loginForm) {
  loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pw = passwordInput ? passwordInput.value : '';
    setLoginSubmitting(true);

    try {
      const authRes = await callApi({ action: 'verifyAdmin', password: pw });
      setLoginSubmitting(false);

      if (!authRes || authRes.status !== 'success') {
        alert((authRes && authRes.message) || '비밀번호가 일치하지 않거나 로그인에 실패했습니다.');
        return;
      }

      await enterDashboardWithPassword(pw, { isFreshLogin: true });
    } catch (err) {
      console.error(err);
      setLoginSubmitting(false);
      if (dashboardSection) dashboardSection.classList.add('hidden');
      animateLoginSectionIn();
      alert(err.message || '서버 연결 오류: GAS URL 및 배포 상태를 확인해주세요.');
    } finally {
      hideLoadingScreen();
    }
  });
}

function logout(msg, options = {}) {
  const { skipConfirm = false } = options;
  if (!skipConfirm && adminPassword && !dashboardSection.classList.contains('hidden')) {
    const confirmed = confirm('정말 로그아웃 하시겠습니까?');
    if (!confirmed) return;
  }

  hideLoadingScreen();
  setLoginSubmitting(false);
  clearAdminSession();
  clearInterval(countdownInterval);
  countdownInterval = null;
  if (toast) toast.classList.add('hidden');
  adminPassword = '';
  sessionExpiresAt = 0;
  selectedPendingUsernames.clear();
  pendingSearchQuery = '';
  if (pendingSearchInput) pendingSearchInput.value = '';
  activeCategory = null;
  setCategoryHeaderFaded(false);
  syncStickyCategoryHeader(null);
  lastAdminRefreshedAt = '';
  setLastRefreshedTimeText('-');
  if (loginForm) loginForm.reset();
  updateSessionCountdownDisplay();
  if (dashboardSection) dashboardSection.classList.add('hidden');
  animateLoginSectionIn();
  if (window.location.hash) {
    window.history.replaceState(null, '', window.location.pathname + window.location.search);
  }
  if (msg) alert(msg);
}

if (refreshBtn) {
  refreshBtn.addEventListener('click', async () => {
    if (!adminPassword || refreshBtn.disabled) return;
    refreshBtn.disabled = true;
    refreshBtn.classList.add('is-spinning');
    showLoadingScreen();
    try {
      await loadAdminData(true);
    } finally {
      hideLoadingScreen();
      refreshBtn.classList.remove('is-spinning');
      refreshBtn.disabled = false;
    }
  });
}

if (logoutBtn) {
  logoutBtn.addEventListener('click', () => logout());
}

async function loadAdminData(showRefreshToast = false) {
  if (showRefreshToast) {
    showToast('최신 정보 불러오는 중...', TOAST_DURATION_MS);
  }

  try {
    const res = await callApi({ action: 'getAdminData', password: adminPassword });
    if (res && res.status === 'success') {
      const doneTime = formatNowKorean();
      lastAdminRefreshedAt = doneTime;
      setLastRefreshedTimeText(doneTime);

      pendingStudents = Array.isArray(res.pendingStudents) ? res.pendingStudents : [];
      approvedStudents = Array.isArray(res.approvedStudents) ? res.approvedStudents : [];
      const validPendingSet = new Set(pendingStudents.map(s => String(s.username)));
      selectedPendingUsernames = new Set(
        Array.from(selectedPendingUsernames).filter(u => validPendingSet.has(u))
      );
      stickerTips = Array.isArray(res.stickerTips)
        ? res.stickerTips
            .map(t => ({
              text: String(t.text || '').trim(),
              delta: formatDeltaValue(t.delta)
            }))
            .filter(t => t.text)
        : [];
      goalCount = normalizeGoalValue(res.goalCount);
      rewards = res.rewards && typeof res.rewards === 'object' ? res.rewards : {};
      syncGoalSelectValue(goalCount);

      syncHubSummary();
      renderMilestoneInputs();
      renderTips();
      renderAll();

      if (showRefreshToast) {
        showToast(`최신 정보 반영 완료 (${doneTime})`, TOAST_DURATION_MS);
      }
      return true;
    } else if (res && res.status === 'unauthorized') {
      if (toast) toast.classList.add('hidden');
      logout(res.message || '관리자 인증이 필요합니다.', { skipConfirm: true });
      return false;
    } else {
      if (toast) toast.classList.add('hidden');
      alert((res && res.message) || '관리자 데이터를 불러오지 못했습니다.');
      return false;
    }
  } catch (err) {
    console.error(err);
    if (toast) toast.classList.add('hidden');
    alert(err.message || '관리자 데이터를 불러오는 중 오류가 발생했습니다.');
    return false;
  }
}

function formatDeltaValue(raw) {
  const str = String(raw || '').trim();
  if (/^[+-]?\d+$/.test(str)) {
    const num = Number(str);
    return num > 0 ? `+${num}` : String(num);
  }
  return str || '+1';
}

/* 스티커 상품 설정 (2. 스티커 관련 내부) */
function renderMilestoneInputs() {
  if (!rewardInputsContainer) return;
  const maxMilestone = Math.max(10, Math.ceil(goalCount / 10) * 10);
  rewardInputsContainer.innerHTML = '';

  for (let m = 10; m <= maxMilestone; m += 10) {
    const currentVal = rewards[String(m)] || '';
    const row = document.createElement('div');
    row.className = 'reward-input-row';
    row.innerHTML = `
      <span class="milestone-label">${m}개</span>
      <input
        type="text"
        data-milestone="${m}"
        value="${escapeHtml(currentVal)}"
        placeholder="${m}개 달성 시 받을 상품 입력"
        required
      />
    `;
    rewardInputsContainer.appendChild(row);
  }
}

async function handleGoalChangeImmediate() {
  if (!goalInput || isSavingGoal) return;
  const previousGoal = goalCount;
  const newGoal = normalizeGoalValue(goalInput.value);
  syncGoalSelectValue(newGoal);

  if (newGoal === previousGoal) return;

  isSavingGoal = true;
  goalInput.disabled = true;
  try {
    const ok = await saveAndSyncLatest({
      action: 'updateGoal',
      goalCount: newGoal
    }, `목표 스티커 개수가 ${newGoal}개로 저장되었습니다.`);
    if (!ok) {
      syncGoalSelectValue(previousGoal);
    }
  } finally {
    isSavingGoal = false;
    goalInput.disabled = false;
  }
}

if (goalInput) {
  goalInput.addEventListener('change', handleGoalChangeImmediate);
}

if (goalForm) {
  goalForm.addEventListener('submit', (e) => {
    e.preventDefault();
    handleGoalChangeImmediate();
  });
}

if (rewardsForm) {
  rewardsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const inputs = rewardInputsContainer.querySelectorAll('input[data-milestone]');
    const updatedRewards = {};

    inputs.forEach(input => {
      const m = input.getAttribute('data-milestone');
      const val = input.value.trim();
      if (m && val) {
        updatedRewards[m] = val;
      }
    });

    await saveAndSyncLatest({
      action: 'updateRewards',
      rewards: updatedRewards
    }, '보상 상품 설정이 저장되었습니다.');
  });
}

/* 스티커 TIP! 관리 (2. 스티커 관련 내부) */
function renderTips() {
  if (tipsCount) tipsCount.textContent = stickerTips.length;
  if (!tipsList) return;
  tipsList.innerHTML = '';

  if (stickerTips.length === 0) {
    tipsList.innerHTML = '<p class="empty-msg">등록된 TIP 항목이 없습니다. 위에서 새 TIP을 추가하세요.</p>';
    return;
  }

  stickerTips.forEach((tip, idx) => {
    const row = document.createElement('div');
    row.className = 'item-row';
    row.innerHTML = `
      <div class="tip-edit-row">
        <div class="tip-edit-inputs">
          <input
            type="text"
            class="tip-text-input"
            value="${escapeHtml(tip.text)}"
            onchange="updateTipDraft(${idx}, 'text', this.value)"
            placeholder="TIP 내용"
          />
          <input
            type="text"
            class="tip-delta-input"
            value="${escapeHtml(tip.delta)}"
            onchange="updateTipDraft(${idx}, 'delta', this.value)"
            placeholder="+1"
          />
        </div>
        <div class="action-group">
          <button type="button" class="btn-action btn-reject" onclick="deleteTipItem(${idx})">삭제</button>
        </div>
      </div>
    `;
    tipsList.appendChild(row);
  });
}

window.updateTipDraft = function(index, field, value) {
  if (!stickerTips[index]) return;
  if (field === 'text') {
    stickerTips[index].text = String(value || '');
  } else if (field === 'delta') {
    stickerTips[index].delta = formatDeltaValue(value);
  }
};

window.deleteTipItem = function(index) {
  stickerTips.splice(index, 1);
  renderTips();
  showToast('TIP 항목이 목록에서 제거되었습니다. 저장 버튼을 눌러 반영하세요.', TOAST_DURATION_MS);
};

if (addTipForm) {
  addTipForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = newTipText.value.trim();
    const delta = formatDeltaValue(newTipDelta.value);
    if (!text) return;

    stickerTips.push({ text, delta });
    newTipText.value = '';
    newTipDelta.value = '+1';
    renderTips();
    showToast('TIP이 추가되었습니다. "TIP 변경사항 저장"을 눌러 DB에 저장하세요.', TOAST_DURATION_MS);
  });
}

if (saveTipsBtn) {
  saveTipsBtn.addEventListener('click', async () => {
    const textInputs = tipsList.querySelectorAll('.tip-text-input');
    const deltaInputs = tipsList.querySelectorAll('.tip-delta-input');
    const preparedTips = [];

    for (let i = 0; i < textInputs.length; i++) {
      const tVal = textInputs[i].value.trim();
      const dVal = formatDeltaValue(deltaInputs[i] ? deltaInputs[i].value : '+1');
      if (tVal) {
        preparedTips.push({ text: tVal, delta: dVal });
      }
    }

    await saveAndSyncLatest({
      action: 'updateStickerTips',
      stickerTips: preparedTips
    }, '스티커 TIP이 저장되었습니다.');
  });
}

function getFilteredPendingStudents() {
  const query = pendingSearchQuery.trim().toLowerCase();
  if (!query) return pendingStudents;
  return pendingStudents.filter(s => {
    const nameMatch = String(s.name || '').toLowerCase().includes(query);
    const idMatch = String(s.username || '').toLowerCase().includes(query);
    return nameMatch || idMatch;
  });
}

function syncPendingSelectionUI(filteredStudents = getFilteredPendingStudents()) {
  const selectedCount = selectedPendingUsernames.size;

  if (pendingSelectedCount) {
    pendingSelectedCount.textContent = `선택 ${selectedCount}명`;
  }
  if (selectAllPendingBtn) {
    if (filteredStudents.length === 0) {
      selectAllPendingBtn.disabled = true;
      selectAllPendingBtn.textContent = '모두 선택';
    } else {
      selectAllPendingBtn.disabled = false;
      const allFilteredSelected = filteredStudents.every(s => selectedPendingUsernames.has(String(s.username)));
      selectAllPendingBtn.textContent = allFilteredSelected ? '선택 해제' : '모두 선택';
    }
  }
  const hasSelection = selectedCount > 0;
  if (approveSelectedPendingBtn) {
    approveSelectedPendingBtn.classList.toggle('hidden', !hasSelection);
  }
  if (rejectSelectedPendingBtn) {
    rejectSelectedPendingBtn.classList.toggle('hidden', !hasSelection);
  }
}

window.togglePendingStudentSelect = function(username, checked) {
  const key = String(username || '');
  if (!key) return;
  if (checked) {
    selectedPendingUsernames.add(key);
  } else {
    selectedPendingUsernames.delete(key);
  }
  renderPendingList();
};

if (pendingSearchInput) {
  pendingSearchInput.addEventListener('input', (e) => {
    pendingSearchQuery = e.target.value || '';
    renderPendingList();
  });
}

if (selectAllPendingBtn) {
  selectAllPendingBtn.addEventListener('click', () => {
    const filtered = getFilteredPendingStudents();
    if (filtered.length === 0) return;

    const allFilteredSelected = filtered.every(s => selectedPendingUsernames.has(String(s.username)));
    if (allFilteredSelected) {
      filtered.forEach(s => selectedPendingUsernames.delete(String(s.username)));
    } else {
      filtered.forEach(s => selectedPendingUsernames.add(String(s.username)));
    }
    renderPendingList();
  });
}

async function processSelectedPendingDecision(decision) {
  const targets = Array.from(selectedPendingUsernames);
  if (targets.length === 0) return;

  const isApprove = decision === 'APPROVE';
  const actionLabel = isApprove ? '승인' : '거절';
  const confirmed = confirm(`선택한 학생 ${targets.length}명을 일괄 ${actionLabel} 처리할까요?`);
  if (!confirmed) return;

  if (approveSelectedPendingBtn) approveSelectedPendingBtn.disabled = true;
  if (rejectSelectedPendingBtn) rejectSelectedPendingBtn.disabled = true;
  if (selectAllPendingBtn) selectAllPendingBtn.disabled = true;

  showLoadingScreen();
  try {
    let successCount = 0;
    for (const username of targets) {
      const res = await callApi({
        action: 'setStudentApproval',
        username,
        decision,
        password: adminPassword
      });

      if (!res || typeof res !== 'object') {
        throw new Error('응답 데이터를 읽을 수 없습니다.');
      }

      if (res.status === 'unauthorized') {
        logout(res.message || '인증이 만료되었습니다.', { skipConfirm: true });
        return;
      }

      if (res.status !== 'success') {
        alert(res.message || `${username} 계정의 ${actionLabel}에 실패했습니다.`);
        break;
      }

      successCount += 1;
      selectedPendingUsernames.delete(username);
    }

    await loadAdminData(false);
    if (successCount > 0) {
      showToast(
        isApprove
          ? `선택한 학생 ${successCount}명의 계정이 승인되었습니다.`
          : `선택한 학생 ${successCount}명의 계정이 거절되었습니다.`,
        TOAST_DURATION_MS
      );
    }
  } catch (err) {
    console.error(err);
    alert(err.message || `일괄 ${actionLabel} 중 오류가 발생했습니다.`);
  } finally {
    hideLoadingScreen();
    if (approveSelectedPendingBtn) approveSelectedPendingBtn.disabled = false;
    if (rejectSelectedPendingBtn) rejectSelectedPendingBtn.disabled = false;
    syncPendingSelectionUI();
  }
}

if (approveSelectedPendingBtn) {
  approveSelectedPendingBtn.addEventListener('click', () => {
    if (approveSelectedPendingBtn.disabled) return;
    processSelectedPendingDecision('APPROVE');
  });
}

if (rejectSelectedPendingBtn) {
  rejectSelectedPendingBtn.addEventListener('click', () => {
    if (rejectSelectedPendingBtn.disabled) return;
    processSelectedPendingDecision('REJECT');
  });
}

function renderPendingList() {
  if (!pendingList) return;
  const filtered = getFilteredPendingStudents();
  syncPendingSelectionUI(filtered);

  pendingList.innerHTML = '';
  if (pendingStudents.length === 0) {
    pendingList.innerHTML = '<p class="empty-msg">승인 대기 중인 학생 계정이 없습니다.</p>';
    return;
  }

  if (filtered.length === 0) {
    pendingList.innerHTML = '<p class="empty-msg">조회 조건에 일치하는 학생이 없습니다.</p>';
    return;
  }

  filtered.forEach(s => {
    const uname = String(s.username || '');
    const isChecked = selectedPendingUsernames.has(uname);
    const row = document.createElement('div');
    row.className = `item-row${isChecked ? ' is-checked' : ''}`;
    row.innerHTML = `
      <div class="item-meta">
        <div class="item-title-line">
          <label class="pending-check-label">
            <input
              type="checkbox"
              class="pending-checkbox"
              ${isChecked ? 'checked' : ''}
              onchange="togglePendingStudentSelect('${escapeJs(uname)}', this.checked)"
              aria-label="${escapeHtml(s.name)} 선택"
            />
            <span class="item-name">${escapeHtml(s.name)}</span>
          </label>
          <span class="item-id">@${escapeHtml(uname)}</span>
        </div>
        <span class="item-sub">신청일: ${escapeHtml(s.createdAt)}</span>
      </div>
      <div class="action-group">
        <button type="button" class="btn-action btn-approve" onclick="decideApproval('${escapeJs(uname)}', 'APPROVE')">승인</button>
        <button type="button" class="btn-action btn-reject" onclick="decideApproval('${escapeJs(uname)}', 'REJECT')">거절</button>
      </div>
    `;
    pendingList.appendChild(row);
  });
}

/* 1. 학생 관련 & 3. Danger Zone 렌더링 */
function renderAll() {
  if (pendingCount) pendingCount.textContent = pendingStudents.length;
  if (approvedCount) approvedCount.textContent = approvedStudents.length;

  renderPendingList();

  if (approvedList) {
    approvedList.innerHTML = '';
    if (approvedStudents.length === 0) {
      approvedList.innerHTML = '<p class="empty-msg">승인된 학생이 없습니다.</p>';
    } else {
      approvedStudents.forEach(s => {
        const achieved = Array.isArray(s.achievedRewards) ? s.achievedRewards : [];
        let rewardsHtml = '';

        if (achieved.length === 0) {
          rewardsHtml = '<span class="item-sub">아직 달성한 상품이 없습니다.</span>';
        } else {
          rewardsHtml = achieved.map(r => {
            const isUsed = String(r.status || '').toLowerCase() === 'used';
            const stateText = isUsed ? '사용됨' : '미사용';
            const nextStatus = isUsed ? 'OWNED' : 'USED';
            const btnText = isUsed ? '미사용으로 변경' : '사용 처리';
            const btnClass = isUsed ? 'btn-chip-unuse' : 'btn-chip-use';

            return `
              <div class="reward-chip ${isUsed ? 'is-used' : ''}">
                <span class="reward-chip-label">${Number(r.milestone)}개 · ${escapeHtml(r.rewardTitle)}</span>
                <span>[${stateText}]</span>
                <button
                  type="button"
                  class="btn-chip-toggle ${btnClass}"
                  onclick="toggleStudentRewardStatus('${escapeJs(s.username)}', '${escapeJs(s.name)}', ${Number(r.milestone)}, '${nextStatus}')"
                >${btnText}</button>
              </div>
            `;
          }).join('');
        }

        const row = document.createElement('div');
        row.className = 'item-row student-manage-row';
        row.innerHTML = `
          <div class="student-main-top">
            <div class="item-meta">
              <div class="item-title-line">
                <span class="item-name">${escapeHtml(s.name)}</span>
                <span class="item-id">@${escapeHtml(s.username)}</span>
                <span class="sticker-badge">${s.stickers} / ${goalCount}개</span>
              </div>
            </div>
            <div class="action-group">
              <button type="button" class="btn-action btn-minus" onclick="changeSticker('${escapeJs(s.username)}', -2)">-2 회수</button>
              <button type="button" class="btn-action btn-minus" onclick="changeSticker('${escapeJs(s.username)}', -1)">-1 회수</button>
              <button type="button" class="btn-action btn-plus" onclick="changeSticker('${escapeJs(s.username)}', 1)">+1 추가</button>
              <button type="button" class="btn-action btn-plus" onclick="changeSticker('${escapeJs(s.username)}', 2)">+2 추가</button>
            </div>
          </div>
          <div class="rewards-status-box">
            <div class="rewards-status-title">보유 / 달성 상품 현황</div>
            <div class="reward-chips-wrap">${rewardsHtml}</div>
          </div>
        `;
        approvedList.appendChild(row);
      });
    }
  }

  renderDangerStudentList();
}

function renderDangerStudentList() {
  if (!dangerStudentList) return;
  const combined = [...pendingStudents, ...approvedStudents];
  dangerStudentList.innerHTML = '';

  if (combined.length === 0) {
    dangerStudentList.innerHTML = '<p class="empty-msg">삭제할 학생 계정이 없습니다.</p>';
    return;
  }

  combined.forEach(s => {
    const row = document.createElement('div');
    row.className = 'item-row danger-row';
    row.innerHTML = `
      <div class="item-meta">
        <div class="item-title-line">
          <span class="item-name">${escapeHtml(s.name)}</span>
          <span class="item-id">@${escapeHtml(s.username)}</span>
          <span class="sticker-badge">스티커 ${Number(s.stickers) || 0}개</span>
        </div>
      </div>
      <div class="action-group">
        <button type="button" class="btn-danger-item" onclick="removeStudent('${escapeJs(s.username)}', '${escapeJs(s.name)}')">학생 삭제</button>
      </div>
    `;
    dangerStudentList.appendChild(row);
  });
}

window.decideApproval = async function(username, decision) {
  await saveAndSyncLatest({
    action: 'setStudentApproval',
    username,
    decision
  }, decision === 'APPROVE' ? '학생 계정이 승인되었습니다.' : '학생 계정이 거절되었습니다.');
};

window.changeSticker = async function(username, delta) {
  const defaultReason = delta < 0 ? '스티커 회수' : '칭찬 스티커 지급';
  const reason = (globalReason && globalReason.value.trim()) || defaultReason;
  await saveAndSyncLatest({
    action: 'updateSticker',
    username,
    delta,
    reason
  }, '스티커 변경사항이 반영되었습니다.');
};

window.toggleStudentRewardStatus = async function(username, name, milestone, targetStatus) {
  const actionLabel = targetStatus === 'USED' ? '사용 처리' : '미사용 상태로 변경';
  if (!confirm(`'${name}' 학생의 ${milestone}개 상품을 ${actionLabel}할까요?`)) return;

  await saveAndSyncLatest({
    action: 'adminSetRewardStatus',
    username,
    milestone,
    rewardStatus: targetStatus
  }, '상품 상태가 변경되었습니다.');
};

window.removeStudent = async function(username, name) {
  if (!confirm(`'${name}'(@${username}) 학생과 보유한 스티커·상품 내역을 완전히 삭제할까요?`)) return;
  await saveAndSyncLatest({
    action: 'deleteStudent',
    username
  }, '학생 데이터가 삭제되었습니다.');
};

if (deleteAllStudentsBtn) {
  deleteAllStudentsBtn.addEventListener('click', async () => {
    const totalCount = pendingStudents.length + approvedStudents.length;
    if (totalCount === 0) {
      alert('삭제할 학생이 없습니다.');
      return;
    }
    const firstConfirm = confirm(`정말로 모든 학생(${totalCount}명)과 보유 스티커, 상품, 기록을 모두 삭제할까요?`);
    if (!firstConfirm) return;

    const secondConfirm = confirm('이 작업은 되돌릴 수 없습니다. 전체 삭제를 진행합니다.');
    if (!secondConfirm) return;

    await saveAndSyncLatest({
      action: 'deleteAllStudents'
    }, '모든 학생 및 상품이 삭제되었습니다.');
  });
}

function showToast(msg, autoHideMs = TOAST_DURATION_MS) {
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.remove('hidden');

  toast.style.animation = 'none';
  void toast.offsetWidth;
  toast.style.animation = 'toastSlideUp 0.26s cubic-bezier(0.22, 1, 0.36, 1) forwards';

  clearTimeout(toast._timer);
  const duration = autoHideMs > 0 ? autoHideMs : TOAST_DURATION_MS;
  toast._timer = setTimeout(() => {
    toast.classList.add('hidden');
  }, duration);
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeJs(str) {
  return String(str).replace(/\\/g, '\\\\').replace(/'/g, "\\'");
}

/* 새로고침 시 1시간 이내 유효한 세션이면 자동 복원 */
(async function restoreSessionOnLoad() {
  const existingSession = readValidAdminSession();
  if (!existingSession) return;

  try {
    await enterDashboardWithPassword(existingSession.password, {
      isFreshLogin: false,
      presetExpiresAt: existingSession.expiresAt
    });
  } finally {
    hideLoadingScreen();
  }
})();
