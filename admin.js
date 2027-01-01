// ★ 배포한 Google Apps Script 웹 앱 URL을 입력하세요.
const GAS_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxP3PiboebyqRklmB47mRBmz6iDHx_MznplEakZybpEjY-AX6ZedthyU2Bsah4lOr-ATg/exec';
const API_TIMEOUT_MS = 20000;
const SESSION_DURATION_MS = 12 * 60 * 60 * 1000;
const AUTH_STORAGE_KEY = 'mymelody_admin_session_v2';
let sessionPersisted = false;
const CATEGORY_ORDER = ['students', 'activity', 'stickers', 'danger'];
const TOAST_DURATION_MS = 3000;
const GOAL_OPTIONS = [10, 20, 30, 40, 50, 60, 70, 80, 90, 100];
const HEADER_FADE_SCROLL_THRESHOLD = 48;
const HEADER_RESTORE_SCROLL_THRESHOLD = 8;
const MIN_STICKER_DELTA = -10;
const MAX_STICKER_DELTA = 10;
const DEFAULT_REASON_FALLBACK = ['발표 참여', '과제 제출', '도움 주기', '수업 태도 미흡'];
const CUSTOM_REASON_OPTION = '기타';
const IDLE_SCREENSAVER_MS = 60 * 1000; // 1분 무동작 화면 보호기
const SCREENSAVER_FADE_MS = 60 * 1000; // 1분 스르륵 전환
const MARQUEE_GAP_PX = 28;
const MARQUEE_SPEED_PX_PER_SEC = 42;

let adminToken = '';
let sessionExpiresAt = 0;
let activeCategory = null;
let isPendingSubView = false;
let pendingStudents = [];
let approvedStudents = [];
let selectedPendingUsernames = new Set();
let pendingSearchQuery = '';
let approvedSearchQuery = '';
let dangerSearchQuery = '';
let stickerTips = [];
let isTipsEditMode = false;
let tipsDraftSnapshot = null;
let isRewardsEditMode = false;
let rewardsDraftSnapshot = {};
let goalCount = 30;
let rewards = {};
let lastAdminRefreshedAt = '';
let countdownInterval = null;
let isSavingGoal = false;
let isBulkPendingRunning = false;
let marqueeResizeObserver = null;

// 1분 무동작 화면 보호기 상태
let idleTimerId = null;
let screensaverHideTimer = null;
let isScreensaverActive = false;

// 승인된 학생 개별 UI 상태
let openStickerDrawerUsername = null;
let historyModalUsername = null;
let isClosingHistoryModal = false;
let historyModalCloseTimer = null;
let rewardModalUsername = null;
let isClosingRewardModal = false;
let rewardModalCloseTimer = null;
let passwordRevealTarget = null;
let isPasswordRevealModalOpen = false;
let isClosingPasswordRevealModal = false;
let passwordRevealModalCloseTimer = null;
const stickerDraftByStudent = new Map();
const serverHistoryByStudent = new Map();

// 로그아웃 확인 팝업 상태
let isLogoutModalOpen = false;
let isClosingLogoutModal = false;
let logoutModalCloseTimer = null;
let pendingLogoutMessage = '';

// Danger Zone 관리자 비밀번호 재확인 팝업 상태
let isDangerPasswordModalOpen = false;
let isClosingDangerPasswordModal = false;
let dangerPasswordModalCloseTimer = null;
let pendingDangerAction = null;

// 학생 스티커 일괄 수정 상태
let isBatchStickerOpen = false;
let isBatchStickerRunning = false;
let selectedBatchUsernames = new Set();
let batchReason = '';
let batchCustomReason = '';
let batchDelta = 1;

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
let suppressDepthAnimOnce = false;
let scrollFadeRafId = null;

const loginSection = document.getElementById('loginSection');
const loadingOverlay = document.getElementById('loadingOverlay');
const loadingRandomImg = document.getElementById('loadingRandomImg');
const loadingDotsText = document.getElementById('loadingDotsText');
const screensaverOverlay = document.getElementById('screensaverOverlay');
const statusToastStack = document.getElementById('statusToastStack');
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
  pending: document.getElementById('panel-pending'),
  activity: document.getElementById('panel-activity'),
  stickers: document.getElementById('panel-stickers'),
  danger: document.getElementById('panel-danger')
};

const hubPendingSummary = document.getElementById('hubPendingSummary');
const hubApprovedSummary = document.getElementById('hubApprovedSummary');
const hubTipsSummary = document.getElementById('hubTipsSummary');
const hubGoalSummary = document.getElementById('hubGoalSummary');

const adminLastRefreshedWrap = document.getElementById('adminLastRefreshedWrap');
const adminLastRefreshedTime = document.getElementById('adminLastRefreshedTime');
const goalForm = document.getElementById('goalForm');
const goalInput = document.getElementById('goalInput');
const rewardsForm = document.getElementById('rewardsForm');
const rewardInputsContainer = document.getElementById('rewardInputsContainer');

const tipsCount = document.getElementById('tipsCount');
const saveTipsBtn = document.getElementById('saveTipsBtn');
const addTipForm = document.getElementById('addTipForm');
const newTipText = document.getElementById('newTipText');
const newTipMinusBtn = document.getElementById('newTipMinusBtn');
const newTipDelta = document.getElementById('newTipDelta');
const newTipPlusBtn = document.getElementById('newTipPlusBtn');
const tipsList = document.getElementById('tipsList');

const pendingEntryCardBtn = document.getElementById('pendingEntryCardBtn');
const pendingCount = document.getElementById('pendingCount');
const pendingDetailCount = document.getElementById('pendingDetailCount');
const approvedCount = document.getElementById('approvedCount');
const pendingSearchInput = document.getElementById('pendingSearchInput');
const approvedSearchInput = document.getElementById('approvedSearchInput');
const selectAllPendingBtn = document.getElementById('selectAllPendingBtn');
const approveSelectedPendingBtn = document.getElementById('approveSelectedPendingBtn');
const rejectSelectedPendingBtn = document.getElementById('rejectSelectedPendingBtn');
const pendingSelectedCount = document.getElementById('pendingSelectedCount');
const pendingList = document.getElementById('pendingList');
const approvedList = document.getElementById('approvedList');

const toggleBatchStickerBtn = document.getElementById('toggleBatchStickerBtn');
const batchStickerPanel = document.getElementById('batchStickerPanel');
const batchSelectedSummary = document.getElementById('batchSelectedSummary');
const batchSelectAllBtn = document.getElementById('batchSelectAllBtn');
const batchReasonSelect = document.getElementById('batchReasonSelect');
const batchCustomReasonInput = document.getElementById('batchCustomReasonInput');
const batchDeltaMinusBtn = document.getElementById('batchDeltaMinusBtn');
const batchDeltaValueText = document.getElementById('batchDeltaValueText');
const batchDeltaPlusBtn = document.getElementById('batchDeltaPlusBtn');
const applyBatchStickerBtn = document.getElementById('applyBatchStickerBtn');

const dangerSearchInput = document.getElementById('dangerSearchInput');
const dangerStudentList = document.getElementById('dangerStudentList');
const deleteAllStudentsBtn = document.getElementById('deleteAllStudentsBtn');

const logoutModalBackdrop = document.getElementById('logoutModalBackdrop');
const closeLogoutModalBtn = document.getElementById('closeLogoutModalBtn');
const cancelLogoutModalBtn = document.getElementById('cancelLogoutModalBtn');
const confirmLogoutModalBtn = document.getElementById('confirmLogoutModalBtn');

const dangerPasswordModalBackdrop = document.getElementById('dangerPasswordModalBackdrop');
const dangerPasswordModalSubtitle = document.getElementById('dangerPasswordModalSubtitle');
const dangerPasswordPromptText = document.getElementById('dangerPasswordPromptText');
const dangerPasswordForm = document.getElementById('dangerPasswordForm');
const dangerConfirmPasswordInput = document.getElementById('dangerConfirmPasswordInput');
const closeDangerPasswordModalBtn = document.getElementById('closeDangerPasswordModalBtn');
const cancelDangerPasswordModalBtn = document.getElementById('cancelDangerPasswordModalBtn');

const historyModalBackdrop = document.getElementById('historyModalBackdrop');
const historyModalTitle = document.getElementById('historyModalTitle');
const historyModalSubtitle = document.getElementById('historyModalSubtitle');
const historyModalBody = document.getElementById('historyModalBody');
const closeHistoryModalBtn = document.getElementById('closeHistoryModalBtn');

const rewardModalBackdrop = document.getElementById('rewardModalBackdrop');
const rewardModalTitle = document.getElementById('rewardModalTitle');
const rewardModalSubtitle = document.getElementById('rewardModalSubtitle');
const rewardModalBody = document.getElementById('rewardModalBody');
const closeRewardModalBtn = document.getElementById('closeRewardModalBtn');

const toast = document.getElementById('toast');

async function recheckAdmin(confirmPassword, username) {
  const token = adminToken;
  try {
    const res = await callApi({action:username ? 'readStudentPassword' : 'confirmAdmin',token,confirmPassword,username});
    if (!token || token !== adminToken) return null;
    if (res.status === 'unauthorized') logout(res.message,{skipConfirm:true});
    else if (res.status === 'success') return res;
    else showToast(res.message || '인증에 실패했습니다.');
  } catch (err) { showToast(err.message); }
  return null;
}

function setPasswordLookupBusy(busy) {
  const form = document.getElementById('studentPasswordVerifyForm');
  const submit = form.querySelector('button[type="submit"]');
  submit.disabled = busy;
  submit.textContent = busy ? '조회 중...' : '비밀번호 확인';
  document.getElementById('studentPasswordAdminInput').readOnly = busy;
}

function setPasswordResultVisible(visible) {
  const form = document.getElementById('studentPasswordVerifyForm');
  const input = document.getElementById('studentPasswordAdminInput');
  const cancel = document.getElementById('cancelStudentPasswordModalBtn');
  const subtitle = document.getElementById('studentPasswordModalSubtitle');
  input.value = '';
  input.disabled = visible;
  form.querySelector('.sticker-field-group').classList.toggle('hidden', visible);
  form.querySelector('button[type="submit"]').classList.toggle('hidden', visible);
  subtitle.classList.toggle('hidden', visible);
  document.getElementById('studentPasswordResultBox').classList.toggle('hidden', !visible);
  cancel.textContent = visible ? '닫기' : '취소';
  if (visible) cancel.focus();
}

function ensureStudentPasswordModal() {
  let backdrop = document.getElementById('studentPasswordModalBackdrop');
  if (backdrop) return backdrop;

  backdrop = document.createElement('div');
  backdrop.id = 'studentPasswordModalBackdrop';
  backdrop.className = 'modal-backdrop hidden';
  backdrop.setAttribute('role', 'dialog');
  backdrop.setAttribute('aria-modal', 'true');
  backdrop.setAttribute('aria-labelledby', 'studentPasswordModalTitle');

  backdrop.innerHTML = `
    <div class="modal-card">
      <div class="modal-header">
        <div>
          <h3 id="studentPasswordModalTitle" class="marquee-viewport" data-marquee="true">
            <span class="marquee-track">
              <span class="marquee-text">학생 비밀번호 확인</span>
              <span class="marquee-text marquee-clone" aria-hidden="true"></span>
            </span>
          </h3>
          <p id="studentPasswordModalSubtitle" class="modal-subtitle marquee-viewport" data-marquee="true">
            <span class="marquee-track">
              <span class="marquee-text">관리자 비밀번호를 입력하세요.</span>
              <span class="marquee-text marquee-clone" aria-hidden="true"></span>
            </span>
          </p>
        </div>
      </div>
      <div id="studentPasswordModalBody" class="modal-body">
        <form id="studentPasswordVerifyForm">
          <div class="sticker-field-group">
            <label class="sticker-field-label" for="studentPasswordAdminInput">관리자 비밀번호</label>
            <input
              type="password"
              id="studentPasswordAdminInput"
              autocomplete="current-password"
              placeholder="관리자 비밀번호 입력"
              required
            />
          </div>
          <div id="studentPasswordResultBox" class="hidden">
          <p id="studentPasswordResultLabel"></p>
          <div id="studentPasswordResultValue"></div>
        </div>
          <div class="action-group">
            <button type="submit" class="btn-primary btn-sm" aria-live="polite">비밀번호 확인</button>
            <button type="button" id="cancelStudentPasswordModalBtn" class="btn-action btn-reject">취소</button>
          </div>
        </form>
      </div>
    </div>
  `;

  document.body.appendChild(backdrop);

  const closeBtn = document.getElementById('closeStudentPasswordModalBtn');
  const cancelBtn = document.getElementById('cancelStudentPasswordModalBtn');
  const formEl = document.getElementById('studentPasswordVerifyForm');

  if (closeBtn) {
    closeBtn.addEventListener('click', () => closeStudentPasswordModal(false, true));
  }
  if (cancelBtn) {
    cancelBtn.addEventListener('click', () => closeStudentPasswordModal(false, true));
  }
  backdrop.addEventListener('click', (e) => {
    if (e.target === backdrop) {
      closeStudentPasswordModal(false, true);
    }
  });

  if (formEl) {
    formEl.addEventListener('submit', async (e) => {
      e.preventDefault();
      const inputEl = document.getElementById('studentPasswordAdminInput');
      const resultLabel = document.getElementById('studentPasswordResultLabel');
      const resultValue = document.getElementById('studentPasswordResultValue');

      const enteredPw = inputEl ? inputEl.value : '';
      if (!enteredPw) {
        showToast('관리자 비밀번호를 입력해주세요.', TOAST_DURATION_MS);
        if (inputEl) inputEl.focus();
        return;
      }

      const target = passwordRevealTarget;
      if (!target || inputEl.readOnly || inputEl.disabled || isClosingPasswordRevealModal) return;
      setPasswordLookupBusy(true);
      const result = await recheckAdmin(enteredPw, target.username);
      if (target !== passwordRevealTarget || isClosingPasswordRevealModal) return;
      if (!result) {
        setPasswordLookupBusy(false);
        inputEl.focus();
        inputEl.select();
        return;
      }
      const student = target
        ? approvedStudents.find(s => String(s.username) === String(target.username)) || target
        : null;
      const displayName = (student && (student.name || student.username)) || '';
      const uname = (student && student.username) || '';
      const pwVal = result.value;

      if (resultLabel) {
        resultLabel.textContent = `${displayName} (@${uname}) 학생 비밀번호`;
      }
      if (resultValue) {
        resultValue.textContent = pwVal || '등록된 비밀번호 정보가 없습니다.';
      }
      setPasswordResultVisible(true);
      requestAnimationFrame(updateAllMarquees);
    });
  }

  return backdrop;
}

function openStudentPasswordModal(username, displayName) {
  const uname = String(username || '');
  if (!uname) return;
  const backdrop = ensureStudentPasswordModal();

  clearTimeout(passwordRevealModalCloseTimer);
  passwordRevealModalCloseTimer = null;
  isClosingPasswordRevealModal = false;
  isPasswordRevealModalOpen = true;
  passwordRevealTarget = {
    username: uname,
    name: displayName || uname
  };

  const titleEl = document.getElementById('studentPasswordModalTitle');
  const subtitleEl = document.getElementById('studentPasswordModalSubtitle');
  const inputEl = document.getElementById('studentPasswordAdminInput');
  const resultLabel = document.getElementById('studentPasswordResultLabel');
  const resultValue = document.getElementById('studentPasswordResultValue');

  if (titleEl) {
    setMarqueeText(titleEl, `${displayName || uname} 비밀번호 조회`);
  }
  if (subtitleEl) {
    setMarqueeText(subtitleEl, `@${uname} · 관리자 비밀번호를 입력하면 학생 비밀번호가 표시됩니다.`);
  }
  setPasswordLookupBusy(false);
  setPasswordResultVisible(false);
  if (resultLabel) resultLabel.textContent = '';
  if (resultValue) resultValue.textContent = '';

  backdrop.classList.remove('hidden', 'is-closing');
  void backdrop.offsetWidth;
  pushModalHistoryState('student-password');
  requestAnimationFrame(updateAllMarquees);

  setTimeout(() => {
    if (inputEl) inputEl.focus();
  }, 60);
}

function closeStudentPasswordModal(immediate = false, syncHistory = true) {
  const backdrop = document.getElementById('studentPasswordModalBackdrop');
  if (!backdrop) {
    isPasswordRevealModalOpen = false;
    isClosingPasswordRevealModal = false;
    passwordRevealTarget = null;
    return;
  }

  clearTimeout(passwordRevealModalCloseTimer);
  passwordRevealModalCloseTimer = null;
  const resultValue = document.getElementById('studentPasswordResultValue');
  if (resultValue) resultValue.textContent = '';

  if (immediate) {
    isPasswordRevealModalOpen = false;
    isClosingPasswordRevealModal = false;
    passwordRevealTarget = null;
    const inputEl = document.getElementById('studentPasswordAdminInput');
    const resultBox = document.getElementById('studentPasswordResultBox');
    if (inputEl) inputEl.value = '';
    if (resultBox) resultBox.classList.add('hidden');
    backdrop.classList.remove('is-closing');
    backdrop.classList.add('hidden');
    if (syncHistory) syncModalHistoryBack('student-password');
    return;
  }

  if (!isPasswordRevealModalOpen || isClosingPasswordRevealModal) return;
  isClosingPasswordRevealModal = true;
  backdrop.classList.add('is-closing');
  passwordRevealModalCloseTimer = setTimeout(() => {
    isPasswordRevealModalOpen = false;
    isClosingPasswordRevealModal = false;
    passwordRevealTarget = null;
    const inputEl = document.getElementById('studentPasswordAdminInput');
    const resultBox = document.getElementById('studentPasswordResultBox');
    if (inputEl) inputEl.value = '';
    if (resultBox) resultBox.classList.add('hidden');
    backdrop.classList.remove('is-closing');
    backdrop.classList.add('hidden');
    passwordRevealModalCloseTimer = null;
    if (syncHistory) syncModalHistoryBack('student-password');
  }, 240);
}

window.openStudentPasswordModal = openStudentPasswordModal;

function getTipDirectionSign(rawDelta) {
  const s = String(rawDelta || '').trim();
  if (s.startsWith('-')) return -1;
  if (s.startsWith('+')) return 1;
  const num = Number(s);
  if (Number.isFinite(num) && num < 0) return -1;
  return 1;
}

function getTipsEarnAndRevokeCounts() {
  let earnCount = 0;
  let revokeCount = 0;

  (Array.isArray(stickerTips) ? stickerTips : []).forEach((tip) => {
    if (!tip || tip.isDeleted) return;
    const rawDelta = String(tip.delta || '').trim();
    const numericVal = Number(rawDelta);

    if (rawDelta.startsWith('+') || (Number.isFinite(numericVal) && numericVal > 0)) {
      earnCount += 1;
    } else if (rawDelta.startsWith('-') || (Number.isFinite(numericVal) && numericVal < 0)) {
      revokeCount += 1;
    }
  });

  return { earnCount, revokeCount };
}

function updateTipsCountDisplay() {
  if (!tipsCount) return;
  const { earnCount, revokeCount } = getTipsEarnAndRevokeCounts();
  setCounterText(tipsCount, `획득 항목 ${earnCount}개 / 회수 항목 ${revokeCount}개`);
}

function createPencilIconSvg() {
  return `
    <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
    </svg>
  `;
}

function cloneTipsSnapshot(list) {
  return (Array.isArray(list) ? list : []).map(t => ({
    text: String(t && t.text || ''),
    delta: formatDeltaValue(t && t.delta),
    isEditing: Boolean(t && t.isEditing),
    isUnsaved: Boolean(t && t.isUnsaved),
    isDeleted: Boolean(t && t.isDeleted)
  }));
}

function setTipsEditModeActive(active) {
  isTipsEditMode = Boolean(active);
  if (isTipsEditMode) {
    tipsDraftSnapshot = cloneTipsSnapshot(stickerTips);
    stickerTips = stickerTips.map(t => ({
      ...t,
      isEditing: !t.isDeleted
    }));
  } else {
    if (Array.isArray(tipsDraftSnapshot)) {
      stickerTips = cloneTipsSnapshot(tipsDraftSnapshot).map(t => ({
        ...t,
        isEditing: false
      }));
    } else {
      stickerTips = stickerTips.map(t => ({
        ...t,
        isEditing: false
      }));
    }
    tipsDraftSnapshot = null;
  }
  renderTips();
}

function ensureTipsCardPencilButton() {
  if (!tipsList) return null;
  const card = tipsList.closest('.panel-card');
  if (!card) return null;
  const heading = card.querySelector('h3');
  if (!heading) return null;

  let headerRow = card.querySelector('.panel-card-header-row');
  if (!headerRow) {
    headerRow = document.createElement('div');
    headerRow.className = 'panel-card-header-row';
    heading.parentNode.insertBefore(headerRow, heading);
    headerRow.appendChild(heading);
  }

  let pencilBtn = document.getElementById('toggleTipsEditBtn');
  if (!pencilBtn) {
    pencilBtn = document.createElement('button');
    pencilBtn.type = 'button';
    pencilBtn.id = 'toggleTipsEditBtn';
    pencilBtn.className = 'btn-edit-pencil';
    pencilBtn.addEventListener('click', () => {
      setTipsEditModeActive(!isTipsEditMode);
    });
    headerRow.appendChild(pencilBtn);
  }

  pencilBtn.classList.toggle('is-active', isTipsEditMode);
  pencilBtn.setAttribute('aria-label', isTipsEditMode ? '스티커 TIP 수정 취소' : '스티커 TIP 수정');
  pencilBtn.innerHTML = isTipsEditMode
    ? `${createPencilIconSvg()}<span>수정 취소</span>`
    : `${createPencilIconSvg()}<span>수정</span>`;
  return pencilBtn;
}

function ensureRewardsCardPencilButton() {
  if (!rewardsForm) return null;
  const card = rewardsForm.closest('.panel-card');
  if (!card) return null;
  const heading = card.querySelector('h3');
  if (!heading) return null;

  let headerRow = card.querySelector('.panel-card-header-row');
  if (!headerRow) {
    headerRow = document.createElement('div');
    headerRow.className = 'panel-card-header-row';
    heading.parentNode.insertBefore(headerRow, heading);
    headerRow.appendChild(heading);
  }

  let pencilBtn = document.getElementById('toggleRewardsEditBtn');
  if (!pencilBtn) {
    pencilBtn = document.createElement('button');
    pencilBtn.type = 'button';
    pencilBtn.id = 'toggleRewardsEditBtn';
    pencilBtn.className = 'btn-edit-pencil';
    pencilBtn.addEventListener('click', () => {
      if (!isRewardsEditMode) {
        rewardsDraftSnapshot = { ...(rewards || {}) };
        isRewardsEditMode = true;
      } else {
        rewardsDraftSnapshot = {};
        isRewardsEditMode = false;
      }
      renderMilestoneInputs();
    });
    headerRow.appendChild(pencilBtn);
  }

  pencilBtn.classList.toggle('is-active', isRewardsEditMode);
  pencilBtn.setAttribute('aria-label', isRewardsEditMode ? '보상 상품 수정 닫기' : '보상 상품 수정');
  pencilBtn.innerHTML = isRewardsEditMode
    ? `${createPencilIconSvg()}<span>수정 취소</span>`
    : `${createPencilIconSvg()}<span>수정</span>`;
  return pencilBtn;
}

function ensureTipsAddBoxStructure() {
  if (!addTipForm) return;
  if (!addTipForm.parentElement || !addTipForm.parentElement.classList.contains('tip-add-box')) {
    const addBox = document.createElement('div');
    addBox.className = 'tip-add-box';

    const boxHeader = document.createElement('div');
    boxHeader.className = 'tip-add-box-header';
    boxHeader.innerHTML = `
      <span class="tip-add-badge">새 TIP 추가</span>
      <span class="tip-add-caption">기존 등록된 TIP과 구분된 새 항목 입력란</span>
    `;

    addTipForm.parentNode.insertBefore(addBox, addTipForm);
    addBox.appendChild(boxHeader);
    addBox.appendChild(addTipForm);
  }

  const addBoxEl = addTipForm.parentElement;
  if (addBoxEl && addBoxEl.classList.contains('tip-add-box')) {
    addBoxEl.classList.toggle('hidden', !isTipsEditMode);
  }

  if (tipsList && tipsList.parentElement && !tipsList.parentElement.querySelector('.tip-registered-divider')) {
    const divider = document.createElement('div');
    divider.className = 'tip-registered-divider';
    divider.textContent = '등록된 스티커 TIP 목록';
    tipsList.parentNode.insertBefore(divider, tipsList);
  }

  if (saveTipsBtn) {
    saveTipsBtn.classList.toggle('hidden', !isTipsEditMode);
  }
}

/* PWA Service Worker 등록 */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('sw.js').catch((err) => {
      console.warn('서비스 워커 등록 실패:', err);
    });
  });
}

/* 통합 마퀴 효과 갱신 (#adminLastRefreshedWrap 기준 동일 동작 + 리렌더링/리사이즈 연속성 보완) */
function hashMarqueeSeed(str) {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

// 학생 카드를 다시 만들 때에도 같은 학생의 이전 숫자와 비교한다.
const lastCounterValues = new Map();
const approvedRows = new Map();

function setCounterText(el, value, key = '') {
  if (!el) return;
  const text = String(value);
  const old = key ? lastCounterValues.get(key) : el.textContent;
  if (key) lastCounterValues.set(key, text);
  if (old === text && el.textContent === text) return;
  if (!old || old === text || !el.replaceChildren || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
    el.textContent = text;
    return;
  }
  const digits = /[+-]?\d+/g;
  const previous = old.match(digits) || [];
  const fragment = document.createDocumentFragment();
  let offset = 0;
  let index = 0;
  for (const match of text.matchAll(digits)) {
    const before = previous[index++];
    const next = match[0];
    fragment.append(text.slice(offset, match.index));
    if (before !== undefined && before !== next) {
      const number = document.createElement('span');
      number.className = 'flip-number';
      number.dataset.before = before;
      const face = document.createElement('span');
      face.textContent = next;
      number.append(face);
      fragment.append(number);
    } else fragment.append(next);
    offset = match.index + next.length;
  }
  fragment.append(text.slice(offset));
  el.replaceChildren(fragment);
}

function flipField(el) {
  if (!el?.animate || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  el.animate([{transform:'perspective(320px) rotateX(-65deg)', opacity:.55},
              {transform:'perspective(320px) rotateX(0deg)', opacity:1}],
             {duration:220,easing:'ease-out'});
}

function setMarqueeText(wrapEl, textVal) {
  if (!wrapEl) return;
  const mainSpan = wrapEl.querySelector('.marquee-text:not(.marquee-clone)');
  const cloneSpan = wrapEl.querySelector('.marquee-clone');
  const safeText = String(textVal ?? '');
  if (mainSpan) {
    if (['hubGoalSummary','rewardModalSubtitle','historyModalSubtitle','adminLastRefreshedWrap'].includes(wrapEl.id)) {
      setCounterText(mainSpan, safeText);
    } else mainSpan.textContent = safeText;
  } else if (!wrapEl.querySelector('.marquee-track')) {
    wrapEl.textContent = safeText;
  }
  if (cloneSpan) cloneSpan.textContent = safeText;
  wrapEl.dataset.marqueeText = safeText;
  requestAnimationFrame(() => updateMarqueeViewport(wrapEl));
}

function updateMarqueeViewport(wrapEl) {
  if (!wrapEl) return;
  const track = wrapEl.querySelector('.marquee-track');
  const mainSpan = wrapEl.querySelector('.marquee-text:not(.marquee-clone)');
  const cloneSpan = wrapEl.querySelector('.marquee-clone');
  if (!track || !mainSpan) return;

  const currentText = String(wrapEl.dataset.marqueeText ?? mainSpan.textContent ?? '');
  if (cloneSpan && cloneSpan.textContent !== currentText) {
    cloneSpan.textContent = currentText;
  }

  if (dashboardSection && dashboardSection.classList.contains('hidden')) {
    wrapEl.classList.remove('is-marquee');
    return;
  }

  const rect = wrapEl.getBoundingClientRect();
  const viewportWidth = rect.width || wrapEl.clientWidth;
  const textWidth = mainSpan.scrollWidth;

  if (viewportWidth <= 0 || textWidth <= 0) {
    return;
  }

  if (textWidth > viewportWidth + 2) {
    const distance = textWidth + MARQUEE_GAP_PX;
    const durationSec = Math.max(4.5, Math.min(24, distance / MARQUEE_SPEED_PX_PER_SEC));
    const seed = hashMarqueeSeed(currentText);
    const phaseOffsetSec = -((seed % 1000) / 1000) * durationSec;

    const prevDistance = track.style.getPropertyValue('--marquee-distance');
    const prevDuration = track.style.getPropertyValue('--marquee-duration');
    const nextDistance = `${distance}px`;
    const nextDuration = `${durationSec.toFixed(2)}s`;

    track.style.setProperty('--marquee-distance', nextDistance);
    track.style.setProperty('--marquee-duration', nextDuration);
    track.style.setProperty('--marquee-delay', `${phaseOffsetSec.toFixed(2)}s`);

    if (!wrapEl.classList.contains('is-marquee') || prevDistance !== nextDistance || prevDuration !== nextDuration) {
      wrapEl.classList.remove('is-marquee');
      void track.offsetWidth;
      wrapEl.classList.add('is-marquee');
    }
  } else {
    wrapEl.classList.remove('is-marquee');
    track.style.removeProperty('--marquee-distance');
    track.style.removeProperty('--marquee-duration');
    track.style.removeProperty('--marquee-delay');
  }
}

function observeAllMarquees() {
  if (typeof ResizeObserver === 'undefined') return;
  if (!marqueeResizeObserver) {
    marqueeResizeObserver = new ResizeObserver((entries) => {
      entries.forEach((entry) => {
        if (entry.target && entry.target.classList.contains('marquee-viewport')) {
          updateMarqueeViewport(entry.target);
        }
      });
    });
  }
  document.querySelectorAll('.marquee-viewport').forEach((el) => {
    marqueeResizeObserver.observe(el);
  });
}

function updateAllMarquees() {
  observeAllMarquees();
  document.querySelectorAll('.marquee-viewport').forEach((wrapEl) => {
    updateMarqueeViewport(wrapEl);
  });
}

/* 1분 무동작 화면 보호기 제어 (1분 스르륵 전환) */
function showScreensaver() {
  if (!adminToken || !dashboardSection || dashboardSection.classList.contains('hidden')) return;
  if (isScreensaverActive || !screensaverOverlay) return;
  clearTimeout(screensaverHideTimer);
  screensaverHideTimer = null;
  isScreensaverActive = true;
  screensaverOverlay.style.transition = `opacity ${SCREENSAVER_FADE_MS}ms ease, background-color ${SCREENSAVER_FADE_MS}ms ease`;
  screensaverOverlay.classList.remove('hidden');
  void screensaverOverlay.offsetWidth;
  screensaverOverlay.classList.add('is-visible');
}

function hideScreensaver(immediate = false) {
  if (!screensaverOverlay) {
    isScreensaverActive = false;
    return;
  }
  clearTimeout(screensaverHideTimer);
  screensaverHideTimer = null;

  if (!isScreensaverActive && screensaverOverlay.classList.contains('hidden')) return;
  isScreensaverActive = false;
  screensaverOverlay.style.transition = 'opacity 0.6s ease, background-color 0.6s ease';
  screensaverOverlay.classList.remove('is-visible');

  if (immediate) {
    screensaverOverlay.classList.add('hidden');
    return;
  }

  screensaverHideTimer = setTimeout(() => {
    if (!isScreensaverActive) {
      screensaverOverlay.classList.add('hidden');
    }
    screensaverHideTimer = null;
  }, 600);
}

function scheduleIdleScreensaver() {
  clearTimeout(idleTimerId);
  idleTimerId = null;
  if (!adminToken || !dashboardSection || dashboardSection.classList.contains('hidden')) return;
  idleTimerId = setTimeout(showScreensaver, IDLE_SCREENSAVER_MS);
}

window.addEventListener('mousemove', () => {
  if (isScreensaverActive) {
    hideScreensaver(false);
  }
  scheduleIdleScreensaver();
}, { passive: true });

/* 팝업 열기 / 닫기 & 브라우저 뒤로가기 연동 */
function pushModalHistoryState(modalName) {
  if (isHandlingPopState) return;
  try {
    window.history.pushState(
      { adminModal: modalName, adminDepth: activeCategory ? 'detail' : 'hub', category: activeCategory, pendingSub: isPendingSubView },
      '',
      `#modal-${modalName}`
    );
  } catch (err) {
    console.warn('모달 히스토리 pushState 실패:', err);
  }
}

function syncModalHistoryBack(modalName) {
  if (isHandlingPopState) return;
  if (window.history.state && window.history.state.adminModal === modalName) {
    suppressDepthAnimOnce = true;
    isHandlingPopState = true;
    window.history.back();
    setTimeout(() => {
      isHandlingPopState = false;
      suppressDepthAnimOnce = false;
    }, 80);
  }
}

function hasAnyOpenModal() {
  const historyOpen = historyModalBackdrop && !historyModalBackdrop.classList.contains('hidden') && !isClosingHistoryModal;
  const rewardOpen = rewardModalBackdrop && !rewardModalBackdrop.classList.contains('hidden') && !isClosingRewardModal;
  const logoutOpen = isLogoutModalOpen && !isClosingLogoutModal;
  const dangerPwOpen = isDangerPasswordModalOpen && !isClosingDangerPasswordModal;
  const studentPwOpen = isPasswordRevealModalOpen && !isClosingPasswordRevealModal;
  return Boolean(openStickerDrawerUsername || historyOpen || rewardOpen || logoutOpen || dangerPwOpen || studentPwOpen);
}

function closeTopModalFromBackButton() {
  if (openStickerDrawerUsername) { closeStickerModal(false, false); return true; }
  if (isPasswordRevealModalOpen && !isClosingPasswordRevealModal) {
    closeStudentPasswordModal(false, false);
    return true;
  }
  if (isDangerPasswordModalOpen && !isClosingDangerPasswordModal) {
    closeDangerPasswordModal(false, false);
    return true;
  }
  if (isLogoutModalOpen && !isClosingLogoutModal) {
    closeLogoutModal(false, false);
    return true;
  }
  if (rewardModalBackdrop && !rewardModalBackdrop.classList.contains('hidden') && !isClosingRewardModal) {
    closeRewardModal(false, false);
    return true;
  }
  if (historyModalBackdrop && !historyModalBackdrop.classList.contains('hidden') && !isClosingHistoryModal) {
    closeHistoryModal(false, false);
    return true;
  }
  return false;
}

/* 로그아웃 확인 팝업 제어 */
function openLogoutModal(msg = '') {
  if (!logoutModalBackdrop) {
    logout(msg, { skipConfirm: true });
    return;
  }
  clearTimeout(logoutModalCloseTimer);
  logoutModalCloseTimer = null;
  isClosingLogoutModal = false;
  isLogoutModalOpen = true;
  pendingLogoutMessage = msg || '';

  logoutModalBackdrop.classList.remove('hidden', 'is-closing');
  void logoutModalBackdrop.offsetWidth;
  pushModalHistoryState('logout');
  requestAnimationFrame(updateAllMarquees);
}

function closeLogoutModal(immediate = false, syncHistory = true) {
  if (!logoutModalBackdrop) {
    isLogoutModalOpen = false;
    isClosingLogoutModal = false;
    return;
  }
  clearTimeout(logoutModalCloseTimer);
  logoutModalCloseTimer = null;

  if (immediate) {
    isLogoutModalOpen = false;
    isClosingLogoutModal = false;
    logoutModalBackdrop.classList.remove('is-closing');
    logoutModalBackdrop.classList.add('hidden');
    if (syncHistory) syncModalHistoryBack('logout');
    return;
  }

  if (!isLogoutModalOpen || isClosingLogoutModal) return;
  isClosingLogoutModal = true;
  logoutModalBackdrop.classList.add('is-closing');
  logoutModalCloseTimer = setTimeout(() => {
    isLogoutModalOpen = false;
    isClosingLogoutModal = false;
    logoutModalBackdrop.classList.remove('is-closing');
    logoutModalBackdrop.classList.add('hidden');
    logoutModalCloseTimer = null;
    if (syncHistory) syncModalHistoryBack('logout');
  }, 240);
}

if (closeLogoutModalBtn) {
  closeLogoutModalBtn.addEventListener('click', () => closeLogoutModal(false, true));
}
if (cancelLogoutModalBtn) {
  cancelLogoutModalBtn.addEventListener('click', () => closeLogoutModal(false, true));
}
if (logoutModalBackdrop) {
  logoutModalBackdrop.addEventListener('click', (e) => {
    if (e.target === logoutModalBackdrop) {
      closeLogoutModal(false, true);
    }
  });
}
if (confirmLogoutModalBtn) {
  confirmLogoutModalBtn.addEventListener('click', () => {
    const msg = pendingLogoutMessage;
    pendingLogoutMessage = '';
    closeLogoutModal(true, false);
    logout(msg, { skipConfirm: true });
  });
}

/* Danger Zone 관리자 비밀번호 재확인 팝업 제어 */
function openDangerPasswordModal(actionSpec) {
  if (!dangerPasswordModalBackdrop) return;
  if (Array.from(pendingRewards.values()).some(job => actionSpec.type === 'all' || job.payload.username === actionSpec.username)) {
    showToast('해당 학생의 상품 처리가 끝난 뒤 다시 시도해 주세요.');
    return;
  }
  if (isBatchStickerRunning || (actionSpec.type === 'all' ? pendingStickerCounts.size : pendingStickerCounts.has(actionSpec.username))) {
    showToast('스티커 저장이 끝난 뒤 다시 시도해 주세요.');
    return;
  }
  clearTimeout(dangerPasswordModalCloseTimer);
  dangerPasswordModalCloseTimer = null;
  isClosingDangerPasswordModal = false;
  isDangerPasswordModalOpen = true;
  pendingDangerAction = actionSpec;

  if (actionSpec && actionSpec.type === 'all') {
    if (dangerPasswordModalSubtitle) {
      setMarqueeText(dangerPasswordModalSubtitle, `전체 학생(${actionSpec.totalCount}명) 일괄 삭제 · 관리자 비밀번호 재확인`);
    }
    if (dangerPasswordPromptText) {
      dangerPasswordPromptText.textContent = `모든 학생(${actionSpec.totalCount}명)과 보유 스티커·상품·기록이 삭제됩니다. 관리자 비밀번호를 한 번 더 입력하세요.`;
    }
  } else if (actionSpec && actionSpec.type === 'resetRecords') {
    const labelName = actionSpec.name || `@${actionSpec.username}`;
    if (dangerPasswordModalSubtitle) {
      setMarqueeText(dangerPasswordModalSubtitle, `${labelName}(@${actionSpec.username}) 기록 지우기 · 관리자 비밀번호 재확인`);
    }
    if (dangerPasswordPromptText) {
      dangerPasswordPromptText.textContent = `'${labelName}' 학생의 스티커를 초과분까지 모두 0개로 초기화하고, 미사용·사용 상품 및 스티커 기록을 삭제합니다. 계정과 메모는 유지됩니다. 진행하려면 관리자 비밀번호를 입력하세요.`;
    }
  } else if (actionSpec) {
    const labelName = actionSpec.name || `@${actionSpec.username}`;
    if (dangerPasswordModalSubtitle) {
      setMarqueeText(dangerPasswordModalSubtitle, `${labelName}(@${actionSpec.username}) 완전 삭제 · 관리자 비밀번호 재확인`);
    }
    if (dangerPasswordPromptText) {
      dangerPasswordPromptText.textContent = `'${labelName}' 학생과 보유 스티커·상품 내역을 완전히 삭제하려면 관리자 비밀번호를 한 번 더 입력하세요.`;
    }
  }

  if (dangerConfirmPasswordInput) {
    dangerConfirmPasswordInput.value = '';
  }

  dangerPasswordModalBackdrop.classList.remove('hidden', 'is-closing');
  void dangerPasswordModalBackdrop.offsetWidth;
  pushModalHistoryState('danger-password');
  requestAnimationFrame(updateAllMarquees);

  setTimeout(() => {
    if (dangerConfirmPasswordInput) dangerConfirmPasswordInput.focus();
  }, 60);
}

function closeDangerPasswordModal(immediate = false, syncHistory = true) {
  if (!dangerPasswordModalBackdrop) {
    isDangerPasswordModalOpen = false;
    isClosingDangerPasswordModal = false;
    pendingDangerAction = null;
    return;
  }
  clearTimeout(dangerPasswordModalCloseTimer);
  dangerPasswordModalCloseTimer = null;

  if (immediate) {
    isDangerPasswordModalOpen = false;
    isClosingDangerPasswordModal = false;
    pendingDangerAction = null;
    if (dangerConfirmPasswordInput) dangerConfirmPasswordInput.value = '';
    dangerPasswordModalBackdrop.classList.remove('is-closing');
    dangerPasswordModalBackdrop.classList.add('hidden');
    if (syncHistory) syncModalHistoryBack('danger-password');
    return;
  }

  if (!isDangerPasswordModalOpen || isClosingDangerPasswordModal) return;
  isClosingDangerPasswordModal = true;
  dangerPasswordModalBackdrop.classList.add('is-closing');
  dangerPasswordModalCloseTimer = setTimeout(() => {
    isDangerPasswordModalOpen = false;
    isClosingDangerPasswordModal = false;
    pendingDangerAction = null;
    if (dangerConfirmPasswordInput) dangerConfirmPasswordInput.value = '';
    dangerPasswordModalBackdrop.classList.remove('is-closing');
    dangerPasswordModalBackdrop.classList.add('hidden');
    dangerPasswordModalCloseTimer = null;
    if (syncHistory) syncModalHistoryBack('danger-password');
  }, 240);
}

if (closeDangerPasswordModalBtn) {
  closeDangerPasswordModalBtn.addEventListener('click', () => closeDangerPasswordModal(false, true));
}
if (cancelDangerPasswordModalBtn) {
  cancelDangerPasswordModalBtn.addEventListener('click', () => closeDangerPasswordModal(false, true));
}
if (dangerPasswordModalBackdrop) {
  dangerPasswordModalBackdrop.addEventListener('click', (e) => {
    if (e.target === dangerPasswordModalBackdrop) {
      closeDangerPasswordModal(false, true);
    }
  });
}

if (dangerPasswordForm) {
  dangerPasswordForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const enteredPw = dangerConfirmPasswordInput ? dangerConfirmPasswordInput.value : '';
    if (!enteredPw) {
      showToast('관리자 비밀번호를 입력해주세요.', TOAST_DURATION_MS);
      if (dangerConfirmPasswordInput) dangerConfirmPasswordInput.focus();
      return;
    }

    const actionToRun = pendingDangerAction;
    if (!actionToRun || !(await recheckAdmin(enteredPw)) || pendingDangerAction !== actionToRun) return;
    closeDangerPasswordModal(true, false);
    if (window.history.state && window.history.state.adminModal === 'danger-password') {
      suppressDepthAnimOnce = true;
      isHandlingPopState = true;
      window.history.back();
      setTimeout(() => {
        isHandlingPopState = false;
        suppressDepthAnimOnce = false;
      }, 80);
    }

    if (!actionToRun) return;

    if (actionToRun.type === 'resetRecords') {
      const { username, name } = actionToRun;
      const labelName = name || `@${username}`;
      await runBackgroundTask({
        pendingText: `${labelName} 기록 지우기 중...`,
        doneText: `${labelName} 스티커·상품·기록 초기화 완료!`,
        failText: `${labelName} 기록 지우기에 실패했습니다.`,
        requestPayload: {
          confirmPassword: enteredPw, action: 'resetStudentRecords',
          username
        },
        onSuccess: () => {
          serverHistoryByStudent.delete(String(username || '').trim().toLowerCase());
          const targetStudent = approvedStudents.find(s => String(s.username) === String(username));
          if (targetStudent) {
            targetStudent.stickers = 0;
            targetStudent.achievedRewards = [];
            targetStudent.history = [];
            targetStudent.stickerHistory = [];
            targetStudent.stickerLogs = [];
            targetStudent.logs = [];
          }
          if (rewardModalUsername === String(username)) {
            renderRewardModal();
          }
          if (historyModalUsername === String(username).trim().toLowerCase()) {
            renderHistoryModal();
          }
        }
      });
    } else if (actionToRun.type === 'single') {
      const { username, name } = actionToRun;
      const labelName = name || `@${username}`;
      await runBackgroundTask({
        pendingText: `${labelName} 삭제 중...`,
        doneText: `${labelName} 삭제 완료!`,
        failText: `${labelName} 삭제에 실패했습니다.`,
        requestPayload: {
          confirmPassword: enteredPw, action: 'deleteStudent',
          username
        },
        onSuccess: () => {
          selectedPendingUsernames.delete(String(username));
          selectedBatchUsernames.delete(String(username));
          serverHistoryByStudent.delete(String(username));
          if (openStickerDrawerUsername === String(username)) openStickerDrawerUsername = null;
          if (rewardModalUsername === String(username)) closeRewardModal(true, false);
          if (historyModalUsername === String(username)) closeHistoryModal(true, false);
          if (passwordRevealTarget && String(passwordRevealTarget.username) === String(username)) {
            closeStudentPasswordModal(true, false);
          }
        }
      });
    } else if (actionToRun.type === 'all') {
      const totalCount = pendingStudents.length + approvedStudents.length;
      await runBackgroundTask({
        pendingText: `전체 학생(${totalCount}명) 삭제 중...`,
        doneText: '전체 학생 및 상품 삭제 완료!',
        failText: '전체 학생 삭제에 실패했습니다.',
        requestPayload: {
          confirmPassword: enteredPw, action: 'deleteAllStudents'
        },
        onSuccess: () => {
          selectedPendingUsernames.clear();
          selectedBatchUsernames.clear();
          serverHistoryByStudent.clear();
          openStickerDrawerUsername = null;
          closeRewardModal(true, false);
          closeHistoryModal(true, false);
          closeStudentPasswordModal(true, false);
        }
      });
    }
  });
}

/* 0을 제외한 스티커 증감값 계산 헬퍼 */
function normalizeNonZeroDelta(val, fallback = 1) {
  let num = Number(val);
  if (!Number.isFinite(num) || num === 0) {
    num = fallback === 0 ? 1 : fallback;
  }
  num = Math.trunc(num);
  if (num > MAX_STICKER_DELTA) num = MAX_STICKER_DELTA;
  if (num < MIN_STICKER_DELTA) num = MIN_STICKER_DELTA;
  if (num === 0) num = 1;
  return num;
}

function stepNonZeroDelta(currentVal, stepDirection) {
  let next = normalizeNonZeroDelta(currentVal, 1) + (stepDirection >= 0 ? 1 : -1);
  if (next === 0) {
    next = stepDirection >= 0 ? 1 : -1;
  }
  return normalizeNonZeroDelta(next, 1);
}

function getReasonOptions() {
  const fromTips = stickerTips
    .filter(t => !t.isDeleted)
    .map(t => String(t.text || '').trim())
    .filter(Boolean);
  const base = fromTips.length > 0 ? Array.from(new Set(fromTips)) : DEFAULT_REASON_FALLBACK.slice();
  if (!base.includes(CUSTOM_REASON_OPTION)) {
    base.push(CUSTOM_REASON_OPTION);
  }
  return base;
}

// 미확정 상품은 화면에만 표시한다. 실제 지급 여부와 사용 상태는 서버 응답을 따른다.
function displayedRewards(student, peak = pendingStickerCounts.get(String(student?.username))?.peak) {
  const saved = Array.isArray(student?.achievedRewards) ? student.achievedRewards : [];
  if (!Number.isFinite(peak) || peak < 10) return saved;
  const result = saved.slice();
  const known = new Set(saved.map(item => Number(item.milestone)));
  for (let m = 10; m <= peak; m += 10) {
    if (known.has(m)) continue;
    result.push({
      milestone: m, rewardTitle: rewards[String(m)] || m + '개 달성 상품',
      status: 'owned', pending: true
    });
  }
  return result.sort((a, b) => a.milestone - b.milestone);
}

function getRewardCounts(studentObj) {
  const achieved = displayedRewards(studentObj);
  let usedCount = 0;
  let unusedCount = 0;
  achieved.forEach(r => {
    if (String(r && r.status || '').toLowerCase() === 'used') {
      usedCount += 1;
    } else {
      unusedCount += 1;
    }
  });
  return {
    unused: unusedCount,
    used: usedCount,
    total: achieved.length
  };
}

function getOwnedRewardCount(studentObj) {
  return getRewardCounts(studentObj).unused;
}

function getStickerDraft(username) {
  const key = String(username || '');
  const reasons = getReasonOptions();
  const defaultReason = reasons[0] || '참 잘했어요';
  if (!stickerDraftByStudent.has(key)) {
    stickerDraftByStudent.set(key, {
      reason: defaultReason,
      customReason: '',
      delta: 1
    });
  }
  const draft = stickerDraftByStudent.get(key);
  if (!reasons.includes(draft.reason)) {
    draft.reason = defaultReason;
  }
  if (typeof draft.customReason !== 'string') {
    draft.customReason = '';
  }
  draft.delta = normalizeNonZeroDelta(draft.delta, 1);
  return draft;
}

/* DB 히스토리 데이터 정규화 및 수집 (최신 DB 기준) */
function extractRawArrayFromCandidates(candidates) {
  if (!Array.isArray(candidates)) return [];
  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    if (Array.isArray(c) && c.length > 0) return c;
  }
  for (let i = 0; i < candidates.length; i++) {
    if (Array.isArray(candidates[i])) return candidates[i];
  }
  return [];
}

function normalizeHistoryEntry(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const rawDelta = Number(
    raw.delta ?? raw.change ?? raw.stickerDelta ?? raw.stickerChange ?? raw.amount ?? raw.count ?? 0
  );
  const rText = String(
    raw.reason ?? raw.memo ?? raw.note ?? raw.tip ?? raw.description ?? raw.title ?? raw.content ?? '사유 없음'
  ).trim() || '사유 없음';
  const tText = String(
    raw.time ?? raw.timestamp ?? raw.createdAt ?? raw.date ?? raw.updatedAt ?? raw.regDate ?? ''
  ).trim();
  const delta = Number.isFinite(rawDelta) ? Math.trunc(rawDelta) : 0;
  return { delta, reason: rText, time: tText };
}

function hydrateHistoriesFromApiResponse(res, studentLists) {
  serverHistoryByStudent.clear();
  if (!res || typeof res !== 'object') return;

  if (Array.isArray(res.logs)) {
    res.logs.forEach(item => {
      if (!item || typeof item !== 'object') return;
      const uname = String(item.username ?? item.userId ?? item.id ?? '').trim().toLowerCase();
      if (!uname) return;
      const entry = normalizeHistoryEntry(item);
      if (entry) {
        const existing = serverHistoryByStudent.get(uname) || [];
        existing.push(entry);
        serverHistoryByStudent.set(uname, existing);
      }
    });
  }

  const mapSources = [
    res.histories,
    res.stickerHistories,
    res.stickerLogs,
    res.historyByStudent,
    res.stickerHistoryByStudent,
    res.logsByStudent,
    res.studentHistories
  ];

  mapSources.forEach(src => {
    if (!src) return;
    if (Array.isArray(src)) {
      src.forEach(item => {
        if (!item || typeof item !== 'object') return;
        const uname = String(item.username ?? item.userId ?? item.id ?? '').trim().toLowerCase();
        if (!uname) return;
        const list = extractRawArrayFromCandidates([
          item.history,
          item.stickerHistory,
          item.stickerLogs,
          item.logs,
          item.entries,
          item.records,
          item.items
        ]);
        const existing = serverHistoryByStudent.get(uname) || [];
        if (list.length > 0) {
          serverHistoryByStudent.set(uname, [...existing, ...list.map(normalizeHistoryEntry).filter(Boolean)]);
        } else {
          const single = normalizeHistoryEntry(item);
          if (single && (single.delta !== 0 || single.time || single.reason !== '사유 없음')) {
            serverHistoryByStudent.set(uname, [...existing, single]);
          }
        }
      });
    } else if (typeof src === 'object') {
      Object.keys(src).forEach(uname => {
        const val = src[uname];
        const key = String(uname || '').trim().toLowerCase();
        if (!key) return;
        if (Array.isArray(val)) {
          const existing = serverHistoryByStudent.get(key) || [];
          serverHistoryByStudent.set(key, [...existing, ...val.map(normalizeHistoryEntry).filter(Boolean)]);
        } else if (val && typeof val === 'object') {
          const list = extractRawArrayFromCandidates([
            val.history,
            val.stickerHistory,
            val.stickerLogs,
            val.logs,
            val.entries,
            val.records,
            val.items
          ]);
          const existing = serverHistoryByStudent.get(key) || [];
          serverHistoryByStudent.set(key, [...existing, ...list.map(normalizeHistoryEntry).filter(Boolean)]);
        }
      });
    }
  });

  studentLists.forEach(list => {
    if (!Array.isArray(list)) return;
    list.forEach(s => {
      if (!s || typeof s !== 'object') return;
      const uname = String(s.username ?? s.userId ?? s.id ?? '').trim().toLowerCase();
      if (!uname) return;
      const rawArr = extractRawArrayFromCandidates([
        s.history,
        s.stickerHistory,
        s.stickerLogs,
        s.logs,
        s.records,
        s.entries,
        s.items,
        s.historyList
      ]);
      if (rawArr.length > 0) {
        const existing = serverHistoryByStudent.get(uname) || [];
        serverHistoryByStudent.set(uname, [...existing, ...rawArr.map(normalizeHistoryEntry).filter(Boolean)]);
      }
    });
  });
}

function getStudentHistoryEntries(studentObj) {
  const uname = String((studentObj && (studentObj.username || studentObj.userId || studentObj.id)) || '').trim().toLowerCase();
  const directRaw = extractRawArrayFromCandidates([
    studentObj && studentObj.history,
    studentObj && studentObj.stickerHistory,
    studentObj && studentObj.stickerLogs,
    studentObj && studentObj.logs,
    studentObj && studentObj.records,
    studentObj && studentObj.entries,
    studentObj && studentObj.items
  ]).map(normalizeHistoryEntry).filter(Boolean);

  if (directRaw.length > 0) return directRaw;
  return serverHistoryByStudent.get(uname) || [];
}

/* 학생 히스토리 팝업 모달 제어 */
function openHistoryModal(username) {
  const key = String(username || '').trim().toLowerCase();
  if (!key || !historyModalBackdrop) return;

  clearTimeout(historyModalCloseTimer);
  historyModalCloseTimer = null;
  isClosingHistoryModal = false;
  historyModalUsername = key;

  renderHistoryModal();
  historyModalBackdrop.classList.remove('hidden', 'is-closing');
  void historyModalBackdrop.offsetWidth;
  pushModalHistoryState('history');
}

function closeHistoryModal(immediate = false, syncHistory = true) {
  if (!historyModalBackdrop) {
    historyModalUsername = null;
    isClosingHistoryModal = false;
    return;
  }

  clearTimeout(historyModalCloseTimer);
  historyModalCloseTimer = null;

  if (immediate) {
    historyModalUsername = null;
    isClosingHistoryModal = false;
    historyModalBackdrop.classList.remove('is-closing');
    historyModalBackdrop.classList.add('hidden');
    if (syncHistory) syncModalHistoryBack('history');
    return;
  }

  if (!historyModalUsername || isClosingHistoryModal) return;
  isClosingHistoryModal = true;
  historyModalBackdrop.classList.add('is-closing');
  historyModalCloseTimer = setTimeout(() => {
    historyModalUsername = null;
    isClosingHistoryModal = false;
    historyModalBackdrop.classList.remove('is-closing');
    historyModalBackdrop.classList.add('hidden');
    historyModalCloseTimer = null;
    if (syncHistory) syncModalHistoryBack('history');
  }, 240);
}

function renderHistoryModal() {
  if (!historyModalUsername || !historyModalBody) return;
  const student = approvedStudents.find(s => String(s.username).trim().toLowerCase() === historyModalUsername)
    || pendingStudents.find(s => String(s.username).trim().toLowerCase() === historyModalUsername)
    || { username: historyModalUsername, name: historyModalUsername };

  const displayName = String(student.name || student.username || historyModalUsername);
  const entries = getStudentHistoryEntries(student);

  if (historyModalTitle) {
    setMarqueeText(historyModalTitle, `${displayName} 스티커 히스토리`);
  }
  if (historyModalSubtitle) {
    setMarqueeText(historyModalSubtitle, `@${student.username} · 부여 및 회수 기록 · 총 ${entries.length}건`);
  }

  if (entries.length === 0) {
    historyModalBody.innerHTML = '<p class="empty-msg">표시할 스티커 부여 및 회수 히스토리가 없습니다.</p>';
    return;
  }

  historyModalBody.innerHTML = `
    <div class="history-log-list">
      ${entries.map(h => {
        const rawDelta = Number(h.delta ?? h.change ?? 0);
        const dText = rawDelta > 0 ? `+${rawDelta}` : `${rawDelta}`;
        const dClass = rawDelta >= 0 ? 'is-plus' : 'is-minus';
        const rText = String(h.reason || h.memo || '사유 없음');
        const tText = String(h.time || h.createdAt || h.date || '-');
        return `
          <div class="history-log-item">
            <div class="history-log-main">
              <span class="history-delta-tag ${dClass}">${escapeHtml(dText)}</span>
              <span class="history-reason-text marquee-viewport" data-marquee="true">
                <span class="marquee-track">
                  <span class="marquee-text">${escapeHtml(rText)}</span>
                  <span class="marquee-text marquee-clone" aria-hidden="true"></span>
                </span>
              </span>
            </div>
            <span class="history-time-text">${escapeHtml(tText)}</span>
          </div>
        `;
      }).join('')}
    </div>
  `;
  requestAnimationFrame(updateAllMarquees);
}

if (closeHistoryModalBtn) {
  closeHistoryModalBtn.addEventListener('click', () => closeHistoryModal(false, true));
}

if (historyModalBackdrop) {
  historyModalBackdrop.addEventListener('click', (e) => {
    if (e.target === historyModalBackdrop) {
      closeHistoryModal(false, true);
    }
  });
}

/* 학생 상품 팝업 모달 제어 */
function openRewardModal(username) {
  const key = String(username || '');
  if (!key || !rewardModalBackdrop) return;

  clearTimeout(rewardModalCloseTimer);
  rewardModalCloseTimer = null;
  isClosingRewardModal = false;
  rewardModalUsername = key;

  renderRewardModal();
  rewardModalBackdrop.classList.remove('hidden', 'is-closing');
  void rewardModalBackdrop.offsetWidth;
  pushModalHistoryState('reward');
}

function closeRewardModal(immediate = false, syncHistory = true) {
  if (!rewardModalBackdrop) {
    rewardModalUsername = null;
    isClosingRewardModal = false;
    return;
  }

  clearTimeout(rewardModalCloseTimer);
  rewardModalCloseTimer = null;

  if (immediate) {
    rewardModalUsername = null;
    isClosingRewardModal = false;
    rewardModalBackdrop.classList.remove('is-closing');
    rewardModalBackdrop.classList.add('hidden');
    if (syncHistory) syncModalHistoryBack('reward');
    return;
  }

  if (!rewardModalUsername || isClosingRewardModal) return;
  isClosingRewardModal = true;
  rewardModalBackdrop.classList.add('is-closing');
  rewardModalCloseTimer = setTimeout(() => {
    rewardModalUsername = null;
    isClosingRewardModal = false;
    rewardModalBackdrop.classList.remove('is-closing');
    rewardModalBackdrop.classList.add('hidden');
    rewardModalCloseTimer = null;
    if (syncHistory) syncModalHistoryBack('reward');
  }, 240);
}

function rewardDateTime(value) {
  return escapeHtml(String(value || '').trim() || '기록 없음');
}

function renderRewardModal() {
  if (!rewardModalUsername || !rewardModalBody) return;
  const student = approvedStudents.find(s => String(s.username) === rewardModalUsername);
  if (!student) {
    rewardModalBody.innerHTML = '<p class="empty-msg">학생 상품 정보를 찾을 수 없습니다.</p>';
    return;
  }

  const uname = String(student.username || rewardModalUsername);
  const displayName = String(student.name || uname);
  const achieved = displayedRewards(student);
  const counts = getRewardCounts(student);

  if (rewardModalTitle) {
    setMarqueeText(rewardModalTitle, `${displayName} 상품 목록`);
  }
  if (rewardModalSubtitle) {
    setMarqueeText(rewardModalSubtitle, `@${uname} · 미사용 ${counts.unused} / 사용 ${counts.used}`);
  }

  if (achieved.length === 0) {
    rewardModalBody.innerHTML = '<p class="empty-msg">달성하거나 보유한 상품이 없습니다.</p>';
    return;
  }

  rewardModalBody.innerHTML = `
    <div class="modal-reward-list">
      ${achieved.map(r => {
        const isUsed = String(r.status || '').toLowerCase() === 'used';
        const stateText = r.pending ? '저장 중' : isUsed ? '사용' : '미사용';
        const nextStatus = isUsed ? 'OWNED' : 'USED';
        const queued = pendingRewards.has(rewardKey(uname, r.milestone));
        const btnText = queued ? '처리 중…' : r.pending ? '저장 중' : isUsed ? '미사용으로 변경' : '사용 처리';
        const btnClass = isUsed ? 'btn-chip-unuse' : 'btn-chip-use';

        return `
          <div class="reward-chip ${isUsed ? 'is-used' : ''}">
            <div class="reward-chip-info">
              <div class="reward-heading">
                <span class="reward-chip-label marquee-viewport" data-marquee="true">
                  <span class="marquee-track">
                    <span class="marquee-text">${Number(r.milestone)}개 · ${escapeHtml(r.rewardTitle)}</span>
                    <span class="marquee-text marquee-clone" aria-hidden="true"></span>
                  </span>
                </span>
                <span class="reward-chip-state">[${stateText}]</span>
              </div>
              <div class="reward-dates">
                <span>받은 날 · ${r.pending ? '저장 중' : rewardDateTime(r.claimedAt)}</span>
                ${isUsed ? '<span>사용한 날 · ' + rewardDateTime(r.usedAt) + '</span>' : ''}
              </div>
            </div>
            <button
              type="button"
              class="btn-chip-toggle ${btnClass}" ${r.pending || queued ? 'disabled' : ''}
              onclick="toggleStudentRewardStatus('${escapeJs(uname)}', '${escapeJs(displayName)}', ${Number(r.milestone)}, '${nextStatus}')"
            >${btnText}</button>
          </div>
        `;
      }).join('')}
    </div>
  `;
  requestAnimationFrame(updateAllMarquees);
}

if (closeRewardModalBtn) {
  closeRewardModalBtn.addEventListener('click', () => closeRewardModal(false, true));
}

if (rewardModalBackdrop) {
  rewardModalBackdrop.addEventListener('click', (e) => {
    if (e.target === rewardModalBackdrop) {
      closeRewardModal(false, true);
    }
  });
}

document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (openStickerDrawerUsername) return closeStickerModal();
  if (isPasswordRevealModalOpen && !isClosingPasswordRevealModal) {
    closeStudentPasswordModal(false, true);
    return;
  }
  if (isDangerPasswordModalOpen && !isClosingDangerPasswordModal) {
    closeDangerPasswordModal(false, true);
    return;
  }
  if (isLogoutModalOpen && !isClosingLogoutModal) {
    closeLogoutModal(false, true);
    return;
  }
  if (rewardModalBackdrop && !rewardModalBackdrop.classList.contains('hidden')) {
    closeRewardModal(false, true);
    return;
  }
  if (historyModalBackdrop && !historyModalBackdrop.classList.contains('hidden')) {
    closeHistoryModal(false, true);
  }
});

/* 학생 스티커 일괄 수정 패널 제어 */
const rewardToggle = document.getElementById('rewardToggle');
const rewardTools = document.getElementById('rewardTools');
const rewardAll = document.getElementById('rewardAll');
const rewardApply = document.getElementById('rewardApply');
const rewardSummary = document.getElementById('rewardSummary');
let rewardView = false;
const rewardSelection = new Set();

function visibleRewards() {
  return getFilteredApprovedStudents().flatMap(student =>
    displayedRewards(student)
      .filter(r => String(r.status).toLowerCase() === 'owned')
      .map(reward => ({
        student, reward,
        key: rewardKey(student.username, reward.milestone)
      }))
  );
}

function syncRewardView() {
  rewardToggle.disabled = isBatchStickerRunning;
  rewardToggle.setAttribute('aria-pressed', String(rewardView));
  rewardToggle.classList.toggle('is-active', rewardView);
  rewardToggle.textContent = '상품 우선으로 보기 ' + (rewardView ? 'ON' : 'OFF');
  setModePanelVisible(rewardTools, rewardView);
}

let modeExitTimer = null;
const panelMotions = new WeakMap();

function setModePanelVisible(panel, open) {
  const motion = panelMotions.get(panel);
  if (!open && motion?.closing) return;
  if (open || !panel.offsetHeight && !motion ||
      !panel.animate || !window.matchMedia?.('(prefers-reduced-motion: no-preference)')?.matches) {
    panel.classList.toggle('hidden', !open);
    panel.inert = false;
    return;
  }
  animateModePanel(panel, true);
}

function animateModePanel(panel, closing) {
  const previous = panelMotions.get(panel);
  panel.inert = closing;
  if (previous && previous.closing !== closing) {
    previous.closing = closing;
    previous.animation.reverse();
    return;
  }
  const height = panel.offsetHeight;
  if (!height || !panel.animate || previous) return;
  const gap = parseFloat(getComputedStyle(panel.parentElement).rowGap) || 0;
  const collapsed = {
    height:'0px', minHeight:'0px', paddingTop:'0px', paddingBottom:'0px',
    borderTopWidth:'0px', borderBottomWidth:'0px', marginTop:-gap + 'px',
    marginBottom:'0px', overflow:'hidden', opacity:0
  };
  const expanded = {height:height + 'px', overflow:'hidden', opacity:1};
  const animation = panel.animate([collapsed, expanded], {
    duration:300, easing:'cubic-bezier(.35,0,.25,1)', fill:'both'
  });
  const motion = {animation, closing};
  panelMotions.set(panel, motion);
  animation.onfinish = () => {
    if (panelMotions.get(panel) !== motion) return;
    panelMotions.delete(panel);
    if (motion.closing) panel.classList.add('hidden');
    panel.inert = false;
    animation.cancel();
  };
  if (closing) {
    animation.currentTime = 300;
    animation.reverse();
  }
}


function renderModeChange() {
  clearTimeout(modeExitTimer);
  const entering = isBatchStickerOpen || rewardView;
  const motion = window.matchMedia?.('(prefers-reduced-motion: no-preference)')?.matches;
  if (!motion) return renderApprovedList();

  function slide(box, direction) {
    const text = box.nextElementSibling;
    const distance = box.classList.contains('pending-checkbox') ? 26 : 29;
    const timing = {direction, duration: direction === 'normal' ? 260 : 180,
      easing: direction === 'normal' ? 'cubic-bezier(.2,.8,.25,1)' : 'ease-in', fill:direction === 'reverse' ? 'both' : 'backwards'};
    box.animate([{transform:'translateX(-22px)', opacity:0}, {transform:'translateX(0)', opacity:1}],timing);
    text?.animate([{transform:'translateX(-' + distance + 'px)'}, {transform:'translateX(0)'}],timing);
  }
  if (entering) {
    renderApprovedList();
    animateModePanel(rewardView ? rewardTools : batchStickerPanel, false);
  }
  const boxes = approvedList.querySelectorAll('input[type="checkbox"]');
  if (!boxes.length || !boxes[0].animate) {
    if (!entering) renderApprovedList();
    return;
  }
  boxes.forEach(box => slide(box, entering ? 'normal' : 'reverse'));
  if (!entering) {
    approvedList.inert = true;
    modeExitTimer = setTimeout(renderApprovedList, 180);
  }
}

rewardToggle.addEventListener('click', () => {
  if (isBatchStickerRunning) return;
  rewardView = !rewardView;
  rewardSelection.clear();
  isBatchStickerOpen = false;
  openStickerDrawerUsername = null;
  syncBatchStickerUI();
  renderModeChange();
});

function renderRewardView() {
  const items = visibleRewards();
  const selectable = items.filter(i => !pendingRewards.has(i.key) && !i.reward.pending);
  const keys = new Set(selectable.map(i => i.key));
  for (const key of rewardSelection) if (!keys.has(key)) rewardSelection.delete(key);
  const groups = new Map();
  for (const item of items) {
    if (!groups.has(item.student)) groups.set(item.student, []);
    groups.get(item.student).push(item);
  }
  setCounterText(approvedCount, groups.size + '명');
  if (!items.length) {
    approvedList.innerHTML = '<p class="empty-msg">미사용 상품을 보유한 학생이 없습니다.</p>';
  }

  const boxes = [];
  function update() {
    let students = 0;
    for (const {box, rows, parent} of boxes) {
      const count = rows.filter(i => rewardSelection.has(i.key)).length;
      box.checked = rows.length > 0 && count === rows.length;
      box.indeterminate = count > 0 && !box.checked;
      if (parent && count) students++;
    }
    const n = rewardSelection.size;
    setCounterText(rewardSummary, `미사용 ${items.length}개 · 선택 ${students}명 ${n}개`);
    rewardAll.textContent = n && n === selectable.length ? '전체 해제' : '전체 선택';
    rewardAll.disabled = !selectable.length;
    rewardApply.disabled = !n;
    setCounterText(rewardApply, `선택 상품 사용 처리 (${n})`);
  }
  function select(rows, checked) {
    for (const {key} of rows) {
      if (checked) rewardSelection.add(key);
      else rewardSelection.delete(key);
    }
    update();
  }
  function option(card, rows, title, parent = false) {
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    const labelUser = rows[0]?.student.username;
    rows = rows.filter(i => !pendingRewards.has(i.key) && !i.reward.pending);
    box.disabled = !rows.length;
    box.onchange = () => select(rows, box.checked);
    boxes.push({box, rows, parent});
    const labelText = document.createElement('span');
    if (parent) setCounterText(labelText, title, 'rewardGroup:' + labelUser);
    else labelText.textContent = title;
    label.append(box, labelText);
    card.append(label);
  }
  rewardAll.onclick = () => select(selectable, rewardSelection.size !== selectable.length);
  const entries = [];
  for (const [s, rows] of groups) {
    const card = document.createElement('div');
    card.className = 'unused-rewards';
    option(card, rows, `${studentLabel(s)} (@${s.username}) · 미사용 ${rows.length}개`, true);
    for (const i of rows) {
      option(card, [i], `${i.reward.milestone}개 달성 · ${i.reward.rewardTitle}${i.reward.pending ? ' (저장 중)' : pendingRewards.has(i.key) ? ' (사용 처리 중)' : ''}`);
    }
    entries.push([s,card]);
  }
  renderInitialGroups(entries);
  update();
}

rewardApply.addEventListener('click', () => {
  if (!rewardView) return;
  const targets = visibleRewards().filter(i => !pendingRewards.has(i.key) && !i.reward.pending && rewardSelection.has(i.key));
  const total = targets.length;
  const count = new Set(targets.map(i => i.student.username)).size;
  if (!total || !confirm(`학생 ${count}명의 선택 상품 ${total}개를 사용 처리할까요?`)) return;
  enqueueRewards(targets, 'USED');
});

function syncBatchStickerUI() {
  syncRewardView();
  const reasons = getReasonOptions();
  const defaultReason = reasons[0] || '참 잘했어요';
  if (!reasons.includes(batchReason)) {
    batchReason = defaultReason;
  }
  batchDelta = normalizeNonZeroDelta(batchDelta, 1);

  if (toggleBatchStickerBtn) {
    toggleBatchStickerBtn.classList.toggle('is-active', isBatchStickerOpen);
    toggleBatchStickerBtn.setAttribute('aria-pressed', String(isBatchStickerOpen));
    toggleBatchStickerBtn.textContent = isBatchStickerOpen
      ? '스티커 일괄 수정 ON'
      : '스티커 일괄 수정 OFF';
    toggleBatchStickerBtn.disabled = isBatchStickerRunning;
  }

  if (batchStickerPanel) {
    setModePanelVisible(batchStickerPanel, isBatchStickerOpen);
  }

  if (batchReasonSelect) {
    batchReasonSelect.innerHTML = reasons
      .map(rText => `<option value="${escapeHtml(rText)}" ${batchReason === rText ? 'selected' : ''}>${escapeHtml(rText)}</option>`)
      .join('');
    batchReasonSelect.disabled = isBatchStickerRunning;
  }

  if (batchCustomReasonInput) {
    const isCustom = batchReason === CUSTOM_REASON_OPTION;
    batchCustomReasonInput.classList.toggle('hidden', !isCustom);
    batchCustomReasonInput.disabled = isBatchStickerRunning || !isCustom;
    if (batchCustomReasonInput.value !== batchCustomReason) {
      batchCustomReasonInput.value = batchCustomReason;
    }
  }

  const deltaLabel = batchDelta > 0 ? `+${batchDelta}` : `${batchDelta}`;
  if (batchDeltaValueText) {
    setCounterText(batchDeltaValueText, deltaLabel);
    batchDeltaValueText.classList.toggle('is-plus', batchDelta > 0);
    batchDeltaValueText.classList.toggle('is-minus', batchDelta < 0);
  }

  if (batchDeltaMinusBtn) batchDeltaMinusBtn.disabled = isBatchStickerRunning;
  if (batchDeltaPlusBtn) batchDeltaPlusBtn.disabled = isBatchStickerRunning;

  const validApprovedSet = new Set(approvedStudents.map(s => String(s.username)));
  selectedBatchUsernames = new Set(
    Array.from(selectedBatchUsernames).filter(u => validApprovedSet.has(u))
  );

  const count = selectedBatchUsernames.size;
  const filtered = getFilteredApprovedStudents();
  const searching = !!approvedSearchQuery.trim();
  if (batchSelectedSummary) {
    const hiddenCount = count - filtered.filter(s => selectedBatchUsernames.has(String(s.username))).length;
    setCounterText(batchSelectedSummary, count + '명 선택' +
      (hiddenCount ? ' (검색 외 ' + hiddenCount + '명 포함)' : ''));
  }
  const allFilteredSelected = filtered.length > 0 && filtered.every(s => selectedBatchUsernames.has(String(s.username)));
  if (batchSelectAllBtn) {
    batchSelectAllBtn.textContent = searching
      ? (allFilteredSelected ? '검색 결과 해제' : '검색 결과 선택')
      : (allFilteredSelected ? '전체 해제' : '전체 선택');
    batchSelectAllBtn.disabled = isBatchStickerRunning || filtered.length === 0;
  }

  if (applyBatchStickerBtn) {
    setCounterText(applyBatchStickerBtn, count
      ? count + '명에게 스티커 ' + deltaLabel + '개 적용'
      : '학생을 선택하세요');
    applyBatchStickerBtn.disabled = isBatchStickerRunning || count === 0;
  }
}

window.toggleBatchStudentSelect = function(username, checked) {
  const key = String(username || '');
  if (!key) return;
  if (checked) {
    selectedBatchUsernames.add(key);
  } else {
    selectedBatchUsernames.delete(key);
  }
  syncBatchStickerUI();
  renderApprovedList();
};

if (toggleBatchStickerBtn) {
  toggleBatchStickerBtn.addEventListener('click', () => {
    if (isBatchStickerRunning) return;
    rewardView = false;
    rewardSelection.clear();
    isBatchStickerOpen = !isBatchStickerOpen;
    if (isBatchStickerOpen) {
      openStickerDrawerUsername = null;
    }
    syncBatchStickerUI();
    renderModeChange();
  });
}

if (batchSelectAllBtn) {
  batchSelectAllBtn.addEventListener('click', () => {
    if (isBatchStickerRunning || !isBatchStickerOpen) return;
    const targets = getFilteredApprovedStudents();
    if (targets.length === 0) return;
    const allFilteredSelected = targets.every(s => selectedBatchUsernames.has(String(s.username)));
    if (allFilteredSelected) {
      targets.forEach(s => selectedBatchUsernames.delete(String(s.username)));
    } else {
      targets.forEach(s => selectedBatchUsernames.add(String(s.username)));
    }
    syncBatchStickerUI();
    renderApprovedList();
  });
}

if (batchReasonSelect) {
  batchReasonSelect.addEventListener('change', (e) => {
    batchReason = String(e.target.value || '');
    if (batchReason !== CUSTOM_REASON_OPTION) {
      const matchedTip = stickerTips.find(t => !t.isDeleted && t.text === batchReason);
      if (matchedTip) {
        const parsed = parseInt(String(matchedTip.delta), 10);
        if (Number.isFinite(parsed) && parsed !== 0) {
          batchDelta = normalizeNonZeroDelta(parsed, 1);
        }
      }
    }
    syncBatchStickerUI();
    if (batchReason === CUSTOM_REASON_OPTION && batchCustomReasonInput) {
      batchCustomReasonInput.focus();
    }
  });
}

if (batchCustomReasonInput) {
  batchCustomReasonInput.addEventListener('input', (e) => {
    batchCustomReason = String(e.target.value || '');
  });
}

function stepBatchDelta(direction) {
  batchDelta = stepNonZeroDelta(batchDelta, direction);
  syncBatchStickerUI();
}

if (batchDeltaMinusBtn) {
  batchDeltaMinusBtn.addEventListener('click', () => stepBatchDelta(-1));
}
if (batchDeltaPlusBtn) {
  batchDeltaPlusBtn.addEventListener('click', () => stepBatchDelta(1));
}

if (applyBatchStickerBtn) {
  applyBatchStickerBtn.addEventListener('click', async () => {
    if (isBatchStickerRunning) return;
    const targets = Array.from(selectedBatchUsernames);
    if (targets.length === 0) return;

    const delta = normalizeNonZeroDelta(batchDelta, 1);
    const trimmedCustom = String(batchCustomReason || '').trim();
    const reason = batchReason === CUSTOM_REASON_OPTION
      ? (trimmedCustom || '기타')
      : (String(batchReason || '').trim() || getReasonOptions()[0] || '참 잘했어요');
    const deltaLabel = delta > 0 ? `+${delta}` : `${delta}`;

    const confirmed = confirm(`선택한 학생 ${targets.length}명에게 '${reason}' 사유로 스티커 ${deltaLabel}개를 일괄 반영할까요?`);
    if (!confirmed) return;

    const batchToken = adminToken;
    isBatchStickerRunning = true;
    syncBatchStickerUI();
    renderApprovedList();

    const taskBanner = createStatusTask(`학생 ${targets.length}명 스티커(${deltaLabel}) 일괄 반영 중...`);
    let successCount = 0;
    let stoppedWithError = false;

    try {
      for (let i = 0; i < targets.length; i++) {
        const uname = targets[i];
        taskBanner.update(`학생 스티커(${deltaLabel}) 일괄 반영 중... (${i + 1}/${targets.length})`);

        if (batchToken !== adminToken) return;
        const res = await saveStickerCount({
          action: 'updateSticker',
          username: uname,
          delta,
          reason,
          token: adminToken
        });

        if (!res || typeof res !== 'object') {
          throw new Error('응답 데이터를 읽을 수 없습니다.');
        }

        if (res.status === 'unauthorized') {
          taskBanner.fail('인증이 만료되었습니다.', TOAST_DURATION_MS);
          logout(res.message || '인증이 만료되었습니다.', { skipConfirm: true });
          return;
        }

        if (res.status !== 'success') {
          stoppedWithError = true;
          taskBanner.fail(res.message || `@${uname} 반영 실패`, TOAST_DURATION_MS);
          break;
        }

        successCount += 1;
        selectedBatchUsernames.delete(uname);
        const row = approvedRows.get(uname);
        if (row) {
          row.classList.remove('is-checked');
          const box = row.querySelector('.pending-checkbox');
          if (box) box.checked = false;
        }
        syncBatchStickerUI();
      }


      if (!stoppedWithError && successCount > 0) {
        taskBanner.complete(`선택 학생 ${successCount}명 스티커(${deltaLabel}) 일괄 반영 완료!`, TOAST_DURATION_MS);
      }
    } catch (err) {
      console.error(err);
      taskBanner.fail((err && err.message) || '일괄 스티커 반영 중 오류 발생', TOAST_DURATION_MS);
    } finally {
      isBatchStickerRunning = false;
      syncBatchStickerUI();
      renderApprovedList();
    }
  });
}

/* 우측 상단 스택형 상태 알림바 관리 */
function clearAllStatusStack() {
  if (!statusToastStack) return;
  statusToastStack.innerHTML = '';
}

function createStatusTask(pendingText) {
  if (!statusToastStack) {
    return {
      update: () => {},
      complete: () => {},
      fail: () => {}
    };
  }

  const item = document.createElement('div');
  item.className = 'status-toast-item';

  const indicator = document.createElement('span');
  indicator.className = 'status-toast-indicator';
  indicator.setAttribute('aria-hidden', 'true');

  const title = document.createElement('span');
  title.className = 'status-toast-title';
  setCounterText(title, pendingText);

  item.appendChild(indicator);
  item.appendChild(title);
  statusToastStack.appendChild(item);

  let settled = false;

  const dismissAfterDelay = (delayMs = TOAST_DURATION_MS) => {
    setTimeout(() => {
      if (!item.isConnected) return;
      item.classList.add('is-leaving');
      setTimeout(() => {
        if (item.isConnected) {
          item.remove();
        }
      }, 250);
    }, delayMs);
  };

  return {
    update(nextText) {
      if (!settled && item.isConnected) {
        setCounterText(title, nextText);
      }
    },
    complete(doneText, delayMs = TOAST_DURATION_MS) {
      if (settled) return;
      settled = true;
      if (!item.isConnected) return;
      item.classList.remove('is-error');
      item.classList.add('is-done');
      setCounterText(title, doneText);
      dismissAfterDelay(delayMs);
    },
    fail(errorText, delayMs = TOAST_DURATION_MS) {
      if (settled) return;
      settled = true;
      if (!item.isConnected) return;
      item.classList.remove('is-done');
      item.classList.add('is-error');
      setCounterText(title, errorText);
      dismissAfterDelay(delayMs);
    }
  };
}

function setCategoryHeaderFaded(shouldFade) {
  if (stickyTitleSlot) {
    stickyTitleSlot.classList.toggle('is-header-faded', Boolean(shouldFade));
  }
  if (stickyDetailBar) {
    stickyDetailBar.classList.toggle('is-header-faded', Boolean(shouldFade));
  }
}

const scrollTopButton = document.getElementById('scrollTopButton');
function updateScrollTopButton() {
  const visible = window.scrollY > 0;
  scrollTopButton.classList.toggle('is-visible', visible);
  scrollTopButton.tabIndex = visible ? 0 : -1;
}
scrollTopButton.onclick = () => window.scrollTo({
  top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
});
window.addEventListener('pageshow', updateScrollTopButton);
updateScrollTopButton();

function syncCategoryHeaderByScroll() {
  updateScrollTopButton();
  if (!activeCategory || !dashboardSection || dashboardSection.classList.contains('hidden')) {
    setCategoryHeaderFaded(false);
    return;
  }
  const currentScrollY = window.scrollY || window.pageYOffset || 0;
  if (!stickyTitleSlot || !stickyDetailBar) return;
  if (stickyTitleSlot.classList.contains('is-header-faded')) {
    if (currentScrollY <= HEADER_RESTORE_SCROLL_THRESHOLD) setCategoryHeaderFaded(false);
    return;
  }
  if (currentScrollY < HEADER_FADE_SCROLL_THRESHOLD) return;
  // 접힌 뒤에도 펼침 기준 이상의 스크롤 여유가 있는 경우에만 높이를 줄인다.
  const root = document.scrollingElement || document.documentElement;
  const maxScroll = root.scrollHeight - root.clientHeight;
  const collapseHeight = stickyTitleSlot.scrollHeight + 16;
  if (maxScroll - collapseHeight > HEADER_RESTORE_SCROLL_THRESHOLD) setCategoryHeaderFaded(true);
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
  if (adminLastRefreshedWrap) {
    setMarqueeText(adminLastRefreshedWrap, safeText);
  } else if (adminLastRefreshedTime) {
    adminLastRefreshedTime.textContent = safeText;
  }
}

window.addEventListener('resize', () => {
  requestAnimationFrame(updateAllMarquees);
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

try { sessionStorage.removeItem('mymelody_admin_session_v1'); } catch (_) {}

function persistAdminSession(token, expiresAt) {
  try {
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify({token, expiresAt}));
  } catch (_) {
    showToast('브라우저 저장이 차단되어 이 탭에서만 로그인됩니다.');
  }
}

function readValidAdminSession() {
  try {
    const raw = localStorage.getItem(AUTH_STORAGE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (typeof saved?.token === 'string' && saved.token && Number.isFinite(saved.expiresAt)
        && saved.expiresAt > Date.now()) return saved;
  } catch (_) {}
  try { localStorage.removeItem(AUTH_STORAGE_KEY); } catch (_) {}
  return null;
}

function clearAdminSession() {
  cancelRenewal();
  const token = adminToken;
  sessionExpiresAt = 0;
  try {
    if (readValidAdminSession()?.token === token) localStorage.removeItem(AUTH_STORAGE_KEY);
  } catch (_) {}
  if (token) callApi({action:'logoutAdmin', token}).catch(() => {
    console.warn('서버 로그아웃 요청 실패. 서버 세션은 만료 시 종료됩니다.');
  });
}

function checkStoredLogin() {
  if (!adminToken) return;
  if (sessionPersisted) {
    const saved = readValidAdminSession();
    if (saved?.token !== adminToken) return logout('', {skipConfirm:true});
    sessionExpiresAt = Math.max(sessionExpiresAt, saved.expiresAt);
  }
  if (Date.now() >= sessionExpiresAt) {
    logout('', {skipConfirm:true});
  }
}
window.addEventListener('storage', event => {
  if (!event.key || event.key === AUTH_STORAGE_KEY) checkStoredLogin();
});
window.addEventListener('pageshow', checkStoredLogin);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) checkStoredLogin();
});

function updateSessionCountdownDisplay() {
  if (!sessionCountdownText) return;
  if (!adminToken || !sessionExpiresAt) {
    setCounterText(sessionCountdownText, '12시간 0분 0초 뒤 로그아웃 됩니다.');
    return;
  }
  const remainingMs = sessionExpiresAt - Date.now();
  if (remainingMs <= 0) {
    setCounterText(sessionCountdownText, '12시간 0분 0초 뒤 로그아웃 됩니다.');
    logout('', { skipConfirm: true });
    return;
  }
  const totalSeconds = Math.ceil(remainingMs / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const mins = Math.floor(totalSeconds / 60) % 60;
  const secs = totalSeconds % 60;
  setCounterText(sessionCountdownText, `${hours}시간 ${mins}분 ${secs}초 뒤 로그아웃 됩니다.`);
}

function startSessionCountdown(expiresAt = Date.now() + SESSION_DURATION_MS) {
  clearInterval(countdownInterval);
  countdownInterval = null;
  if (!adminToken) {
    sessionExpiresAt = 0;
    updateSessionCountdownDisplay();
    return;
  }
  sessionExpiresAt = Number(expiresAt) || (Date.now() + SESSION_DURATION_MS);
  updateSessionCountdownDisplay();
  countdownInterval = setInterval(updateSessionCountdownDisplay, 1000);
}

function syncHubSummary() {
  const hasPending = pendingStudents.length > 0;
  hubPendingSummary?.closest('.summary-chip')?.classList.toggle('pending-alert', hasPending);
  pendingEntryCardBtn?.classList.toggle('pending-alert', hasPending);
  const activeTipsCount = stickerTips.filter(t => !t.isDeleted).length;
  if (hubPendingSummary) setCounterText(hubPendingSummary, `${pendingStudents.length}명`);
  if (hubApprovedSummary) setCounterText(hubApprovedSummary, `${approvedStudents.length}명`);
  if (hubTipsSummary) setCounterText(hubTipsSummary, `${activeTipsCount}개`);
  if (hubGoalSummary) {
    setMarqueeText(hubGoalSummary, `${goalCount}개`);
  }
}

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

// 드래그 중에는 로컬 시계를 즉시 갱신하고, 서버에는 마지막 활동 시각을 모아 보낸다.
let renewalTimer = null;
let nextRenewalAt = 0;
let pendingExpiry = 0;

function cancelRenewal() {
  clearTimeout(renewalTimer);
  renewalTimer = null;
  pendingExpiry = nextRenewalAt = 0;
}

async function flushRenewal() {
  clearTimeout(renewalTimer);
  renewalTimer = null;
  if (!adminToken || !pendingExpiry || sessionExpiresAt <= Date.now()) return;
  const token = adminToken;
  const expiresAt = pendingExpiry;
  pendingExpiry = 0;
  nextRenewalAt = Date.now() + 30000;
  try {
    const res = await callApi({action:'renewAdmin', token, expiresAt});
    if (token !== adminToken) return;
    if (res.status === 'unauthorized') return logout(res.message, {skipConfirm:true});
    if (res.status !== 'success') throw new Error('세션 연장 실패');
  } catch (_) {
    if (token !== adminToken || expiresAt < sessionExpiresAt) return;
    pendingExpiry = expiresAt;
    if (!renewalTimer) renewalTimer = setTimeout(flushRenewal, 30000);
  }
}

function resetInactivityTimer(event) {
  if (!adminToken || dashboardSection.classList.contains('hidden')) return;
  const now = Date.now();
  if (event.type === 'pointermove' || event.type === 'drag') {
    if (event.type === 'pointermove' && !event.buttons) return;
    if (now - (sessionExpiresAt - SESSION_DURATION_MS) < 500) return;
  }
  checkStoredLogin();
  if (!adminToken) return;
  sessionExpiresAt = now + SESSION_DURATION_MS;
  if (sessionPersisted) persistAdminSession(adminToken, sessionExpiresAt);
  updateSessionCountdownDisplay();
  scheduleIdleScreensaver();
  pendingExpiry = sessionExpiresAt;
  if (now >= nextRenewalAt) flushRenewal();
  else if (!renewalTimer) renewalTimer = setTimeout(flushRenewal, nextRenewalAt - now);
}

['click','keydown','touchstart','pointermove','pointerup','drag','dragend'].forEach(evt => {
  document.addEventListener(evt, resetInactivityTimer, {capture:true, passive:true});
});
window.addEventListener('pagehide', flushRenewal);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) flushRenewal();
});

async function callApi(payload) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

  try {
    const res = await fetch(GAS_WEB_APP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload),
      keepalive: ['logoutAdmin','renewAdmin'].includes(payload.action),
      signal: controller.signal
    });

    const rawText = await res.text();
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    try {
      const result = JSON.parse(rawText);
      if (result.status === 'success' && payload.token === adminToken && activeCategory === 'activity' &&
          ['updateSticker','adminSetRewardStatus','adminUseStudentReward','getAdminData','resetStudentRecords','deleteStudent','deleteAllStudents','renameStudent'].includes(payload.action)) {
        scheduleActivity();
      }
      return result;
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

// 저장 중인 수량은 서버 데이터와 분리해 새로고침 중에도 중복 가산하지 않는다.
const pendingStickerCounts = new Map();
const stickerVersions = new Map();
let stickerRevision = 0;

function paintStickerCount(row, student) {
  const username = String(student.username);
  const pending = pendingStickerCounts.get(username);
  const badge = row.querySelector('.sticker-badge');
  if (!badge) return;
  setCounterText(badge,  '보유 스티커 ' + (pending?.count ?? Number(student.stickers)) + '개' +
    (pending ? (pending.size > 1 ? ' · 저장 중 ' + pending.size + '건' : ' · 저장 중') : ''), 'stickers:'+username);
  badge.classList.toggle('is-saving', !!pending);
  const counts = getRewardCounts(student);
  const owned = row.querySelector('.owned-reward-badge');
  if (owned) setCounterText(owned,  '보유 상품 ' + counts.unused + '개', 'owned:'+username);
  const rewardButton = row.querySelector('.btn-reward-toggle');
  if (rewardButton) setCounterText(rewardButton,  '상품 (미사용 ' + counts.unused + ' / 사용 ' + counts.used + ')', 'rewardBtn:'+username);
  const button = row.querySelector('.btn-sticker-change');
  if (button) button.disabled = isBatchStickerRunning;
  const reset = row.querySelector('.milestone-reset');
  if (reset) reset.classList.toggle('hidden', !!pending || Number(student.stickers) < 100);
}

function refreshStickerCount(username) {
  const student = approvedStudents.find(s => String(s.username) === username);
  if (!student) return;
  const row = approvedRows.get(username);
  if (row) {
    paintStickerCount(row, student);
    const time = row.querySelector('.student-last-change');
    if (time) time.textContent = '· 최근 변동: ' + (student.updatedAt || '-');
  }
  if (historyModalUsername === username) renderHistoryModal();
  if (activeCategory === 'danger') renderDangerList();
  if (openStickerDrawerUsername === username) syncStickerPopupCounts();
  if (rewardModalUsername === username) renderRewardModal();
  if (rewardView) renderApprovedList();
}

// 스티커와 상품은 같은 보유 목록을 갱신하므로 등록 순서대로 저장한다.
const pendingRewards = new Map();
const rewardKey = (user, milestone) => JSON.stringify([String(user), Number(milestone)]);

function enqueueRewards(targets, status) {
  const token = adminToken;
  if (!token) return;
  const jobs = [];
  for (const {student, reward} of targets) {
    const username = String(student.username);
    const milestone = Number(reward.milestone);
    const key = rewardKey(username, milestone);
    if (reward.pending || pendingRewards.has(key)) continue;
    const job = {key, payload:{action:'adminSetRewardStatus', token, username, milestone, rewardStatus:status}};
    pendingRewards.set(key, job);
    rewardSelection.delete(key);
    jobs.push(job);
  }
  if (!jobs.length) return;
  const label = status === 'USED' ? '상품 사용' : '상품 사용 취소';
  const batch = {label, total:jobs.length, finished:0, failed:0,
    banner:createStatusTask(label + ' 대기 · ' + jobs.length + '개')};
  for (const job of jobs) {
    job.batch = batch;
    stickerQueue.push(job);
  }
  if (rewardView) renderApprovedList();
  if (rewardModalUsername) renderRewardModal();
  void processStickerQueue();
}

async function processReward(job) {
  const {key, payload, batch} = job;
  const {username, milestone, token, rewardStatus} = payload;
  const current = () => token === adminToken && pendingRewards.get(key) === job;
  if (!current()) return;
  batch.banner.update(batch.label + ' 처리 중 (' + (batch.finished + 1) + '/' + batch.total + ')');
  let result;
  try {
    result = await callApi(payload);
  } catch (error) {
    console.error(error);
  }
  if (!current()) return;
  if (result?.status === 'unauthorized') {
    cancelWaitingStickers();
    logout(result.message || '관리자 인증이 필요합니다.', {skipConfirm:true});
    return;
  }
  pendingRewards.delete(key);
  const student = approvedStudents.find(s => String(s.username) === username);
  const item = student?.achievedRewards?.find(r => Number(r.milestone) === milestone);
  if (result?.status === 'success' && item) {
    item.status = rewardStatus === 'USED' ? 'used' : 'owned';
    item.usedAt = item.status === 'used' ? (result.usedAt || formatNowKorean()) : '';
    stickerVersions.set(username, ++stickerRevision);
  } else {
    batch.failed++;
  }
  batch.finished++;
  if (batch.finished === batch.total) {
    if (batch.failed) {
      batch.banner.fail(batch.label + ' ' + (batch.total - batch.failed) + '개 완료 · ' + batch.failed + '개 미확인. 새로고침 후 확인해 주세요.', 6500);
    } else {
      batch.banner.complete(batch.label + ' ' + batch.total + '개 완료!', TOAST_DURATION_MS);
    }
  }
  if (student) refreshStickerCount(username);
  else if (rewardView) renderApprovedList();
}


const stickerQueue = [];
let stickerWorkerActive = false;

function saveStickerCount(payload, onStart) {
  const {username, delta, token} = payload;
  const student = approvedStudents.find(s => String(s.username) === username);
  if (!student || !token || token !== adminToken) {
    return Promise.resolve({status:'error',message:'학생 정보를 다시 확인해 주세요.'});
  }
  const pending = pendingStickerCounts.get(username) || {count:Number(student.stickers), size:0};
  pending.count += Number(delta);
  pending.peak = Math.max(pending.peak || 0, pending.count);

  pending.size++;
  pendingStickerCounts.set(username, pending);
  refreshStickerCount(username);
  return new Promise(resolve => {
    stickerQueue.push({payload:{...payload}, pending, resolve, onStart});
    void processStickerQueue();
  });
}

function cancelWaitingStickers() {
  for (const job of pendingRewards.values()) job.batch.banner.fail('상품 처리가 중단됐어요.', 3000);
  pendingRewards.clear();
  for (const job of stickerQueue.splice(0)) job.resolve?.({status:'cancelled'});
  pendingStickerCounts.clear();
}

async function processStickerQueue() {
  if (stickerWorkerActive) return;
  stickerWorkerActive = true;
  try {
    while (stickerQueue.length) {
      const next = stickerQueue.shift();
      if (next.batch) {
        await processReward(next);
        continue;
      }
      const {payload, pending, resolve, onStart} = next;
      const {username, token, delta} = payload;
      if (token !== adminToken || pendingStickerCounts.get(username) !== pending) {
        resolve({status:'cancelled'});
        continue;
      }
      let result;
      try {
        if (onStart) onStart();
        result = await callApi(payload);
      } catch (error) {
        result = {status:'error',message:'저장 여부를 확인하지 못했습니다. 최신 수량을 확인해 주세요.'};
      }
      if (token !== adminToken || pendingStickerCounts.get(username) !== pending) {
        resolve({status:'cancelled'});
        continue;
      }
      const current = approvedStudents.find(s => String(s.username) === username);
      pending.size--;
      if (result?.status === 'success' && current) {
        const count = Number.isFinite(result.newCount) ? result.newCount : Number(current.stickers) + delta;
        current.stickers = count;
        current.updatedAt = result.updatedAt || formatNowKorean();
        current.achievedRewards = Array.isArray(result.achievedRewards)
          ? result.achievedRewards
          : displayedRewards(current, count).map(r => r.pending
              ? {...r, pending:false, claimedAt:current.updatedAt, achieved:true}
              : r);
        const entry = {timestamp:current.updatedAt, delta, reason:payload.reason};
        current.history = [entry, ...(current.history || [])].slice(0, 200);
        stickerVersions.set(username, ++stickerRevision);
        if (count >= 100 && count - delta < 100) {
          const msg = (current.name || username) + ' 학생이 스티커 100개를 달성했어요! 학생 목록에서 초기화할 수 있어요.';
          createStatusTask(msg).complete(msg, 8000);
        }
      }
      if (pending.size && current) {
        pending.count = Number(current.stickers);
        pending.peak = 0;

        for (const job of stickerQueue) {
          if (job.pending !== pending) continue;
          pending.count += Number(job.payload.delta);
          pending.peak = Math.max(pending.peak, pending.count);
        }
      } else pendingStickerCounts.delete(username);
      refreshStickerCount(username);
      resolve(result || {status:'error'});
      if (result?.status === 'unauthorized') cancelWaitingStickers();
    }
  } finally {
    stickerWorkerActive = false;
  }
}

window.addEventListener('beforeunload', event => {
  if (!pendingStickerCounts.size && !pendingRewards.size && !isBatchStickerRunning) return;
  event.preventDefault();
  event.returnValue = '';
});

async function runBackgroundTask(options = {}) {
  const {
    pendingText = '반영 중...',
    doneText = '반영 완료!',
    failText = '처리에 실패했습니다.',
    requestPayload = {},
    onBeforeStart = null,
    onSuccess = null,
    onAfterFinally = null
  } = options;

  if (typeof onBeforeStart === 'function') {
    onBeforeStart();
  }

  const isSticker = requestPayload.action === 'updateSticker';
  const waiting = isSticker && stickerWorkerActive;
  const taskBanner = createStatusTask(waiting ? '저장 대기 · ' + pendingText.replace('반영 중...', '') : pendingText);

  try {
    const send = isSticker ? payload => saveStickerCount(payload, () => taskBanner.update(pendingText)) : callApi;
    const res = await send({
      ...requestPayload,
      token: adminToken
    });

    if (res?.status === 'cancelled') return false;
    if (!res || typeof res !== 'object') {
      throw new Error('응답 데이터를 읽을 수 없습니다.');
    }

    if (res.status === 'unauthorized') {
      taskBanner.fail('인증이 만료되었습니다.', TOAST_DURATION_MS);
      logout(res.message || '인증이 만료되었습니다.', { skipConfirm: true });
      return false;
    }

    if (res.status !== 'success') {
      const msg = res.message || failText;
      taskBanner.fail(msg, TOAST_DURATION_MS);
      return false;
    }

    if (typeof onSuccess === 'function') {
      await onSuccess(res);
    }
    if (!isSticker) await loadAdminData({silent:true});
    const finalDoneText = typeof doneText === 'function' ? doneText(res) : (res.message || doneText);
    taskBanner.complete(finalDoneText, TOAST_DURATION_MS);
    return true;
  } catch (err) {
    console.error(err);
    const errMsg = (err && err.message) || failText;
    taskBanner.fail(errMsg, TOAST_DURATION_MS);
    return false;
  } finally {
    if (typeof onAfterFinally === 'function') {
      onAfterFinally();
    }
  }
}

function syncStickyCategoryHeader(panelKey) {
  if (!stickyTitleSlot) return;

  const currentHeaderRow = stickyTitleSlot.querySelector('.category-header-row');
  if (currentHeaderRow) {
    const ownerKey = currentHeaderRow.dataset.ownerCategory;
    if (ownerKey && categoryPanels[ownerKey]) {
      categoryPanels[ownerKey].insertBefore(currentHeaderRow, categoryPanels[ownerKey].firstChild);
    }
  }

  if (!panelKey || !categoryPanels[panelKey]) return;
  const targetHeaderRow = categoryPanels[panelKey].querySelector('.category-header-row');
  if (targetHeaderRow) {
    targetHeaderRow.dataset.ownerCategory = panelKey;
    stickyTitleSlot.appendChild(targetHeaderRow);
  }
}

function applyCategoryView(categoryKey, options = {}) {
  const {
    pushHistory = false,
    replaceHistory = false,
    scrollTop = true,
    direction = null,
    animateTarget = null,
    pendingSub = false
  } = options;

  setCategoryHeaderFaded(false);

  if (!categoryKey) {
    activeCategory = null;
    isPendingSubView = false;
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

    if (adminToken && !isHandlingPopState) {
      if (pushHistory) {
        window.history.pushState({ adminDepth: 'hub', category: null, pendingSub: false }, '', '#menu');
      } else if (replaceHistory) {
        window.history.replaceState({ adminDepth: 'hub', category: null, pendingSub: false }, '', '#menu');
      }
    }

    if (scrollTop) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
    requestAnimationFrame(updateAllMarquees);
    return;
  }

  if (!categoryPanels[categoryKey]) return;
  activeCategory = categoryKey;
  if (categoryKey === 'activity') void loadActivity();
  isPendingSubView = Boolean(pendingSub && categoryKey === 'students');
  const visiblePanelKey = isPendingSubView ? 'pending' : categoryKey;
  syncStickyCategoryHeader(visiblePanelKey);

  if (categoryHubSection) categoryHubSection.classList.add('hidden');
  if (categoryDetailWrapper) {
    categoryDetailWrapper.classList.remove('hidden');
  }

  Object.keys(categoryPanels).forEach(key => {
    if (categoryPanels[key]) {
      categoryPanels[key].classList.toggle('hidden', key !== visiblePanelKey);
    }
  });

  quickPills.forEach(pill => {
    pill.classList.toggle('is-active', pill.getAttribute('data-category') === categoryKey);
  });

  if (direction) {
    const target = animateTarget === 'panel'
      ? categoryPanels[visiblePanelKey]
      : (animateTarget || categoryDetailWrapper);
    triggerDepthAnimation(target, direction);
  }

  const hashVal = isPendingSubView ? '#students-pending' : `#${categoryKey}`;
  if (adminToken && !isHandlingPopState) {
    if (pushHistory) {
      window.history.pushState({ adminDepth: 'detail', category: categoryKey, pendingSub: isPendingSubView }, '', hashVal);
    } else if (replaceHistory) {
      window.history.replaceState({ adminDepth: 'detail', category: categoryKey, pendingSub: isPendingSubView }, '', hashVal);
    }
  }

  if (scrollTop) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }
  requestAnimationFrame(() => {
    updateAllMarquees();
    syncCategoryHeaderByScroll();
  });
}

function openCategoryFromHub(categoryKey) {
  applyCategoryView(categoryKey, {
    pushHistory: true,
    scrollTop: true,
    direction: 'forward',
    animateTarget: categoryDetailWrapper,
    pendingSub: false
  });
}

function openPendingApprovalView() {
  applyCategoryView('students', {
    pushHistory: true,
    scrollTop: true,
    direction: 'forward',
    animateTarget: categoryPanels.pending,
    pendingSub: true
  });
}

function returnToStudentsMainView() {
  applyCategoryView('students', {
    pushHistory: false,
    replaceHistory: true,
    scrollTop: true,
    direction: 'backward',
    animateTarget: categoryPanels.students,
    pendingSub: false
  });
}

function switchCategoryFromTopBar(targetCategory) {
  if (!targetCategory) return;
  if (targetCategory === activeCategory && !isPendingSubView) return;
  const fromIdx = CATEGORY_ORDER.indexOf(activeCategory);
  const toIdx = CATEGORY_ORDER.indexOf(targetCategory);
  const direction = isPendingSubView && targetCategory === 'students'
    ? 'backward'
    : (toIdx > fromIdx ? 'forward' : 'backward');

  applyCategoryView(targetCategory, {
    pushHistory: false,
    replaceHistory: true,
    scrollTop: true,
    direction,
    animateTarget: categoryPanels[targetCategory],
    pendingSub: false
  });
}

function showCategoryHub() {
  applyCategoryView(null, {
    pushHistory: false,
    replaceHistory: true,
    scrollTop: true,
    direction: 'backward',
    animateTarget: categoryHubSection,
    pendingSub: false
  });
}

window.addEventListener('popstate', (e) => {
  if (!adminToken || dashboardSection.classList.contains('hidden')) return;

  if (changesDialog.open) {
    closeChanges(false);
    return;
  }
  // 중첩 팝업에서 이전 단계로 돌아갈 때 학생 목록을 다시 그리지 않는다.
  if (memoDialog.open) {
    const destination = e.state?.adminModal;
    if (renameDialog.open && destination !== 'rename' && renameTimer === null) {
      if (nameSubmit.disabled) return pushModalHistoryState('rename');
      closeRenameDialog(false);
    }
    if (destination !== 'memo' && destination !== 'rename' && memoCloseTimer === null) {
      if (memoSave.disabled) return pushModalHistoryState('memo');
      closeMemoEditor(false);
    }
    return;
  }

  isHandlingPopState = true;
  try {
    if (hasAnyOpenModal()) {
      closeTopModalFromBackButton();
      return;
    }

    if (suppressDepthAnimOnce) {
      suppressDepthAnimOnce = false;
      return;
    }

    const state = e.state;
    if (state && state.adminDepth === 'detail' && state.category) {
      applyCategoryView(state.category, {
        pushHistory: false,
        replaceHistory: false,
        scrollTop: true,
        direction: null,
        animateTarget: state.pendingSub ? categoryPanels.pending : categoryPanels[state.category],
        pendingSub: Boolean(state.pendingSub)
      });
      return;
    }

    if (isPendingSubView) {
      applyCategoryView('students', {
        pushHistory: false,
        replaceHistory: true,
        scrollTop: true,
        direction: 'backward',
        animateTarget: categoryPanels.students,
        pendingSub: false
      });
    } else if (activeCategory !== null) {
      applyCategoryView(null, {
        pushHistory: false,
        replaceHistory: true,
        scrollTop: true,
        direction: 'backward',
        animateTarget: categoryHubSection,
        pendingSub: false
      });
    } else {
      window.history.pushState({ adminDepth: 'hub', category: null, pendingSub: false }, '', '#menu');
      applyCategoryView(null, {
        pushHistory: false,
        scrollTop: true,
        direction: 'backward',
        animateTarget: categoryHubSection,
        pendingSub: false
      });
    }
  } finally {
    setTimeout(() => {
      isHandlingPopState = false;
    }, 0);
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
    if (isPendingSubView) {
      returnToStudentsMainView();
    } else {
      showCategoryHub();
    }
  });
}

if (pendingEntryCardBtn) {
  pendingEntryCardBtn.addEventListener('click', openPendingApprovalView);
}

async function enterDashboard({token, expiresAt}, isFreshLogin = false) {
  if (!token || !Number.isFinite(expiresAt) || expiresAt <= Date.now()) return false;
  clearInterval(countdownInterval);
  countdownInterval = null;
  adminToken = token;
  if (passwordInput) passwordInput.value = '';
  if (isFreshLogin) persistAdminSession(token, expiresAt);
  sessionPersisted = readValidAdminSession()?.token === token;
  sessionExpiresAt = expiresAt;

  if (isFreshLogin) {
    await animateLoginSectionOut();
  } else if (loginSection) {
    loginSection.classList.add('hidden');
  }

  showLoadingScreen();

  const loaded = await loadAdminData({ silent: true });
  if (adminToken !== token) return false;
  if (!loaded || Date.now() >= expiresAt) {
    if (dashboardSection) dashboardSection.classList.add('hidden');
    if (Date.now() >= expiresAt) clearAdminSession();
    adminToken = '';
    sessionExpiresAt = 0;
    showToast('로그인 정보를 불러오지 못했습니다. 다시 시도해 주세요.');
    clearInterval(countdownInterval);
    countdownInterval = null;
    clearTimeout(idleTimerId);
    idleTimerId = null;
    hideScreensaver(true);
    updateSessionCountdownDisplay();
    animateLoginSectionIn();
    return false;
  }

  if (dashboardSection) dashboardSection.classList.remove('hidden');
  window.history.replaceState({ adminDepth: 'hub', category: null, pendingSub: false }, '', '#menu');
  applyCategoryView(null, { pushHistory: false, scrollTop: true });
  playLoginStaggerAnimation();
  startSessionCountdown(sessionExpiresAt);
  scheduleIdleScreensaver();
  requestAnimationFrame(updateAllMarquees);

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
      const authRes = await callApi({ action: 'loginAdmin', password: pw });
      setLoginSubmitting(false);

      if (!authRes || authRes.status !== 'success') {
        alert((authRes && authRes.message) || '비밀번호가 일치하지 않거나 로그인에 실패했습니다.');
        return;
      }

      await enterDashboard(authRes, true);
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
  if (!skipConfirm && adminToken && !dashboardSection.classList.contains('hidden')) {
    openLogoutModal(msg || '');
    return;
  }

  closeHistoryModal(true, false);
  closeRewardModal(true, false);
  closeLogoutModal(true, false);
  closeDangerPasswordModal(true, false);
  closeStudentPasswordModal(true, false);
  clearTimeout(idleTimerId);
  idleTimerId = null;
  hideScreensaver(true);
  hideLoadingScreen();
  setLoginSubmitting(false);
  clearAdminSession();
  closeStickerModal(true, false);
  stickerDraftByStudent.clear();
  cancelWaitingStickers();
  approvedRows.clear();
  lastCounterValues.clear();
  clearActivity();
  stickerVersions.clear();
  if (renameDialog.open) renameDialog.close();
  nameVersions.clear();
  if (changesDialog.open) changesDialog.close();
  if (memoDialog.open) memoDialog.close();
  approvedStudents = [];
  pendingStudents = [];
  syncHubSummary();
  clearTimeout(modeExitTimer);
  approvedList.inert = false;
  for (const list of [approvedList, pendingList, dangerStudentList]) if (list) list.replaceChildren();
  clearAllStatusStack();
  clearInterval(countdownInterval);
  countdownInterval = null;
  if (toast) toast.classList.add('hidden');
  adminToken = '';
  sessionExpiresAt = 0;
  selectedPendingUsernames.clear();
  selectedBatchUsernames.clear();
  serverHistoryByStudent.clear();
  rewardView = false;
  rewardSelection.clear();
  syncRewardView();
  isBatchStickerOpen = false;
  isTipsEditMode = false;
  tipsDraftSnapshot = null;
  isRewardsEditMode = false;
  rewardsDraftSnapshot = {};
  pendingSearchQuery = '';
  approvedSearchQuery = '';
  dangerSearchQuery = '';
  openStickerDrawerUsername = null;
  if (pendingSearchInput) pendingSearchInput.value = '';
  if (approvedSearchInput) approvedSearchInput.value = '';
  if (dangerSearchInput) dangerSearchInput.value = '';
  activeCategory = null;
  isPendingSubView = false;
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
    if (!adminToken || refreshBtn.disabled) return;
    refreshBtn.disabled = true;
    refreshBtn.classList.add('is-spinning');
    const taskBanner = createStatusTask('최신 정보 새로고침 중...');
    try {
      const ok = await loadAdminData({ silent: true });
      if (ok) {
        taskBanner.complete(`최신 정보 반영 완료\n(${lastAdminRefreshedAt})`, TOAST_DURATION_MS);
      } else {
        taskBanner.fail('새로고침에 실패했습니다.', TOAST_DURATION_MS);
      }
    } finally {
      refreshBtn.classList.remove('is-spinning');
      refreshBtn.disabled = false;
    }
  });
}

if (logoutBtn) {
  logoutBtn.addEventListener('click', () => logout());
}

function sortApprovedByKorean(list) {
  return list.slice().sort((a, b) => {
    const nameA = String((a && (a.name || a.username)) || '').trim();
    const nameB = String((b && (b.name || b.username)) || '').trim();
    const cmp = nameA.localeCompare(nameB, 'ko', { sensitivity: 'base' });
    if (cmp !== 0) return cmp;
    return String((a && a.username) || '').localeCompare(String((b && b.username) || ''), 'ko');
  });
}

async function loadAdminData(options = {}) {
  const { silent = true } = typeof options === 'boolean' ? { silent: !options } : options;
  if (!silent) {
    showToast('최신 정보 불러오는 중...', TOAST_DURATION_MS);
  }

  try {
    const token = adminToken;
    if (!token) return false;
    const readRevision = stickerRevision;
    const readNameRevision = nameRevision;
    const res = await callApi({ action: 'getAdminData', token });
    if (adminToken !== token) return false;
    if (res && res.status === 'success') {
      const doneTime = formatNowKorean();
      lastAdminRefreshedAt = doneTime;
      setLastRefreshedTimeText(doneTime);

      pendingStudents = Array.isArray(res.pendingStudents) ? res.pendingStudents : [];
      const rawApproved = Array.isArray(res.approvedStudents) ? res.approvedStudents : [];
      // 저장 전에 시작된 목록 요청이 뒤늦게 도착해도 확정 수량을 유지한다.
      if (readRevision !== stickerRevision) {
        const latest = new Map(approvedStudents.map(s => [String(s.username), s]));
        rawApproved.forEach(s => {
          const key = String(s.username);
          if (stickerVersions.get(key) > readRevision && latest.has(key)) {
            s.stickers = latest.get(key).stickers;
            s.achievedRewards = latest.get(key).achievedRewards;
            s.updatedAt = latest.get(key).updatedAt;
            s.history = latest.get(key).history;
          }
        });
      }
      if (readNameRevision !== nameRevision) {
        const names = new Map(approvedStudents.map(s => [s.username, s.name]));
        rawApproved.forEach(s => {
          if (nameVersions.get(s.username) > readNameRevision && names.has(s.username)) s.name = names.get(s.username);
        });
      }
      approvedStudents = sortApprovedByKorean(rawApproved);
      syncStickerPopupCounts();

      hydrateHistoriesFromApiResponse(res, [pendingStudents, approvedStudents]);

      const validPendingSet = new Set(pendingStudents.map(s => String(s.username)));
      selectedPendingUsernames = new Set(
        Array.from(selectedPendingUsernames).filter(u => validPendingSet.has(u))
      );
      stickerTips = Array.isArray(res.stickerTips)
        ? res.stickerTips
            .map(t => ({
              text: String(t.text || '').trim(),
              delta: formatDeltaValue(t.delta),
              isEditing: isTipsEditMode,
              isUnsaved: false,
              isDeleted: false
            }))
            .filter(t => t.text)
        : [];
      if (isTipsEditMode) {
        tipsDraftSnapshot = cloneTipsSnapshot(stickerTips);
      }
      goalCount = normalizeGoalValue(res.goalCount);
      rewards = res.rewards && typeof res.rewards === 'object' ? res.rewards : {};
      if (isRewardsEditMode) {
        rewardsDraftSnapshot = { ...rewards };
      }
      syncGoalSelectValue(goalCount);

      syncHubSummary();
      syncBatchStickerUI();
      renderMilestoneInputs();
      renderTips();
      renderAll();

      if (historyModalUsername) {
        renderHistoryModal();
      }
      if (rewardModalUsername) {
        renderRewardModal();
      }

      if (!silent) {
        showToast(`최신 정보 반영 완료 (${doneTime})`, TOAST_DURATION_MS);
      }
      return true;
    } else if (res && res.status === 'unauthorized') {
      if (toast) toast.classList.add('hidden');
      logout(res.message || '관리자 인증이 필요합니다.', { skipConfirm: true });
      return false;
    } else {
      if (toast) toast.classList.add('hidden');
      if (!silent) {
        alert((res && res.message) || '관리자 데이터를 불러오지 못했습니다.');
      }
      return false;
    }
  } catch (err) {
    console.error(err);
    if (toast) toast.classList.add('hidden');
    if (!silent) {
      alert(err.message || '관리자 데이터를 불러오는 중 오류가 발생했습니다.');
    }
    return false;
  }
}

function formatDeltaValue(raw) {
  const str = String(raw || '').trim();
  if (/^[+-]?\d+$/.test(str)) {
    const num = normalizeNonZeroDelta(Number(str), 1);
    return num > 0 ? `+${num}` : String(num);
  }
  return '+1';
}

function renderMilestoneInputs() {
  if (!rewardInputsContainer) return;
  ensureRewardsCardPencilButton();

  const maxMilestone = Math.max(10, Math.ceil(goalCount / 10) * 10);
  const sourceMap = isRewardsEditMode ? rewardsDraftSnapshot : rewards;
  rewardInputsContainer.innerHTML = '';

  for (let m = 10; m <= maxMilestone; m += 10) {
    const currentVal = (sourceMap && sourceMap[String(m)]) || '';
    const row = document.createElement('div');
    row.className = 'reward-input-row';

    if (isRewardsEditMode) {
      row.innerHTML = `
        <span class="milestone-label">${m}개</span>
        <input
          type="text"
          data-milestone="${m}"
          value="${escapeHtml(currentVal)}"
          placeholder="${m}개 달성 시 받을 상품 입력"
          oninput="updateRewardDraftValue(${m}, this.value)"
          required
        />
      `;
    } else {
      const displayText = currentVal ? currentVal : '미설정';
      row.innerHTML = `
        <span class="milestone-label">${m}개</span>
        <span class="reward-text-display">${escapeHtml(displayText)}</span>
      `;
    }

    rewardInputsContainer.appendChild(row);
  }

  const submitBtn = rewardsForm ? rewardsForm.querySelector('button[type="submit"]') : null;
  if (submitBtn) {
    submitBtn.classList.toggle('hidden', !isRewardsEditMode);
  }
}

window.updateRewardDraftValue = function(milestone, val) {
  rewardsDraftSnapshot[String(milestone)] = String(val ?? '');
};

async function handleGoalChangeImmediate() {
  if (!goalInput || isSavingGoal) return;
  const previousGoal = goalCount;
  const newGoal = normalizeGoalValue(goalInput.value);
  syncGoalSelectValue(newGoal);

  if (newGoal === previousGoal) return;

  isSavingGoal = true;
  goalInput.disabled = true;

  const ok = await runBackgroundTask({
    pendingText: `목표 스티커(${newGoal}개) 반영 중...`,
    doneText: `목표 스티커 ${newGoal}개 반영 완료!`,
    failText: '목표 스티커 저장에 실패했습니다.',
    requestPayload: {
      action: 'updateGoal',
      goalCount: newGoal
    },
    onAfterFinally: () => {
      isSavingGoal = false;
      goalInput.disabled = false;
    }
  });

  if (!ok) {
    syncGoalSelectValue(previousGoal);
  }
}

if (goalInput) {
  goalInput.addEventListener('change', () => { flipField(goalInput); handleGoalChangeImmediate(); });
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

    const ok = await runBackgroundTask({
      pendingText: '보상 상품 설정 반영 중...',
      doneText: '보상 상품 설정 반영 완료!',
      failText: '보상 상품 저장에 실패했습니다.',
      requestPayload: {
        action: 'updateRewards',
        rewards: updatedRewards
      }
    });

    if (ok) {
      isRewardsEditMode = false;
      rewardsDraftSnapshot = {};
      renderMilestoneInputs();
    }
  });
}

function stepNewTipDelta(direction) {
  if (!newTipDelta) return;
  const parsed = parseInt(String(newTipDelta.value || '+1'), 10);
  const nextVal = stepNonZeroDelta(parsed, direction);
  if (parsed !== nextVal) flipField(newTipDelta);
  newTipDelta.value = nextVal > 0 ? `+${nextVal}` : `${nextVal}`;
}

if (newTipMinusBtn) {
  newTipMinusBtn.addEventListener('click', () => stepNewTipDelta(-1));
}

if (newTipPlusBtn) {
  newTipPlusBtn.addEventListener('click', () => stepNewTipDelta(1));
}

window.stepTipItemDelta = function(index, direction) {
  if (!isTipsEditMode || !stickerTips[index] || stickerTips[index].isDeleted) return;
  const current = parseInt(String(stickerTips[index].delta), 10);
  const nextVal = stepNonZeroDelta(current, direction);
  const formatted = nextVal > 0 ? `+${nextVal}` : `${nextVal}`;
  stickerTips[index].delta = formatted;
  const field = tipsList.children[index]?.querySelector('.tip-delta-input');
  if (field && field.value !== formatted) {
    field.value = formatted;
    flipField(field);
    updateTipsCountDisplay();
  }
};

function insertNewTipAtGroupBottom(newTipItem) {
  const sign = getTipDirectionSign(newTipItem.delta);
  let targetInsertIdx = stickerTips.length;

  for (let i = 0; i < stickerTips.length; i++) {
    const itemSign = getTipDirectionSign(stickerTips[i] && stickerTips[i].delta);
    if (itemSign === sign) {
      targetInsertIdx = i + 1;
    }
  }

  stickerTips.splice(targetInsertIdx, 0, newTipItem);
}

function renderTips() {
  ensureTipsCardPencilButton();
  ensureTipsAddBoxStructure();
  updateTipsCountDisplay();
  if (!tipsList) return;
  tipsList.innerHTML = '';

  if (stickerTips.length === 0) {
    tipsList.innerHTML = '<p class="empty-msg">등록된 TIP 항목이 없습니다. 상단 수정 버튼을 눌러 새 TIP을 추가하세요.</p>';
    return;
  }

  stickerTips.forEach((tip, idx) => {
    const isDeleted = Boolean(tip.isDeleted);
    const isUnsaved = Boolean(tip.isUnsaved) && !isDeleted;
    const isEditing = isTipsEditMode && !isDeleted;
    const rowClasses = ['item-row'];
    if (isDeleted) {
      rowClasses.push('tip-deleted');
    } else if (isUnsaved) {
      rowClasses.push('tip-unsaved');
    } else if (isEditing) {
      rowClasses.push('tip-editing');
    }

    const row = document.createElement('div');
    row.className = rowClasses.join(' ');

    const contentHtml = isEditing
      ? `
        <div class="tip-edit-inputs">
          <input type="text" class="tip-text-input" value="${escapeHtml(tip.text)}" onchange="updateTipDraft(${idx}, 'text', this.value)" placeholder="TIP 내용" /><div class="tip-stepper-group" aria-label="TIP 스티커 수치 조절"><button type="button" class="tip-step-btn" aria-label="TIP 수치 감소" onclick="stepTipItemDelta(${idx}, -1)">−</button><input type="text" class="tip-delta-input" value="${escapeHtml(tip.delta)}" onchange="updateTipDraft(${idx}, 'delta', this.value)" title="0 제외" placeholder="+1" /><button type="button" class="tip-step-btn" aria-label="TIP 수치 증가" onclick="stepTipItemDelta(${idx}, 1)">+</button></div>
        </div>
      `
      : `
        <div class="tip-readonly-line">
          <span class="tip-readonly-title">${escapeHtml(tip.text)}</span>
          <span class="tip-delta-pill">${escapeHtml(tip.delta)}</span>
        </div>
      `;

    const actionGroupHtml = isTipsEditMode
      ? `
        <div class="action-group">
          <button type="button" class="btn-action ${isDeleted ? 'btn-approve' : 'btn-reject'}" onclick="deleteTipItem(${idx})">${isDeleted ? '삭제 취소' : '삭제'}</button>
        </div>
      `
      : '';

    row.innerHTML = `
      <div class="tip-edit-row">
        ${contentHtml}
        ${actionGroupHtml}
      </div>
    `;

    tipsList.appendChild(row);
  });
}

window.updateTipDraft = function(index, field, value) {
  if (!isTipsEditMode || !stickerTips[index] || stickerTips[index].isDeleted) return;
  if (field === 'text') {
    stickerTips[index].text = String(value || '');
  } else if (field === 'delta') {
    stickerTips[index].delta = formatDeltaValue(value);
    updateTipsCountDisplay();
  }
};

window.deleteTipItem = function(index) {
  if (!isTipsEditMode || !stickerTips[index]) return;
  const nextDeleted = !stickerTips[index].isDeleted;
  stickerTips[index].isDeleted = nextDeleted;
  stickerTips[index].isEditing = !nextDeleted;
  renderTips();

  if (nextDeleted) {
    showToast('삭제 예정으로 표시되었습니다. "스티커 TIP 저장하기"를 눌러 DB에 반영하세요.', TOAST_DURATION_MS);
  } else {
    showToast('삭제 표시가 취소되었습니다.', TOAST_DURATION_MS);
  }
};

if (addTipForm) {
  addTipForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!isTipsEditMode) return;
    const text = newTipText.value.trim();
    const delta = formatDeltaValue(newTipDelta.value);
    if (!text) return;

    insertNewTipAtGroupBottom({ text, delta, isEditing: true, isUnsaved: true, isDeleted: false });
    newTipText.value = '';
    newTipDelta.value = '+1';
    renderTips();
    showToast('TIP이 추가되었습니다. "스티커 TIP 저장하기"를 눌러 DB에 저장하세요.', TOAST_DURATION_MS);
  });
}

if (saveTipsBtn) {
  saveTipsBtn.addEventListener('click', async () => {
    const preparedTips = [];

    for (let i = 0; i < stickerTips.length; i++) {
      const tipItem = stickerTips[i];
      if (!tipItem || tipItem.isDeleted) continue;
      const tVal = String(tipItem.text || '').trim();
      const dVal = formatDeltaValue(tipItem.delta || '+1');
      if (tVal) {
        preparedTips.push({ text: tVal, delta: dVal });
      }
    }

    const ok = await runBackgroundTask({
      pendingText: '스티커 TIP 반영 중...',
      doneText: '스티커 TIP 저장 완료!',
      failText: '스티커 TIP 저장에 실패했습니다.',
      requestPayload: {
        action: 'updateStickerTips',
        stickerTips: preparedTips
      }
    });

    if (ok) {
      isTipsEditMode = false;
      tipsDraftSnapshot = null;
      stickerTips = stickerTips.map(t => ({ ...t, isEditing: false, isUnsaved: false }));
      renderTips();
    }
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

function getFilteredApprovedStudents() {
  const query = approvedSearchQuery.trim().toLowerCase();
  if (!query) return approvedStudents;
  return approvedStudents.filter(s => {
    const nameMatch = String(s.name || '').toLowerCase().includes(query);
    const idMatch = String(s.username || '').toLowerCase().includes(query);
    const memoMatch = String(s.memo || '').toLowerCase().includes(query);
    return nameMatch || idMatch || memoMatch;
  });
}

function getFilteredDangerStudents() {
  const allStudents = [...pendingStudents, ...approvedStudents];
  const query = dangerSearchQuery.trim().toLowerCase();
  if (!query) return allStudents;
  return allStudents.filter(s => {
    const nameMatch = String(s.name || '').toLowerCase().includes(query);
    const idMatch = String(s.username || '').toLowerCase().includes(query);
    return nameMatch || idMatch;
  });
}

function syncPendingSelectionUI(filteredStudents = getFilteredPendingStudents()) {
  const selectedCount = selectedPendingUsernames.size;
  const canShowSelectAll = filteredStudents.length > 0;

  if (pendingSelectedCount) {
    setCounterText(pendingSelectedCount, `선택 ${selectedCount}명`);
    pendingSelectedCount.classList.toggle('hidden', selectedCount === 0);
  }
  if (selectAllPendingBtn) {
    selectAllPendingBtn.classList.toggle('hidden', !canShowSelectAll);
    if (!canShowSelectAll || isBulkPendingRunning) {
      selectAllPendingBtn.disabled = true;
      selectAllPendingBtn.textContent = '전체 선택';
    } else {
      selectAllPendingBtn.disabled = false;
      const allFilteredSelected = filteredStudents.every(s => selectedPendingUsernames.has(String(s.username)));
      selectAllPendingBtn.textContent = allFilteredSelected ? '전체 해제' : '전체 선택';
    }
  }
  const hasSelection = selectedCount > 0;
  if (approveSelectedPendingBtn) {
    approveSelectedPendingBtn.classList.toggle('hidden', !hasSelection);
    approveSelectedPendingBtn.disabled = isBulkPendingRunning;
  }
  if (rejectSelectedPendingBtn) {
    rejectSelectedPendingBtn.classList.toggle('hidden', !hasSelection);
    rejectSelectedPendingBtn.disabled = isBulkPendingRunning;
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

if (approvedSearchInput) {
  approvedSearchInput.addEventListener('input', (e) => {
    approvedSearchQuery = e.target.value || '';
    syncBatchStickerUI();
    renderApprovedList();
  });
}

if (dangerSearchInput) {
  dangerSearchInput.addEventListener('input', (e) => {
    dangerSearchQuery = e.target.value || '';
    renderDangerList();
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
  if (targets.length === 0 || isBulkPendingRunning) return;

  const isApprove = decision === 'APPROVE';
  const actionLabel = isApprove ? '승인' : '거절';
  const confirmed = confirm(`선택한 항목 ${targets.length}명을 ${actionLabel} 처리할까요?`);
  if (!confirmed) return;

  isBulkPendingRunning = true;
  syncPendingSelectionUI();

  const taskBanner = createStatusTask(`선택 항목 ${actionLabel} 중...`);

  let successCount = 0;
  let stoppedWithError = false;

  try {
    for (let i = 0; i < targets.length; i++) {
      const username = targets[i];
      taskBanner.update(`선택 항목 ${actionLabel} 중... (${i + 1}/${targets.length})`);

      const res = await callApi({
        action: 'setStudentApproval',
        username,
        decision,
        token: adminToken
      });

      if (!res || typeof res !== 'object') {
        throw new Error('응답 데이터를 읽을 수 없습니다.');
      }

      if (res.status === 'unauthorized') {
        taskBanner.fail('인증이 만료되었습니다.', TOAST_DURATION_MS);
        logout(res.message || '인증이 만료되었습니다.', { skipConfirm: true });
        return;
      }

      if (res.status !== 'success') {
        stoppedWithError = true;
        taskBanner.fail(res.message || `선택 항목 ${actionLabel}에 실패했습니다.`, TOAST_DURATION_MS);
        break;
      }

      successCount += 1;
      selectedPendingUsernames.delete(username);
    }

    if (successCount > 0 || stoppedWithError) {
      await loadAdminData({ silent: true });
    }

    if (!stoppedWithError && successCount > 0) {
      taskBanner.complete(`선택 항목 ${successCount}명 ${actionLabel} 완료!`, TOAST_DURATION_MS);
    }
  } catch (err) {
    console.error(err);
    taskBanner.fail((err && err.message) || `선택 항목 ${actionLabel} 중 오류가 발생했습니다.`, TOAST_DURATION_MS);
  } finally {
    isBulkPendingRunning = false;
    syncPendingSelectionUI();
    renderPendingList();
  }
}

if (approveSelectedPendingBtn) {
  approveSelectedPendingBtn.addEventListener('click', () => processSelectedPendingDecision('APPROVE'));
}

if (rejectSelectedPendingBtn) {
  rejectSelectedPendingBtn.addEventListener('click', () => processSelectedPendingDecision('REJECT'));
}

function renderAll() {
  renderPendingList();
  renderApprovedList();
  renderDangerList();
}

function renderPendingList() {
  if (pendingCount) setCounterText(pendingCount, `${pendingStudents.length}명`);
  if (pendingDetailCount) setCounterText(pendingDetailCount, `${pendingStudents.length}명`);
  if (!pendingList) return;
  pendingList.innerHTML = '';

  const filtered = getFilteredPendingStudents();
  syncPendingSelectionUI(filtered);

  if (pendingStudents.length === 0) {
    pendingList.innerHTML = '<p class="empty-msg">승인 대기 중인 학생이 없습니다.</p>';
    return;
  }

  if (filtered.length === 0) {
    pendingList.innerHTML = `<p class="empty-msg">'${escapeHtml(pendingSearchQuery.trim())}'에 해당하는 대기 학생이 없습니다.</p>`;
    return;
  }

  filtered.forEach(s => {
    const uname = String(s.username);
    const isChecked = selectedPendingUsernames.has(uname);
    const row = document.createElement('div');
    row.className = `item-row${isChecked ? ' is-checked' : ''}`;
    row.innerHTML = `
      <div class="item-meta">
        <label class="pending-check-label">
          <input
            type="checkbox"
            class="pending-checkbox"
            ${isChecked ? 'checked' : ''}
            ${isBulkPendingRunning ? 'disabled' : ''}
            onchange="togglePendingStudentSelect('${escapeJs(uname)}', this.checked)"
          />
          <span class="item-title-line">
            <span class="item-name marquee-viewport" data-marquee="true">
              <span class="marquee-track">
                <span class="marquee-text">${escapeHtml(s.name)}</span>
                <span class="marquee-text marquee-clone" aria-hidden="true"></span>
              </span>
            </span>
            <span class="item-id marquee-viewport" data-marquee="true">
              <span class="marquee-track">
                <span class="marquee-text">@${escapeHtml(uname)}</span>
                <span class="marquee-text marquee-clone" aria-hidden="true"></span>
              </span>
            </span>
          </span>
        </label>
        <span class="item-sub marquee-viewport" data-marquee="true">
          <span class="marquee-track">
            <span class="marquee-text">신청일: ${escapeHtml(s.createdAt || '-')}</span>
            <span class="marquee-text marquee-clone" aria-hidden="true"></span>
          </span>
        </span>
      </div>
      <div class="action-group">
        <button type="button" class="btn-action btn-approve" ${isBulkPendingRunning ? 'disabled' : ''} onclick="decideApproval('${escapeJs(uname)}', '${escapeJs(s.name)}', 'APPROVE')">승인</button>
        <button type="button" class="btn-action btn-reject" ${isBulkPendingRunning ? 'disabled' : ''} onclick="decideApproval('${escapeJs(uname)}', '${escapeJs(s.name)}', 'REJECT')">거절</button>
      </div>
    `;
    pendingList.appendChild(row);
  });

  requestAnimationFrame(updateAllMarquees);
}

window.decideApproval = async function(username, displayName, decision) {
  const isApprove = decision === 'APPROVE';
  const actionLabel = isApprove ? '승인' : '거절';
  const labelName = displayName || `@${username}`;
  if (!confirm(`${labelName} 학생 계정을 ${actionLabel}할까요?`)) return;

  await runBackgroundTask({
    pendingText: `${labelName} ${actionLabel} 중...`,
    doneText: `${labelName} ${actionLabel} 완료!`,
    failText: `${labelName} ${actionLabel}에 실패했습니다.`,
    requestPayload: {
      action: 'setStudentApproval',
      username,
      decision
    },
    onSuccess: () => {
      selectedPendingUsernames.delete(String(username));
    }
  });
};

const renameDialog = document.getElementById('renameDialog');
const nameField = document.getElementById('renameInput');
const nameError = document.getElementById('renameError');
const nameSubmit = document.getElementById('renameSave');
const nameCancel = document.getElementById('renameCancel');
let renameTimer = null;
let nameRevision = 0;
const nameVersions = new Map();

function closeRenameDialog(syncHistory = true) {
  if (!renameDialog.open || renameTimer !== null) return;
  renameDialog.classList.add('is-closing');
  if (syncHistory) syncModalHistoryBack('rename');
  renameTimer = setTimeout(() => renameDialog.close(), 240);
}

document.getElementById('renameOpen').onclick = () => {
  if (!memoTarget || memoSave.disabled || memoCloseTimer !== null) return;
  const student = approvedStudents.find(s => s.username === memoTarget.username);
  if (!student) return;
  nameField.value = student.name;
  nameError.textContent = '';
  document.getElementById('renameStudent').textContent = '학생 아이디 @' + student.username;
  renameDialog.showModal();
  pushModalHistoryState('rename');
  nameField.select();
};
nameCancel.onclick = () => closeRenameDialog();
renameDialog.addEventListener('cancel', event => {
  event.preventDefault();
  if (!nameSubmit.disabled) closeRenameDialog();
});
renameDialog.addEventListener('click', event => {
  if (event.target !== renameDialog || nameSubmit.disabled) return;
  const box = renameDialog.getBoundingClientRect();
  if (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom) closeRenameDialog();
});
renameDialog.addEventListener('close', () => {
  clearTimeout(renameTimer);
  renameTimer = null;
  renameDialog.classList.remove('is-closing');
  nameField.value = '';
  nameError.textContent = '';
});
document.getElementById('renameForm').addEventListener('submit', async event => {
  event.preventDefault();
  if (!memoTarget || nameSubmit.disabled || renameTimer !== null) return;
  const name = nameField.value.trim();
  if (!name || name.startsWith('=')) {
    nameError.textContent = '이름을 입력해 주세요. 등호로 시작할 수 없습니다.';
    nameField.focus();
    return;
  }
  const target = memoTarget;
  const token = adminToken;
  nameSubmit.disabled = nameCancel.disabled = nameField.readOnly = true;
  nameSubmit.textContent = '저장 중…';
  nameError.textContent = '';
  try {
    const res = await callApi({action:'renameStudent', token, username:target.username, name});
    if (token !== adminToken || target !== memoTarget) return;
    if (res.status === 'unauthorized') return logout(res.message, {skipConfirm:true});
    if (res.status !== 'success') throw new Error(res.message || '이름을 변경하지 못했습니다.');
    const current = approvedStudents.find(s => s.username === target.username);
    if (current) current.name = res.name;
    target.name = res.name;
    nameVersions.set(target.username, ++nameRevision);
    document.getElementById('memoTitle').textContent = res.name + ' · 비고 메모';
    approvedStudents = sortApprovedByKorean(approvedStudents);
    renderApprovedList();
    renderDangerList();
    closeRenameDialog();
  } catch (err) {
    if (token === adminToken && target === memoTarget) nameError.textContent = err.message;
  } finally {
    nameSubmit.disabled = nameCancel.disabled = nameField.readOnly = false;
    nameSubmit.textContent = '변경하기';
  }
});

const memoDialog = document.getElementById('memoDialog');
const memoInput = document.getElementById('memoInput');
const memoSave = document.getElementById('memoSave');
const memoError = document.getElementById('memoError');
let memoTarget = null;
let memoCloseTimer = null;
function closeMemoEditor(syncHistory = true) {
  if (!memoDialog.open || memoCloseTimer !== null) return;
  memoDialog.classList.add('is-closing');
  if (syncHistory) syncModalHistoryBack('memo');
  memoCloseTimer = setTimeout(() => {
    memoDialog.close();
    memoCloseTimer = null;
  }, 240);
}

function studentLabel(s) {
  return (s.name || s.username) + (s.memo ? ' (' + s.memo + ')' : '');
}
function openMemoEditor(s) {
  memoTarget = s;
  document.getElementById('memoTitle').textContent = (s.name || s.username) + ' · 비고 메모';
  memoInput.value = s.memo || '';
  memoError.textContent = '';
  memoDialog.showModal();
  pushModalHistoryState('memo');
  memoInput.focus();
}
document.getElementById('memoCancel').onclick = () => closeMemoEditor();
memoDialog.addEventListener('click', e => {
  if (e.target !== memoDialog || memoSave.disabled) return;
  const box = memoDialog.getBoundingClientRect();
  if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) closeMemoEditor();
});
memoDialog.addEventListener('cancel', e => {
  e.preventDefault();
  if (!memoSave.disabled) closeMemoEditor();
});
memoDialog.addEventListener('close', () => {
  clearTimeout(memoCloseTimer);
  memoCloseTimer = null;
  memoDialog.classList.remove('is-closing');
  memoTarget = null;
  memoInput.value = '';
  memoError.textContent = '';
});
document.getElementById('memoForm').addEventListener('submit', async e => {
  e.preventDefault();
  if (!memoTarget || memoSave.disabled || memoCloseTimer !== null) return;
  document.getElementById("memoCancel").disabled = true;
  const target = memoTarget;
  const token = adminToken;
  memoSave.disabled = true;
  memoInput.readOnly = true;
  memoSave.textContent = '저장 중…';
  memoError.textContent = '';
  try {
    const res = await callApi({action:'saveAdminMemo',token,username:target.username,memo:memoInput.value.trim()});
    if (token !== adminToken) return;
    if (res.status === 'unauthorized') return logout(res.message,{skipConfirm:true});
    if (res.status !== 'success') throw new Error(res.message || '저장하지 못했습니다.');
    const current = approvedStudents.find(s => s.username === target.username);
    if (current) current.memo = res.memo;
    if (activeCategory === 'activity') drawActivity();
    if (memoTarget === target) closeMemoEditor();
    renderApprovedList();
    showToast(res.memo ? '메모를 저장했습니다.' : '메모를 지웠습니다.');
  } catch (err) {
    if (memoTarget === target) memoError.textContent = err.message;
  } finally {
    document.getElementById("memoCancel").disabled = false;
    memoSave.disabled = false;
    memoInput.readOnly = false;
    memoSave.textContent = '저장';
  }
});

function studentInitial(student) {
  const name = String(student.name || student.username || '').trim().normalize('NFC');
  const code = name.charCodeAt(0) - 0xac00;
  const first = code >= 0 && code < 11172 ? 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'[Math.floor(code / 588)] : name[0];
  const plain = ({'ㄲ':'ㄱ','ㄸ':'ㄷ','ㅃ':'ㅂ','ㅆ':'ㅅ','ㅉ':'ㅈ'})[first] || first;
  if (plain && 'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ'.includes(plain)) return plain;
  if (/^[a-z]/i.test(name)) return 'abc';
  return /^[0-9]/.test(name) ? '123' : '기타';
}

function renderInitialGroups(entries) {
  if (!entries.length) return;
  const groups = new Map();
  for (const [student, row] of entries) {
    const key = studentInitial(student);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(row);
  }
  for (const key of [...'ㄱㄴㄷㄹㅁㅂㅅㅇㅈㅊㅋㅌㅍㅎ','abc','123','기타']) {
    const rows = groups.get(key);
    if (!rows) continue;
    const section = document.createElement('section');
    section.className = 'initial-group card-list';
    const heading = document.createElement('h4');
    heading.textContent = key + ' · ' + rows.length + '명';
    section.append(heading, ...rows);
    approvedList.append(section);
  }
}

function renderApprovedList() {
  clearTimeout(modeExitTimer);
  modeExitTimer = null;
  if (approvedList) approvedList.inert = false;
  if (approvedCount) setCounterText(approvedCount, `${approvedStudents.length}명`);
  if (!approvedList) return;
  approvedRows.clear();
  approvedList.innerHTML = '';
  if (rewardView) return renderRewardView();

  if (approvedStudents.length === 0) {
    approvedList.innerHTML = '<p class="empty-msg">승인된 학생이 아직 없습니다.</p>';
    return;
  }

  const filtered = getFilteredApprovedStudents();
  if (filtered.length === 0) {
    approvedList.innerHTML = `<p class="empty-msg">'${escapeHtml(approvedSearchQuery.trim())}'에 해당하는 승인 학생이 없습니다.</p>`;
    return;
  }

  const entries = [];
  filtered.forEach(s => {
    const uname = String(s.username);
    const displayName = String(s.name || uname);
    const rewardCounts = getRewardCounts(s);
    const ownedCount = rewardCounts.unused;
    const isBatchChecked = isBatchStickerOpen && selectedBatchUsernames.has(uname);
    const row = document.createElement('div');
    row.className = `item-row student-manage-row${isBatchChecked ? ' is-checked' : ''}`;
    row.dataset.username = uname;

    row.innerHTML = `
      <div class="student-main-top">
        <div class="student-name-group">
          ${isBatchStickerOpen ? `
            <input
              type="checkbox"
              class="pending-checkbox"
              ${isBatchChecked ? 'checked' : ''}
              ${isBatchStickerRunning ? 'disabled' : ''}
              aria-label="${escapeHtml(displayName)} 일괄 수정 선택"
              onchange="toggleBatchStudentSelect('${escapeJs(uname)}', this.checked)"
            />
          ` : ''}
          <div class="item-meta">
            <div class="item-title-line">
              <span class="student-name-note">
                <span class="student-name-anchor">
                  <span class="item-name">${escapeHtml(displayName)}</span>
                  ${isBatchStickerOpen ? '' : `
                    <button type="button" class="memo-trigger" title="비고 메모" aria-label="${escapeHtml(displayName)} 비고 메모" aria-haspopup="dialog" aria-controls="memoDialog">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true">
                        <path d="M3 21l1.2-5.2L17 3a2.1 2.1 0 0 1 3 0l1 1a2.1 2.1 0 0 1 0 3L8.2 19.8 3 21Z"/>
                        <path d="m14.5 5.5 4 4M4.2 15.8l4 4"/>
                      </svg>
                    </button>
                  `}
                </span>
              </span>
              <span class="student-badges-inline">
                <span class="sticker-badge" aria-live="polite">보유 스티커 ${Number(s.stickers)}개</span>
                <span class="owned-reward-badge">보유 상품 ${ownedCount}개</span>
              </span>
            </div>
            ${isBatchStickerOpen ? '' : '<button type="button" class="btn-outline btn-sm milestone-reset hidden">100개 달성 · 기록 초기화</button>'}
            <span class="item-sub student-id-line">
              <span>@${escapeHtml(uname)}</span>
              ${!s.memo ? '' : isBatchStickerOpen
                ? `<span class="student-note-text">(${escapeHtml(s.memo)})</span>`
                : `<button type="button" class="student-note-text" title="메모 수정" aria-haspopup="dialog" aria-controls="memoDialog">(${escapeHtml(s.memo)})</button>`}
              <span class="student-last-change">· 최근 변동: ${escapeHtml(s.updatedAt || '-')}</span>
            </span>
          </div>
        </div>

        ${isBatchStickerOpen ? '' : `
          <div class="student-controls-group">
            <button
              type="button"
              class="btn-sticker-change" aria-haspopup="dialog" aria-controls="stickerModal"
              ${isBatchStickerRunning ? 'disabled' : ''}
              onclick="toggleStickerDrawer('${escapeJs(uname)}')"
            >스티커 변경</button>
            <button
              type="button"
              class="btn-reward-toggle"
              ${isBatchStickerRunning ? 'disabled' : ''}
              onclick="openRewardModal('${escapeJs(uname)}')"
            >상품 (미사용 ${rewardCounts.unused} / 사용 ${rewardCounts.used})</button>
            <button
              type="button"
              class="btn-history-clock"
              ${isBatchStickerRunning ? 'disabled' : ''}
              onclick="openHistoryModal('${escapeJs(uname)}')"
              aria-label="${escapeHtml(displayName)} 스티커 히스토리 보기"
              title="스티커 부여/회수 히스토리"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="9" />
                <polyline points="12 7 12 12 15.5 14" />
              </svg>
            </button>
            <button
              type="button"
              class="btn-history-clock btn-password-lock"
              ${isBatchStickerRunning ? 'disabled' : ''}
              onclick="openStudentPasswordModal('${escapeJs(uname)}', '${escapeJs(displayName)}')"
              aria-label="${escapeHtml(displayName)} 비밀번호 조회"
              title="학생 비밀번호 조회"
            >
              <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="4" y="11" width="16" height="10" rx="2" />
                <path d="M8 11V7a4 4 0 0 1 8 0v4" />
              </svg>
            </button>
          </div>
        `}
      </div>

    `;

    if (isBatchStickerOpen) {
      row.classList.add('batch-selectable');
      row.addEventListener('click', event => {
        if (isBatchStickerRunning || event.target.closest('input,button,a,label')) return;
        row.querySelector('.pending-checkbox').click();
      });
    } else {
      const reset = row.querySelector('.milestone-reset');
      if (reset) reset.onclick = () => window.confirmResetStudentRecords(uname, displayName);
    }
    const memoButton = row.querySelector('.memo-trigger');
    if (memoButton) memoButton.onclick = () => openMemoEditor(s);
    const memoText = row.querySelector('button.student-note-text');
    if (memoText) memoText.onclick = () => openMemoEditor(s);
    approvedRows.set(uname, row);
    entries.push([s,row]);
    paintStickerCount(row, s);
  });
  renderInitialGroups(entries);

  requestAnimationFrame(updateAllMarquees);
}

window.toggleStickerDrawer = function(username) {
  if (isBatchStickerOpen || isBatchStickerRunning || stickerClosing || openStickerDrawerUsername) return;
  const student = approvedStudents.find(s => String(s.username) === username);
  if (!student) return;
  openStickerDrawerUsername = username;
  stickerOpener = document.activeElement;
  const draft = getStickerDraft(username);
  syncStickerPopupCounts();
  stickerReason.replaceChildren(...getReasonOptions().map(value => new Option(value, value)));
  stickerReason.value = draft.reason;
  stickerCustom.value = draft.customReason;
  stickerCustom.classList.toggle('hidden', draft.reason !== CUSTOM_REASON_OPTION);
  updateStickerAmount(draft.delta);
  stickerModal.classList.remove('hidden', 'is-closing');
  dashboardSection.inert = true;
  pushModalHistoryState('sticker');
  stickerReason.focus({preventScroll:true});
};

function syncStickerPopupCounts() {
  const username = openStickerDrawerUsername;
  if (!username) return;
  const student = approvedStudents.find(s => String(s.username) === username);
  if (!student) return closeStickerModal();
  const pending = pendingStickerCounts.get(username);
  const count = pending?.count ?? student.stickers;
  const owned = getOwnedRewardCount(student);
  setCounterText(document.getElementById('stickerStudent'), 
    (student.name || username) + ' (@' + username + ') · 보유 스티커 ' + count +
    '개 · 보유 상품 ' + owned + '개' + (pending ? ' · 저장 중 ' + pending.size + '건' : ''), 'popup:'+username);
}

const stickerModal = document.getElementById('stickerModal');
const stickerReason = document.getElementById('stickerReason');
const stickerCustom = document.getElementById('stickerCustom');
const stickerDelta = document.getElementById('stickerDelta');
const stickerApply = document.getElementById('stickerApply');
let stickerOpener = null;
let stickerClosing = null;

function closeStickerModal(immediate = false, syncHistory = true) {
  if (!immediate && (!openStickerDrawerUsername || stickerClosing)) return;
  clearTimeout(stickerClosing);
  openStickerDrawerUsername = null;
  function finish() {
    stickerClosing = null;
    stickerModal.classList.add('hidden');
    stickerModal.classList.remove('is-closing');
    dashboardSection.inert = false;
    stickerCustom.value = '';
    if (!immediate && stickerOpener?.isConnected) stickerOpener.focus({preventScroll:true});
    stickerOpener = null;
  }
  if (immediate) finish();
  else {
    stickerModal.classList.add('is-closing');
    stickerClosing = setTimeout(finish, 240);
  }
  if (syncHistory) syncModalHistoryBack('sticker');
}

function updateStickerAmount(value) {
  if (!openStickerDrawerUsername) return;
  const draft = getStickerDraft(openStickerDrawerUsername);
  draft.delta = normalizeNonZeroDelta(value, draft.delta);
  const label = draft.delta > 0 ? '+' + draft.delta : String(draft.delta);
  setCounterText(stickerDelta, label);
  stickerDelta.classList.toggle('is-plus', draft.delta > 0);
  stickerDelta.classList.toggle('is-minus', draft.delta < 0);
  setCounterText(stickerApply, '해당 스티커로 반영하기 (' + label + ')');
}

document.getElementById('closeSticker').onclick = () => closeStickerModal();
stickerModal.onclick = e => { if (e.target === stickerModal) closeStickerModal(); };
stickerReason.onchange = () => {
  if (!openStickerDrawerUsername) return;
  const draft = getStickerDraft(openStickerDrawerUsername);
  draft.reason = stickerReason.value;
  const custom = draft.reason === CUSTOM_REASON_OPTION;
  stickerCustom.classList.toggle('hidden', !custom);
  if (custom) return stickerCustom.focus();
  const tip = stickerTips.find(t => !t.isDeleted && t.text === draft.reason);
  const parsed = parseInt(tip?.delta, 10);
  if (parsed) updateStickerAmount(parsed);
};
stickerCustom.oninput = () => {
  if (openStickerDrawerUsername) getStickerDraft(openStickerDrawerUsername).customReason = stickerCustom.value;
};
function stepStickerAmount(direction) {
  if (openStickerDrawerUsername) updateStickerAmount(stepNonZeroDelta(getStickerDraft(openStickerDrawerUsername).delta, direction));
}
document.getElementById('stickerMinus').onclick = () => stepStickerAmount(-1);
document.getElementById('stickerPlus').onclick = () => stepStickerAmount(1);
stickerApply.onclick = async () => {
  const username = openStickerDrawerUsername;
  if (!username) return;
  const student = approvedStudents.find(s => String(s.username) === username);
  if (!student) return;
  await window.applyDraftStickerChange(username, student.name || username);
};


window.applyDraftStickerChange = async function(username, displayName) {
  const draft = getStickerDraft(username);
  const delta = normalizeNonZeroDelta(draft.delta, 1);
  const trimmedCustom = String(draft.customReason || '').trim();
  const reason = draft.reason === CUSTOM_REASON_OPTION
    ? (trimmedCustom || '기타')
    : (String(draft.reason || '').trim() || getReasonOptions()[0] || '참 잘했어요');

  const labelName = displayName || `@${username}`;
  const deltaText = delta > 0 ? `+${delta}` : `${delta}`;

  await runBackgroundTask({
    pendingText: `${labelName} 학생 스티커(${deltaText}) 반영 중...`,
    doneText: `${labelName} 스티커(${deltaText}) 반영 완료!`,
    failText: '스티커 반영에 실패했습니다.',
    requestPayload: {
      action: 'updateSticker',
      username,
      delta,
      reason
    }
  });
};

window.toggleStudentRewardStatus = async function(username, displayName, milestone, nextStatus) {
  const ms = Number(milestone);
  if (!username || !ms || pendingRewards.has(rewardKey(username, ms))) return;
  const student = approvedStudents.find(s => String(s.username) === username);
  const reward = student?.achievedRewards?.find(r => Number(r.milestone) === ms);
  if (!reward || reward.pending || String(reward.status).toUpperCase() === nextStatus) return;

  const isMarkingUsed = String(nextStatus).toUpperCase() === 'USED';
  const actionLabel = isMarkingUsed ? '사용 처리' : '미사용으로 변경';
  const labelName = displayName || `@${username}`;
  if (!confirm(`${labelName} 학생의 ${ms}개 달성 상품을 ${actionLabel}할까요?`)) return;

  enqueueRewards([{student, reward}], isMarkingUsed ? 'USED' : 'OWNED');
};

function renderDangerList() {
  if (!dangerStudentList) return;
  dangerStudentList.innerHTML = '';
  setCounterText(document.getElementById('dangerStudentCount'),  (pendingStudents.length + approvedStudents.length) + '명');

  const allStudents = [...pendingStudents, ...approvedStudents];
  if (allStudents.length === 0) {
    dangerStudentList.innerHTML = '<p class="empty-msg">삭제할 학생이 없습니다.</p>';
    if (deleteAllStudentsBtn) deleteAllStudentsBtn.disabled = true;
    return;
  }

  if (deleteAllStudentsBtn) deleteAllStudentsBtn.disabled = false;

  const filtered = getFilteredDangerStudents();
  if (filtered.length === 0) {
    dangerStudentList.innerHTML = `<p class="empty-msg">'${escapeHtml(dangerSearchQuery.trim())}'에 해당하는 학생이 없습니다.</p>`;
    return;
  }

  filtered.forEach(s => {
    const stickerCount = Number(s.stickers) || 0;
    const ownedCount = getOwnedRewardCount(s);
    const row = document.createElement('div');
    row.className = 'item-row danger-row';
    row.innerHTML = `
      <div class="item-meta">
        <div class="item-title-line">
          <span class="item-name marquee-viewport" data-marquee="true">
            <span class="marquee-track">
              <span class="marquee-text">${escapeHtml(s.name)}</span>
              <span class="marquee-text marquee-clone" aria-hidden="true"></span>
            </span>
          </span>
          <span class="student-badges-inline">
            <span class="sticker-badge">보유 스티커 ${stickerCount}개</span>
            <span class="owned-reward-badge">보유 상품 ${ownedCount}개</span>
          </span>
        </div>
        <span class="item-sub marquee-viewport" data-marquee="true">
          <span class="marquee-track">
            <span class="marquee-text">@${escapeHtml(s.username)}</span>
            <span class="marquee-text marquee-clone" aria-hidden="true"></span>
          </span>
        </span>
      </div>
      <div class="action-group">
        <button type="button" class="btn-danger-reset" onclick="confirmResetStudentRecords('${escapeJs(s.username)}', '${escapeJs(s.name)}')">기록 삭제</button>
        <button type="button" class="btn-danger-item" onclick="confirmDeleteSingleStudent('${escapeJs(s.username)}', '${escapeJs(s.name)}')">학생 삭제</button>
      </div>
    `;
    setCounterText(row.querySelector('.sticker-badge'), '보유 스티커 ' + stickerCount + '개', 'dangerCount:' + s.username);
    setCounterText(row.querySelector('.owned-reward-badge'), '보유 상품 ' + ownedCount + '개', 'dangerReward:' + s.username);
    dangerStudentList.appendChild(row);
  });

  requestAnimationFrame(updateAllMarquees);
}

window.confirmResetStudentRecords = function(username, displayName) {
  openDangerPasswordModal({
    type: 'resetRecords',
    username,
    name: displayName
  });
};

window.confirmDeleteSingleStudent = function(username, displayName) {
  openDangerPasswordModal({
    type: 'single',
    username,
    name: displayName
  });
};

if (deleteAllStudentsBtn) {
  deleteAllStudentsBtn.addEventListener('click', () => {
    const totalCount = pendingStudents.length + approvedStudents.length;
    if (totalCount === 0) return;

    openDangerPasswordModal({
      type: 'all',
      totalCount
    });
  });
}

function showToast(msg, durationMs = TOAST_DURATION_MS) {
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    toast.classList.add('hidden');
  }, durationMs);
}

function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeJs(str) {
  // Inline handlers use a single-quoted JS literal inside an HTML attribute.
  return escapeHtml(JSON.stringify(String(str ?? '')).slice(1,-1).replaceAll("'", "\\'"));
}

(async function bootstrapAdminSession() {
  ensureRewardsCardPencilButton();
  ensureTipsCardPencilButton();
  ensureTipsAddBoxStructure();
  renderMilestoneInputs();
  renderTips();

  const savedSession = readValidAdminSession();
  if (savedSession) {
    await enterDashboard(savedSession);
    hideLoadingScreen();
  } else {
    updateSessionCountdownDisplay();
    animateLoginSectionIn();
  }
})();

// 같은 입력 요소를 옮겨 화면 폭이 바뀌어도 선택 상태와 입력값을 유지한다.
const studentDesktop = window.matchMedia('(min-width: 1024px)');
function placeStudentControls() {
  const panel = categoryPanels.students;
  const sidebar = panel.querySelector('.student-sidebar');
  const switches = panel.querySelector('.batch-sticker-trigger-wrap');
  if (studentDesktop.matches) {
    sidebar.append(switches, batchStickerPanel, rewardTools);
  } else {
    panel.querySelector('.student-toolbar').append(switches, batchStickerPanel);
    approvedList.before(rewardTools);
    sidebar.scrollTop = 0;
  }
  syncActivityDayTop();
}
studentDesktop.addEventListener('change', placeStudentControls);
placeStudentControls();

// 상단 메뉴와 학생 도구 모음의 실제 높이에 맞춰 고정 위치를 조정한다.
function syncActivityDayTop() {
  if (!stickyDetailBar || !stickyDetailBar.offsetHeight) return;
  const top = parseFloat(getComputedStyle(stickyDetailBar).top) || 0;
  const menuBottom = Math.ceil(top + stickyDetailBar.offsetHeight + 6);
  if (categoryPanels.students) {
    const panel = categoryPanels.students;
    const toolbarHeight = panel.querySelector('.student-toolbar')?.offsetHeight || 0;
    panel.style.setProperty('--list-toolbar-top', menuBottom + 'px');
    panel.style.setProperty('--initial-top', (menuBottom + toolbarHeight + 4) + 'px');
  }
  const activity = categoryPanels.activity;
  const filterHeight = activity.querySelector('.activity-toolbar')?.offsetHeight || 0;
  activity.style.setProperty('--list-toolbar-top', menuBottom + 'px');
  activity.style.setProperty('--activity-day-top', (menuBottom + filterHeight + 12) + 'px');
}
if (stickyDetailBar && typeof ResizeObserver !== 'undefined') {
  const observer = new ResizeObserver(syncActivityDayTop);
  observer.observe(stickyDetailBar, {box:'border-box'});
  const toolbar = categoryPanels.students?.querySelector('.student-toolbar');
  if (toolbar) observer.observe(toolbar, {box:'border-box'});
  const filters = categoryPanels.activity.querySelector('.activity-toolbar');
  if (filters) observer.observe(filters, {box:'border-box'});
}
window.addEventListener('resize', syncActivityDayTop);
const activityEl = id => document.getElementById('activity' + id);
const activityLabels = {give:'스티커 지급', take:'스티커 회수', earn:'상품 발생', use:'상품 사용', undo:'사용 취소'};
let activityRows = [], activityVersion = 0, activityTimer, activityLimit = 50;
let activityReady = false;

function activityTime(value) {
  const parts = /^(\d{4})년\s*(\d+)월\s*(\d+)일\s*(오전|오후)\s*(\d+)시\s*(\d+)분/.exec(value);
  if (!parts) return {day:'', clock:value || '시간 미기록'};
  const [, y, m, d, period, h, min] = parts;
  const pad = n => String(n).padStart(2,'0');
  return {day:y+'-'+pad(m)+'-'+pad(d), clock:pad(Number(h)%12+(period==='오후'?12:0))+':'+pad(min)};
}

function activityRow([time, user, name, kind, amount, note]) {
  const {day,clock} = activityTime(time);
  const detail = ['give','take'].includes(kind)
    ? (amount > 0 ? '+' : '') + amount + '개' + (note ? ' · '+note : '')
    : amount + '개 달성 · ' + note;
  return {day, clock, user, name, kind, detail, search:(name+' @'+user+' '+detail).toLowerCase()};
}

function drawActivity() {
  const query = activityEl('Search').value.trim().toLowerCase();
  const type = activityEl('Type').value;
  const date = activityEl('Date').value;
  activityEl('Reset').classList.toggle('has-filters', Boolean(query || type || date));
  if (!activityReady) return;
  const memos = new Map(approvedStudents.map(s => [
    String(s.username).trim().toLowerCase(), String(s.memo || '').trim()
  ]));
  const rows = activityRows.filter(r => (!type || type === r.kind) && (!date || date === r.day) &&
    (r.search.includes(query) || memos.get(r.user)?.toLowerCase().includes(query)));
  setCounterText(activityEl('Count'), rows.length+'건');
  activityEl('Status').textContent = rows.length ? '' : activityRows.length ? '조건에 맞는 이력이 없습니다.' : '아직 기록된 이력이 없습니다.';
  const fragment = document.createDocumentFragment();
  function add(parent, tag, cls, text) {
    const el = document.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    parent.append(el);
    return el;
  }
  let day, group;
  for (const r of rows.slice(0, activityLimit)) {
    if (day !== r.day) {
      day = r.day;
      group = add(fragment,'section','activity-group');
      const [year, month, date] = day.split('-');
      add(group,'h4','activity-day',day ? year+'년 '+Number(month)+'월 '+Number(date)+'일' : '날짜 미기록');
    }
    const item = add(group,'article','activity-item');
    add(item,'span','activity-clock',r.clock);
    add(item,'span','activity-kind '+r.kind,activityLabels[r.kind]);
    const who = add(item,'div','activity-who');
    add(who,'strong','',r.name);
    const memo = memos.get(r.user);
    add(who,'small','', ' @'+r.user + (memo ? ' (' + memo + ')' : ''));
    add(item,'div','activity-detail',r.detail);
  }
  activityEl('List').replaceChildren(fragment);
  activityEl('More').classList.toggle('hidden',rows.length <= activityLimit);
}

function resetActivityFilters() {
  for (const key of ['Search','Type','Date']) activityEl(key).value = '';
  activityLimit = 50;
  drawActivity();
}
function clearActivity() {
  clearTimeout(activityTimer);
  activityVersion++;
  activityRows = [];
  activityReady = false;
  resetActivityFilters();
  activityEl('List').replaceChildren();
  activityEl('More').classList.add('hidden');
  activityEl('Count').textContent = '';
  activityEl('Status').textContent = '';
  activityEl('Loading').classList.add('hidden');
}
function scheduleActivity() {
  clearTimeout(activityTimer);
  activityTimer = setTimeout(() => {
    if (activeCategory === 'activity' && adminToken) void loadActivity();
  }, 250);
}
async function loadActivity() {
  clearTimeout(activityTimer);
  const version = ++activityVersion;
  const token = adminToken;
  const status = activityEl('Status');
  status.textContent = '';
  activityEl('Loading').classList.toggle('hidden', false);
  try {
    const res = await callApi({action:'getActivity',token});
    if (version !== activityVersion || token !== adminToken) return;
    if (res?.status === 'unauthorized') return logout(res.message,{skipConfirm:true});
    if (res?.status !== 'success' || !Array.isArray(res.events)) throw new Error('activity');
    activityRows = res.events.map(activityRow).reverse().sort((a,b) =>
      b.day.localeCompare(a.day) || b.clock.localeCompare(a.clock));
    activityReady = true;
    syncActivityDayTop();
    drawActivity();
  } catch {
    if (version === activityVersion && token === adminToken) {
      status.textContent = '이력을 불러오지 못했습니다. 상단 새로고침을 눌러 다시 시도해 주세요.';
    }
  } finally {
    if (version === activityVersion) activityEl('Loading').classList.add('hidden');
  }
}
for (const key of ['Search','Type','Date']) {
  activityEl(key).addEventListener('input', () => { activityLimit = 50; drawActivity(); });
}
activityEl('Reset').onclick = resetActivityFilters;
activityEl('More').onclick = () => { activityLimit += 50; drawActivity(); };

const changesDialog = document.getElementById('changesDialog');
const changesOpen = document.getElementById('changesOpen');
let changesTimer = null;
changesOpen.onclick = () => {
  if (!adminToken || activeCategory || changesDialog.open) return;
  changesDialog.querySelectorAll('details').forEach((item,i) => { item.open = i === 0; });
  changesDialog.showModal();
  changesDialog.querySelector('.changes-list').scrollTop = 0;
  pushModalHistoryState('changes');
};
function closeChanges(syncHistory = true) {
  if (!changesDialog.open || changesTimer !== null) return;
  changesDialog.classList.add('is-closing');
  changesTimer = setTimeout(() => {
    changesDialog.close();
    if (syncHistory) syncModalHistoryBack('changes');
  }, 240);
}
changesDialog.addEventListener('close', () => {
  clearTimeout(changesTimer);
  changesTimer = null;
  changesDialog.classList.remove('is-closing');
});
document.getElementById('changesClose').onclick = () => closeChanges();
changesDialog.addEventListener('cancel', e => { e.preventDefault(); closeChanges(); });
changesDialog.addEventListener('click', e => {
  if (e.target !== changesDialog) return;
  const box = changesDialog.getBoundingClientRect();
  if (e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) closeChanges();
});
