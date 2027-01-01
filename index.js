// ★ 배포한 Google Apps Script 웹 앱 URL을 입력하세요.
const GAS_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxP3PiboebyqRklmB47mRBmz6iDHx_MznplEakZybpEjY-AX6ZedthyU2Bsah4lOr-ATg/exec';
const STUDENT_SESSION_STORAGE_KEY = 'mymelody_sticker_student_session_v1';
const STICKER_IMG_SRC = './mymelody.png';
const MILESTONE_STICKER_IMG_SRC = './con.png';
const GIFT_UNLOCKED_GIF_SRC = './gift.gif';
const LOADING_GIFS = [
  './loading1.gif',
  './loading2.gif',
  './loading3.gif',
  './loading4.gif',
  './loading5.gif'
];
const ALL_MEDIA_ASSETS = [
  STICKER_IMG_SRC,
  MILESTONE_STICKER_IMG_SRC,
  GIFT_UNLOCKED_GIF_SRC,
  ...LOADING_GIFS
];
const MEDIA_CACHE_NAME = 'mymelody_sticker_media_cache_v1';
const MEDIA_DB_NAME = 'mymelody_sticker_media_db_v1';
const MEDIA_DB_STORE = 'images';

const DEFAULT_STICKER_TIPS = [
  { text: '수업 태도가 좋은 학생', delta: '+1' },
  { text: '대답을 잘 하는 학생', delta: '+1' },
  { text: '단어/시험/문제 풀이에서 100점 맞은 학생', delta: '+1' },
  { text: '(100점이 없을 경우, 반에서 가장 높은 점수를 맞은 학생)', delta: '+1' },
  { text: '영어 학습에 큰 성장을 보인 학생', delta: '+1' },
  { text: '어려워하는 또래 친구의 학습을 도와주는 학생', delta: '+1' },
  { text: '시험에 대해 모두가 재시가 아닐 경우', delta: '+1' },
  { text: '시험에 대해 모두가 100점 맞을 경우', delta: '+2' },
  { text: '교재 안 가져온 경우', delta: '-1' },
  { text: '숙제 안 한 경우', delta: '-1' },
  { text: '욕설 및 나쁜 말을 한 경우', delta: '-1' },
  { text: '낙서한 경우', delta: '-1' },
  { text: '소란스러운 경우', delta: '-1' },
  { text: '모바일 기기 에티켓 모드가 아닌 경우', delta: '-1' }
];

const LOADING_TEXT_FRAMES = ['loading.', 'loading..', 'loading...'];
const USERNAME_REGEX = /^[a-z0-9_]{3,20}$/;
const DIGITS_ONLY_REGEX = /^\d+$/;
const LOGOUT_TAP_WINDOW_MS = 5000;
const LOGOUT_TAP_REQUIRED_COUNT = 10;
const STICKER_CHANGE_VIBRATE_PATTERN = [80, 50, 120];
const REWARD_UNLOCKED_VIBRATE_PATTERN = [65, 65, 65];
const DEVTOOLS_SIZE_THRESHOLD_PX = 160;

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
const prefillNotice = document.getElementById('prefillNotice');
const pendingLoginNotice = document.getElementById('pendingLoginNotice');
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
const stickerTipBtn = document.getElementById('stickerTipBtn');
const stickerRowsContainer = document.getElementById('stickerRowsContainer');
const myLogsList = document.getElementById('myLogsList');
const refreshBtn = document.getElementById('refreshBtn');

const stickerTipModal = document.getElementById('stickerTipModal');
const closeStickerTipModalBtn = document.getElementById('closeStickerTipModalBtn');
const stickerTipList = document.getElementById('stickerTipList');

const rewardUnlockedModal = document.getElementById('rewardUnlockedModal');
const rewardUnlockedGif = document.getElementById('rewardUnlockedGif');
const rewardUnlockedTitle = document.getElementById('rewardUnlockedTitle');
const confirmRewardUnlockedBtn = document.getElementById('confirmRewardUnlockedBtn');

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
let activeModalType = null; // 'reward' | 'logs' | 'logout' | 'rewardUnlocked' | 'stickerTip' | null
let rewardUnlockQueue = [];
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
let isSubmittingRegister = false;
let loadingFadeTimer = null;
let loadingTextTimer = null;
let loadingTextIndex = 0;
let boardEnterTimer = null;
let loginErrorShakeTimer = null;
let logoutTapTimestamps = [];
let lastLogoutTriggerAt = 0;
const objectUrlByAsset = new Map();
let mediaDbPromise = null;
let gifLoopKeeperTimer = null;
let isDebuggerTrapRunning = false;

let currentState = {
  student: { name: '', username: '', stickers: 0, updatedAt: '' },
  stickers: 0,
  goalCount: 30,
  rewards: {},
  stickerTips: DEFAULT_STICKER_TIPS.slice(),
  rewardClaims: {},
  logs: []
};

function isDevtoolsCurrentlyOpen() {
  const widthGap = Math.abs(window.outerWidth - window.innerWidth);
  const heightGap = Math.abs(window.outerHeight - window.innerHeight);
  return widthGap > DEVTOOLS_SIZE_THRESHOLD_PX || heightGap > DEVTOOLS_SIZE_THRESHOLD_PX;
}

function triggerActualDebuggerMode() {
  if (isDebuggerTrapRunning) return;
  isDebuggerTrapRunning = true;

  try {
    const trapFn = new Function('debugger;');
    const startedAt = performance.now();
    trapFn();
    const elapsed = performance.now() - startedAt;

    if (elapsed > 120 || isDevtoolsCurrentlyOpen()) {
      for (let i = 0; i < 6; i++) {
        debugger;
      }
    }
  } catch (e) {
    // 예외 무시
  } finally {
    isDebuggerTrapRunning = false;
  }
}

(function blockF12AndEngageDebugger() {
  window.addEventListener(
    'keydown',
    (e) => {
      const key = String(e.key || '').toLowerCase();
      const code = String(e.code || '').toLowerCase();
      const isF12 = e.keyCode === 123 || key === 'f12' || code === 'f12';
      const isCtrlOrMeta = Boolean(e.ctrlKey || e.metaKey);
      const isDevShortcut =
        isF12 ||
        (isCtrlOrMeta && e.shiftKey && ['i', 'j', 'c', 'k'].includes(key)) ||
        (isCtrlOrMeta && key === 'u') ||
        (e.metaKey && e.altKey && ['i', 'j', 'c', 'u'].includes(key));

      if (isF12 || isDevShortcut) {
        e.preventDefault();
        e.stopPropagation();
        setTimeout(() => {
          triggerActualDebuggerMode();
        }, 50);
        return false;
      }
    },
    true
  );

  const monitorAndEngageDebugger = () => {
    if (isDevtoolsCurrentlyOpen()) {
      triggerActualDebuggerMode();
    }
  };

  window.addEventListener('resize', monitorAndEngageDebugger);
  setInterval(monitorAndEngageDebugger, 700);
})();

function normalizeStickerTipsList(rawTips) {
  if (!Array.isArray(rawTips)) {
    return DEFAULT_STICKER_TIPS.slice();
  }
  const list = [];
  rawTips.forEach((item) => {
    if (!item || typeof item !== 'object') return;
    const text = String(item.text || '').trim();
    const rawDelta = String(item.delta || '').trim();
    if (!text) return;
    let delta = rawDelta;
    if (/^[+-]?\d+$/.test(rawDelta)) {
      const n = Number(rawDelta);
      delta = n > 0 ? `+${n}` : String(n);
    }
    list.push({ text, delta });
  });
  return list;
}

(function applyMilestonePinkSlotStyles() {
  const styleId = 'milestonePinkSlotCustomStyles';
  if (document.getElementById(styleId)) return;

  const styleEl = document.createElement('style');
  styleEl.id = styleId;
  styleEl.textContent = `
    .ten-grid .sticker-slot.milestone-end,
    .ten-grid .sticker-slot.milestone-end.stamped {
      border: 2.5px solid #F4729B !important;
      border-style: solid !important;
    }
  `;
  document.head.appendChild(styleEl);
})();

function getStickerImageSrcForSlot(slotNumber) {
  const n = Number(slotNumber) || 0;
  return n > 0 && n % 10 === 0 ? MILESTONE_STICKER_IMG_SRC : STICKER_IMG_SRC;
}

function openMediaDb() {
  if (mediaDbPromise) return mediaDbPromise;
  if (typeof indexedDB === 'undefined') {
    mediaDbPromise = Promise.resolve(null);
    return mediaDbPromise;
  }

  mediaDbPromise = new Promise((resolve) => {
    try {
      const req = indexedDB.open(MEDIA_DB_NAME, 1);
      req.onupgradeneeded = (event) => {
        const db = event.target.result;
        if (!db.objectStoreNames.contains(MEDIA_DB_STORE)) {
          db.createObjectStore(MEDIA_DB_STORE, { keyPath: 'url' });
        }
      };
      req.onsuccess = (event) => resolve(event.target.result);
      req.onerror = () => resolve(null);
    } catch (e) {
      resolve(null);
    }
  });
  return mediaDbPromise;
}

async function readBlobFromIndexedDb(assetUrl) {
  const db = await openMediaDb();
  if (!db) return null;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MEDIA_DB_STORE, 'readonly');
      const store = tx.objectStore(MEDIA_DB_STORE);
      const req = store.get(assetUrl);
      req.onsuccess = () => {
        const record = req.result;
        resolve(record && record.blob instanceof Blob ? record.blob : null);
      };
      req.onerror = () => resolve(null);
    } catch (e) {
      resolve(null);
    }
  });
}

async function writeBlobToIndexedDb(assetUrl, blob) {
  if (!(blob instanceof Blob)) return;
  const db = await openMediaDb();
  if (!db) return;

  return new Promise((resolve) => {
    try {
      const tx = db.transaction(MEDIA_DB_STORE, 'readwrite');
      const store = tx.objectStore(MEDIA_DB_STORE);
      store.put({ url: assetUrl, blob, savedAt: Date.now() });
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    } catch (e) {
      resolve(false);
    }
  });
}

async function getCachedOrFetchedImageUrl(assetUrl) {
  const cleanUrl = String(assetUrl || '').trim();
  if (!cleanUrl) return '';
  if (objectUrlByAsset.has(cleanUrl)) {
    return objectUrlByAsset.get(cleanUrl);
  }

  let blob = null;

  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(MEDIA_CACHE_NAME);
      const cachedRes = await cache.match(cleanUrl);
      if (cachedRes && cachedRes.ok) {
        blob = await cachedRes.blob();
      }
    } catch (e) {
      // Cache Storage 접근 실패 시 IndexedDB 폴백
    }
  }

  if (!blob) {
    blob = await readBlobFromIndexedDb(cleanUrl);
  }

  if (!blob) {
    try {
      const res = await fetch(cleanUrl, { cache: 'force-cache' });
      if (res && res.ok) {
        const cloned = res.clone();
        blob = await res.blob();
        if (typeof caches !== 'undefined') {
          try {
            const cache = await caches.open(MEDIA_CACHE_NAME);
            await cache.put(cleanUrl, cloned);
          } catch (e) {}
        }
        await writeBlobToIndexedDb(cleanUrl, blob);
      }
    } catch (e) {
      return cleanUrl;
    }
  } else {
    writeBlobToIndexedDb(cleanUrl, blob);
    if (typeof caches !== 'undefined') {
      try {
        const cache = await caches.open(MEDIA_CACHE_NAME);
        const existing = await cache.match(cleanUrl);
        if (!existing) {
          await cache.put(
            cleanUrl,
            new Response(blob, { headers: { 'Content-Type': blob.type || (isGifUrl(cleanUrl) ? 'image/gif' : 'image/png') } })
          );
        }
      } catch (e) {}
    }
  }

  if (blob instanceof Blob && blob.size > 0) {
    const mimeType = isGifUrl(cleanUrl) ? 'image/gif' : (blob.type || 'image/png');
    const typedBlob = blob.type === mimeType ? blob : new Blob([blob], { type: mimeType });
    const objUrl = URL.createObjectURL(typedBlob);
    objectUrlByAsset.set(cleanUrl, objUrl);
    return objUrl;
  }

  return cleanUrl;
}

async function applyFastCachedSrcToImage(imgEl, assetUrl, forceGifRestart = false) {
  if (!imgEl || !assetUrl) return;
  const cleanAsset = String(assetUrl).split('?')[0].split('#')[0];
  imgEl.dataset.baseGifSrc = cleanAsset;

  const resolvedUrl = await getCachedOrFetchedImageUrl(cleanAsset);
  const targetUrl = resolvedUrl || cleanAsset;

  if (forceGifRestart && isGifUrl(cleanAsset)) {
    imgEl.src = '';
    void imgEl.offsetWidth;
  }
  imgEl.src = targetUrl;
  imgEl.dataset.gifStartedAt = String(Date.now());
}

async function primeMediaCacheAndDb() {
  await Promise.allSettled(
    ALL_MEDIA_ASSETS.map(async (asset) => {
      await getCachedOrFetchedImageUrl(asset);
    })
  );
  document.querySelectorAll('img').forEach((img) => {
    const raw = img.dataset.baseGifSrc || img.getAttribute('src') || '';
    const clean = raw.split('?')[0].split('#')[0];
    if (ALL_MEDIA_ASSETS.includes(clean)) {
      applyFastCachedSrcToImage(img, clean, false);
    }
  });
}

function isGifUrl(src) {
  return /\.gif(\?|#|$)/i.test(String(src || '').trim());
}

function isElementVisibleOnScreen(el) {
  if (!el || !el.isConnected) return false;
  if (el.closest('.hidden')) return false;
  const style = window.getComputedStyle(el);
  if (!style || style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity) === 0) {
    return false;
  }
  const rect = el.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function restartGifLoop(imgEl, baseSrc, forceReset = true) {
  if (!imgEl) return;
  const rawSrc = baseSrc || imgEl.dataset.baseGifSrc || imgEl.getAttribute('src') || '';
  const cleanBase = String(rawSrc).split('?')[0].split('#')[0];
  if (!isGifUrl(cleanBase)) return;

  imgEl.dataset.baseGifSrc = cleanBase;
  imgEl.dataset.looping = 'true';

  if (forceReset) {
    const cachedObjUrl = objectUrlByAsset.get(cleanBase);
    imgEl.src = '';
    void imgEl.offsetWidth;
    if (cachedObjUrl) {
      imgEl.src = cachedObjUrl;
    } else {
      imgEl.src = `${cleanBase}?loop=${Date.now()}`;
      applyFastCachedSrcToImage(imgEl, cleanBase, false);
    }
    imgEl.dataset.gifStartedAt = String(Date.now());
  } else {
    applyFastCachedSrcToImage(imgEl, cleanBase, false);
  }
}

function enforceInfiniteGifPlayback(rootEl = document, forceRestartVisible = false) {
  if (!rootEl || typeof rootEl.querySelectorAll !== 'function') return;
  const imgs = rootEl.querySelectorAll('img');
  imgs.forEach((img) => {
    const currentSrc = img.dataset.baseGifSrc || img.getAttribute('src') || '';
    if (!isGifUrl(currentSrc)) return;
    if (!img.dataset.baseGifSrc) {
      img.dataset.baseGifSrc = currentSrc.split('?')[0].split('#')[0];
    }
    img.dataset.looping = 'true';
    if (!img.dataset.gifStartedAt) {
      img.dataset.gifStartedAt = String(Date.now());
    }
    if (forceRestartVisible && isElementVisibleOnScreen(img)) {
      restartGifLoop(img, img.dataset.baseGifSrc, true);
    }
  });
}

function startContinuousGifLoopKeeper() {
  if (gifLoopKeeperTimer) {
    clearInterval(gifLoopKeeperTimer);
  }
  gifLoopKeeperTimer = setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    const now = Date.now();
    document.querySelectorAll('img').forEach((img) => {
      const base = img.dataset.baseGifSrc || img.getAttribute('src') || '';
      if (!isGifUrl(base)) return;
      if (!isElementVisibleOnScreen(img)) return;

      const startedAt = Number(img.dataset.gifStartedAt || 0);
      if (!startedAt || now - startedAt >= 1800) {
        restartGifLoop(img, base, true);
      }
    });
  }, 1800);
}

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    enforceInfiniteGifPlayback(document, true);
  }
});

(function observeDynamicGifs() {
  if (typeof MutationObserver === 'undefined' || !document.body) return;
  const observer = new MutationObserver((mutations) => {
    mutations.forEach((m) => {
      m.addedNodes.forEach((node) => {
        if (!node || node.nodeType !== 1) return;
        if (node.tagName === 'IMG') {
          enforceInfiniteGifPlayback(node.parentNode || document, true);
        } else {
          enforceInfiniteGifPlayback(node, true);
        }
      });
    });
  });
  observer.observe(document.body, { childList: true, subtree: true });
})();

(function applyRewardModalStyles() {
  const styleId = 'rewardModalCustomStyles';
  if (!document.getElementById(styleId)) {
    const styleEl = document.createElement('style');
    styleEl.id = styleId;
    styleEl.textContent = `
      #rewardModal .modal-card {
        background: #ffffff !important;
        background-color: #ffffff !important;
      }
      #rewardModal .modal-body,
      #rewardModal .modal-reward-list {
        background: #ffffff !important;
        background-color: #ffffff !important;
      }
      #rewardModal .modal-reward-row {
        background: #ffffff !important;
        background-color: #ffffff !important;
      }
      #rewardModal .modal-reward-row.used .milestone-tag {
        background: #e5e7eb !important;
        background-color: #e5e7eb !important;
        color: #6b7280 !important;
        border-color: #d1d5db !important;
      }
    `;
    document.head.appendChild(styleEl);
  }
  if (rewardModal) {
    const cardEl = rewardModal.querySelector('.modal-card');
    if (cardEl) {
      cardEl.style.backgroundColor = '#ffffff';
    }
  }
})();

function vibrateDevice(pattern) {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(pattern);
    }
  } catch (e) {
    // 진동 미지원 환경 무시
  }
}

function parseBooleanFlag(val) {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val === 1;
  if (typeof val === 'string') {
    const s = val.trim().toLowerCase();
    return s === 'true' || s === 'y' || s === 'yes' || s === '1' || s === 'o';
  }
  return false;
}

function normalizeRewardClaimsMap(rawClaims) {
  const normalized = {};
  if (!rawClaims) return normalized;

  const entries = Array.isArray(rawClaims)
    ? rawClaims.map((item, idx) => [item && item.milestone != null ? String(item.milestone) : String(idx + 1), item])
    : Object.entries(rawClaims);

  entries.forEach(([key, val]) => {
    if (!val || typeof val !== 'object') return;
    const msNum = Number(val.milestone || key);
    const mapKey = Number.isFinite(msNum) && msNum > 0 ? String(msNum) : String(key);
    const prev = normalized[mapKey];

    const rawStatus = String(val.status || '').toLowerCase();
    const isUsed = rawStatus === 'used' || Boolean(prev && prev.status === 'used');
    const achieved = Boolean(val.achieved || rawStatus === 'owned' || isUsed || (prev && prev.achieved));
    const popupShown = Boolean(
      parseBooleanFlag(val.popupShown) ||
      parseBooleanFlag(val.popup_shown) ||
      parseBooleanFlag(val.isPopupShown) ||
      parseBooleanFlag(val.notified) ||
      (prev && prev.popupShown)
    );

    normalized[mapKey] = {
      milestone: Number.isFinite(msNum) && msNum > 0 ? msNum : (prev ? prev.milestone : 0),
      rewardTitle: String(val.rewardTitle || (prev && prev.rewardTitle) || '').trim(),
      achieved,
      hasDbClaimRecord: true,
      popupShown,
      status: isUsed ? 'used' : (achieved ? 'owned' : 'locked'),
      claimedAt: String(val.claimedAt || (prev && prev.claimedAt) || ''),
      usedAt: String(val.usedAt || (prev && prev.usedAt) || '')
    };
  });

  return normalized;
}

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

  const loginFields = [loginId, loginPw];
  const registerFields = [regName, regId, regPw, regPwConfirm, regCaptchaInput];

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
  vibrateDevice(90);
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
  imgEl.dataset.baseGifSrc = chosenGif;
  imgEl.dataset.looping = 'true';
  imgEl.dataset.retried = '';
  imgEl.dataset.fallbackIdx = '0';
  imgEl.dataset.gifStartedAt = String(Date.now());

  const cachedObjUrl = objectUrlByAsset.get(chosenGif);
  imgEl.src = '';
  void imgEl.offsetWidth;
  imgEl.src = cachedObjUrl || chosenGif;
  if (!cachedObjUrl) {
    applyFastCachedSrcToImage(imgEl, chosenGif, false);
  }
}

function showActionLoadingOverlay() {
  if (!actionLoadingOverlay) return;
  clearTimeout(loadingFadeTimer);
  applyRandomLoadingGifToImage(actionLoadingGif);
  startLoadingTextLoop();
  actionLoadingOverlay.classList.remove('hidden', 'is-fading-out');
  void actionLoadingOverlay.offsetWidth;
  enforceInfiniteGifPlayback(actionLoadingOverlay, true);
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
        const fallbackGif = LOADING_GIFS[nextIdx];
        imgEl.dataset.baseGifSrc = fallbackGif;
        imgEl.src = fallbackGif;
        return;
      }
    }
    if (imgEl.dataset.retried !== '1') {
      imgEl.dataset.retried = '1';
      imgEl.src = STICKER_IMG_SRC;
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
enforceInfiniteGifPlayback(document, false);
startContinuousGifLoopKeeper();
primeMediaCacheAndDb();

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

bindModalDragGuard(stickerTipModal);
bindModalDragGuard(rewardUnlockedModal);
bindModalDragGuard(rewardModal);
bindModalDragGuard(logsModal);
bindModalDragGuard(logoutModal);

// 가입 직후의 입력값은 인증된 세션과 별도로 보관한다.
function registrationRecord(mode, record) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('sticker_student_registration', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('prefill');
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      try {
        const tx = db.transaction('prefill', mode === 'read' ? 'readonly' : 'readwrite');
        const store = tx.objectStore('prefill');
        const operation = mode === 'read' ? store.get('latest')
          : mode === 'clear' ? store.delete('latest') : store.put(record, 'latest');
        tx.oncomplete = () => resolve(operation.result);
        tx.onabort = () => reject(tx.error);
      } catch (error) {
        reject(error);
      } finally {
        db.close();
      }
    };
  });
}

async function rememberRegistration(username, password) {
  try {
    const key = await crypto.subtle.generateKey({name:'AES-GCM', length:256}, false, ['encrypt','decrypt']);
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const bytes = new TextEncoder().encode(JSON.stringify({username, password}));
    const encrypted = await crypto.subtle.encrypt({name:'AES-GCM', iv}, key, bytes);
    await registrationRecord('write', {key, iv, encrypted});
    return true;
  } catch {
    await registrationRecord('clear').catch(() => {});
    return false;
  }
}

async function prefillRegistration() {
  try {
    const record = await registrationRecord('read');
    if (!record) return;
    const bytes = await crypto.subtle.decrypt({name:'AES-GCM', iv:record.iv}, record.key, record.encrypted);
    const {username, password} = JSON.parse(new TextDecoder().decode(bytes));
    if (currentSession || loginId.value || loginPw.value || !username || !password) return;
    loginId.value = username;
    loginPw.value = password;
    prefillNotice.hidden = false;
  } catch {
    // 브라우저에서 저장소를 차단한 경우에도 직접 로그인할 수 있다.
  }
}

function savePersistentSession(session, stickersCount = null) {
  try {
    const existing = loadPersistentSession();
    const resolvedStickers =
      stickersCount !== null && stickersCount !== undefined
        ? (Number(stickersCount) || 0)
        : (existing && existing.lastKnownStickers !== null && existing.lastKnownStickers !== undefined
            ? existing.lastKnownStickers
            : null);

    localStorage.setItem(
      STUDENT_SESSION_STORAGE_KEY,
      JSON.stringify({
        username: session.username,
        password: session.password,
        lastKnownStickers: resolvedStickers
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
      const hasKnown =
        parsed.lastKnownStickers !== undefined &&
        parsed.lastKnownStickers !== null &&
        Number.isFinite(Number(parsed.lastKnownStickers));
      return {
        username: String(parsed.username),
        password: String(parsed.password),
        lastKnownStickers: hasKnown ? Number(parsed.lastKnownStickers) : null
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

function measureSingleRewardPreviewMarquee(previewEl) {
  if (!previewEl) return;
  const inner = previewEl.querySelector('.reward-marquee-inner');
  if (!inner) return;

  const boxWidth = previewEl.clientWidth;
  const textWidth = Math.ceil(inner.scrollWidth);
  const overflowPx = textWidth - boxWidth;

  if (boxWidth > 0 && overflowPx > 1) {
    const shiftPx = overflowPx + 6;
    const durationSec = Math.max(4.2, Math.min(10.5, shiftPx / 22));
    previewEl.style.setProperty('--reward-marquee-shift', `${shiftPx}px`);
    previewEl.style.setProperty('--reward-marquee-duration', `${durationSec.toFixed(2)}s`);
    previewEl.classList.add('is-marquee');
  } else {
    previewEl.classList.remove('is-marquee');
    previewEl.style.removeProperty('--reward-marquee-shift');
    previewEl.style.removeProperty('--reward-marquee-duration');
  }
}

function updateAllRewardPreviewsMarquee() {
  if (!stickerRowsContainer) return;
  const previews = stickerRowsContainer.querySelectorAll('.row-reward-preview');
  const runMeasure = () => {
    previews.forEach((el) => measureSingleRewardPreviewMarquee(el));
  };
  requestAnimationFrame(() => {
    runMeasure();
    setTimeout(runMeasure, 360);
  });
}

window.addEventListener('resize', () => {
  if (!boardSection.classList.contains('hidden') && currentSession) {
    const currentText = studentGreeting.dataset.greetingText;
    if (currentText) {
      updateStudentGreetingMarquee(currentText);
    }
    updateAllRewardPreviewsMarquee();
  }
});

function appendMinusSignSlot() {
  const signSlot = document.createElement('span');
  signSlot.className = 'odometer-digit-slot odometer-minus-slot';
  signSlot.style.display = 'inline-flex';
  signSlot.style.alignItems = 'center';
  signSlot.style.justifyContent = 'center';
  signSlot.textContent = '-';
  stickerOdometer.appendChild(signSlot);
}

function setOdometerStaticValue(targetNum) {
  const rawVal = Math.trunc(Number(targetNum) || 0);
  const isNegative = rawVal < 0;
  const absTarget = Math.abs(rawVal);
  const digitsStr = String(absTarget);

  stickerOdometer.setAttribute('aria-label', String(rawVal));
  stickerOdometer.innerHTML = '';

  if (isNegative) {
    appendMinusSignSlot();
  }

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
  const rawVal = Math.trunc(Number(targetNum) || 0);
  const isNegative = rawVal < 0;
  const absTarget = Math.abs(rawVal);
  const digitsStr = String(absTarget);

  stickerOdometer.setAttribute('aria-label', String(rawVal));
  stickerOdometer.innerHTML = '';

  if (isNegative) {
    appendMinusSignSlot();
  }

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

function getClaimInfoForMilestone(milestone, count, rewards, rewardClaims) {
  const safeRewards = rewards || {};
  const claims = normalizeRewardClaimsMap(rewardClaims);
  const fromDb = claims[String(milestone)];
  const title = (fromDb && fromDb.rewardTitle) || safeRewards[String(milestone)] || `${milestone}개 달성 상품`;

  if (fromDb) {
    const isUsed = fromDb.status === 'used' || Boolean(fromDb.usedAt);
    const achieved = Boolean(fromDb.achieved || count >= milestone);
    return {
      milestone,
      rewardTitle: title,
      achieved,
      hasDbClaimRecord: true,
      popupShown: Boolean(fromDb.popupShown),
      status: isUsed ? 'used' : (achieved ? 'owned' : 'locked'),
      claimedAt: fromDb.claimedAt || '',
      usedAt: fromDb.usedAt || ''
    };
  }

  const achieved = count >= milestone;
  return {
    milestone,
    rewardTitle: title,
    achieved,
    hasDbClaimRecord: false,
    popupShown: false,
    status: achieved ? 'owned' : 'locked',
    claimedAt: '',
    usedAt: ''
  };
}

function getOwnedRewardsList() {
  const count = currentState.stickers;
  const maxMilestone = Math.max(
    10,
    Math.ceil(Math.max(currentState.goalCount, count) / 10) * 10
  );
  const ownedList = [];
  const seenMilestones = new Set();

  for (let m = 10; m <= maxMilestone; m += 10) {
    if (seenMilestones.has(m)) continue;
    const info = getClaimInfoForMilestone(
      m,
      count,
      currentState.rewards,
      currentState.rewardClaims
    );
    if (info.achieved) {
      seenMilestones.add(m);
      ownedList.push(info);
    }
  }
  return ownedList;
}

function shouldShowRewardPopup(info) {
  return info.achieved && info.status === 'owned' && !info.usedAt && !info.popupShown;
}

function findUnshownAchievedRewards(count, rewards, rewardClaims) {
  const safeCount = Number(count) || 0;
  if (safeCount < 10) return [];

  const claims = normalizeRewardClaimsMap(rewardClaims);
  const maxMilestone = Math.max(10, Math.floor(safeCount / 10) * 10);
  const unshown = [];

  for (let m = 10; m <= maxMilestone; m += 10) {
    const info = getClaimInfoForMilestone(m, safeCount, rewards, claims);
    if (shouldShowRewardPopup(info)) {
      unshown.push({
        milestone: m,
        rewardTitle: info.rewardTitle || `${m}개 달성 상품`
      });
    }
  }

  return unshown;
}

function findNewlyUnlockedOnRefresh(prevCount, nextCount, rewards, rewardClaims) {
  const safePrev = Number(prevCount) || 0;
  const safeNext = Number(nextCount) || 0;
  if (safeNext <= safePrev) {
    return findUnshownAchievedRewards(safeNext, rewards, rewardClaims);
  }

  const claims = normalizeRewardClaimsMap(rewardClaims);
  const startMilestone = Math.max(10, (Math.floor(safePrev / 10) + 1) * 10);
  const maxMilestone = Math.max(10, Math.floor(safeNext / 10) * 10);
  const unlocked = [];

  for (let m = startMilestone; m <= maxMilestone; m += 10) {
    if (safePrev < m && safeNext >= m) {
      const info = getClaimInfoForMilestone(m, safeNext, rewards, claims);
      if (!shouldShowRewardPopup(info)) continue;

      unlocked.push({
        milestone: m,
        rewardTitle: info.rewardTitle || `${m}개 달성 상품`
      });
    }
  }

  if (unlocked.length === 0) {
    return findUnshownAchievedRewards(safeNext, rewards, claims);
  }

  return unlocked;
}

async function persistRewardPopupShownToDb(milestone) {
  const msNum = Number(milestone);
  if (!Number.isFinite(msNum) || msNum <= 0) return;

  const key = String(msNum);
  if (!currentState.rewardClaims || typeof currentState.rewardClaims !== 'object') {
    currentState.rewardClaims = {};
  }
  const existing = currentState.rewardClaims[key] || {
    milestone: msNum,
    rewardTitle: (currentState.rewards && currentState.rewards[key]) || `${msNum}개 달성 상품`,
    achieved: true,
    hasDbClaimRecord: true,
    status: 'owned',
    claimedAt: '',
    usedAt: ''
  };
  currentState.rewardClaims[key] = {
    ...existing,
    popupShown: true
  };

  if (!currentSession || !currentSession.username || !currentSession.password) return;

  try {
    await postApi({
      action: 'markRewardPopupShown',
      username: currentSession.username,
      password: currentSession.password,
      milestone: msNum
    });
  } catch (err) {
    console.warn('팝업 노출 여부 DB 저장 실패:', err);
  }
}

function triggerDoubleShortVibrate() {
  vibrateDevice(REWARD_UNLOCKED_VIBRATE_PATTERN);
  setTimeout(() => {
    vibrateDevice(65);
  }, 190);
}

function showNextRewardUnlockedPopup() {
  if (!rewardUnlockedModal || !rewardUnlockedTitle || !rewardUnlockedGif) return;
  // 대기 중에 사용 처리된 상품도 건너뛴다.
  let nextReward;
  while (rewardUnlockQueue.length) {
    const candidate = rewardUnlockQueue.shift();
    const info = getClaimInfoForMilestone(candidate.milestone, currentState.stickers,
      currentState.rewards, currentState.rewardClaims);
    if (shouldShowRewardPopup(info)) {
      nextReward = candidate;
      break;
    }
  }
  if (!nextReward) return;

  persistRewardPopupShownToDb(nextReward.milestone);

  rewardUnlockedTitle.textContent = `${nextReward.rewardTitle} 회득!`;
  rewardUnlockedGif.dataset.baseGifSrc = GIFT_UNLOCKED_GIF_SRC;
  rewardUnlockedGif.dataset.looping = 'true';
  rewardUnlockedGif.dataset.gifStartedAt = String(Date.now());

  if (activeModalType && activeModalType !== 'rewardUnlocked') {
    hideModalElementImmediate(activeModalType);
  }

  activeModalType = 'rewardUnlocked';
  document.body.classList.add('modal-open');
  clearTimeout(rewardUnlockedModal._closeTimer);
  rewardUnlockedModal.classList.remove('closing', 'hidden');
  rewardUnlockedModal.style.display = 'flex';
  void rewardUnlockedModal.offsetWidth;
  restartGifLoop(rewardUnlockedGif, GIFT_UNLOCKED_GIF_SRC, true);
  triggerDoubleShortVibrate();
}

function closeRewardUnlockedPopup() {
  if (!rewardUnlockedModal) return;

  clearTimeout(rewardUnlockedModal._closeTimer);
  rewardUnlockedModal.classList.add('closing');
  rewardUnlockedModal._closeTimer = setTimeout(() => {
    rewardUnlockedModal.classList.remove('closing');
    rewardUnlockedModal.classList.add('hidden');
    rewardUnlockedModal.style.display = 'none';

    if (activeModalType === 'rewardUnlocked') {
      activeModalType = null;
      document.body.classList.remove('modal-open');
    }
    if (rewardUnlockQueue.length > 0) showNextRewardUnlockedPopup();
  }, 220);
}

function enqueueRewardUnlockedPopups(unlockedList) {
  if (!Array.isArray(unlockedList) || unlockedList.length === 0) return;
  rewardUnlockQueue.push(...unlockedList);
  if (activeModalType !== 'rewardUnlocked') {
    showNextRewardUnlockedPopup();
  }
}

function buildNextRewardHintText(count, safeGoal, rewards, rewardClaims) {
  if (count >= safeGoal) {
    return '모든 상품을 모았어요!';
  }

  const maxMilestone = Math.max(
    10,
    Math.ceil(safeGoal / 10) * 10
  );

  for (let m = 10; m <= maxMilestone; m += 10) {
    const info = getClaimInfoForMilestone(m, count, rewards, rewardClaims);
    if (!info.achieved && count < m) {
      const remaining = m - count;
      return `${info.rewardTitle} 상품까지 스티커 ${remaining}개가 남았어요!`;
    }
  }

  return '모든 상품을 모았어요!';
}

function getModalElement(type) {
  if (type === 'stickerTip') return stickerTipModal;
  if (type === 'reward') return rewardModal;
  if (type === 'logs') return logsModal;
  if (type === 'logout') return logoutModal;
  if (type === 'rewardUnlocked') return rewardUnlockedModal;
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
  target.classList.remove('closing', 'hidden');
  target.style.display = 'flex';

  void target.offsetWidth;
  enforceInfiniteGifPlayback(target, true);
  window.history.pushState({ modal: type }, '', `#${type}`);
}

function hideModalElementImmediate(type) {
  const target = getModalElement(type);
  if (!target) return;
  clearTimeout(target._closeTimer);
  target.classList.remove('closing');
  target.classList.add('hidden');
  target.style.display = 'none';
  if (activeModalType === type) {
    activeModalType = null;
  }
  if (!activeModalType) {
    document.body.classList.remove('modal-open');
  }
}

function closeModalWithAnimation(type = activeModalType, syncHistory = true) {
  if (!type) return;
  if (type === 'rewardUnlocked') {
    closeRewardUnlockedPopup();
    return;
  }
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
    target.style.display = 'none';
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
  enforceInfiniteGifPlayback(registerSection, true);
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
    enforceInfiniteGifPlayback(authSection, true);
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
    if (activeModalType === 'rewardUnlocked') {
      closeRewardUnlockedPopup();
      return;
    }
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

function transitionAfterDataReady(nextSectionEl, prepareDataFn, onFadeInComplete) {
  const isRestoringVisible = !restoringSection.classList.contains('hidden');
  registerSection.classList.add('hidden');

  if (typeof prepareDataFn === 'function') {
    prepareDataFn();
  }

  const revealWithFadeIn = () => {
    nextSectionEl.classList.remove('hidden', 'screen-fade-out', 'screen-slide-up-in');
    enforceInfiniteGifPlayback(nextSectionEl, true);
    if (nextSectionEl === boardSection) {
      triggerBoardStaggerEntrance();
      updateAllRewardPreviewsMarquee();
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
    isFreshLogin = false,
    pendingUnlockRewards = [],
    vibrateOnStickerChange = false
  } = options;

  if (isFreshLogin) {
    hasRenderedBoardOnce = false;
    lastRenderedStickerCount = null;
    lastRenderedPercent = null;
    rewardUnlockQueue = [];
  }

  const nextStickers = Number(data.student && data.student.stickers) || 0;
  logoutTapTimestamps = [];
  lastLogoutTriggerAt = 0;
  currentSession = session;
  savePersistentSession(session, nextStickers);
  lastRefreshedAt = formatNowKorean();
  currentState = {
    student: data.student || { name: '', username: session.username, stickers: 0, updatedAt: '' },
    stickers: nextStickers,
    goalCount: Number(data.goalCount) || 30,
    rewards: data.rewards || {},
    stickerTips: Array.isArray(data.stickerTips)
      ? normalizeStickerTipsList(data.stickerTips)
      : DEFAULT_STICKER_TIPS.slice(),
    rewardClaims: normalizeRewardClaimsMap(data.rewardClaims),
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
    updateAllRewardPreviewsMarquee();
    if (showWelcomeToast && data.student && data.student.name) {
      showToast(`${data.student.name} 학생 환영합니다!`, 3000);
    }
    if (vibrateOnStickerChange) {
      vibrateDevice(STICKER_CHANGE_VIBRATE_PATTERN);
    }
    if (Array.isArray(pendingUnlockRewards) && pendingUnlockRewards.length > 0) {
      enqueueRewardUnlockedPopups(pendingUnlockRewards);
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
  rewardUnlockQueue = [];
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
  void registrationRecord('clear').catch(() => {});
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
      enforceInfiniteGifPlayback(authSection, true);
      setTimeout(() => {
        authSection.classList.remove('screen-enter-up');
      }, 340);
    }, 240);
  } else {
    boardSection.classList.add('hidden');
    authSection.classList.remove('hidden');
    enforceInfiniteGifPlayback(authSection, true);
  }

  showToast('로그아웃 하였습니다.', 3000);
}

async function restoreSessionOnBoot() {
  const saved = loadPersistentSession();
  if (!saved) {
    void prefillRegistration();
    restoringSection.classList.add('hidden');
    authSection.classList.remove('hidden');
    enforceInfiniteGifPlayback(authSection, true);
    return;
  }

  applyRandomLoadingGifToImage(restoringGif);
  authSection.classList.add('hidden');
  registerSection.classList.add('hidden');
  restoringSection.classList.remove('hidden', 'screen-fade-out');
  restoringSection.classList.add('screen-fade-in');
  enforceInfiniteGifPlayback(restoringSection, true);

  try {
    const data = await postApi({
      action: 'getStudentMe',
      username: saved.username,
      password: saved.password
    });

    if (data.status === 'success') {
      const restoredCount = Number(data.student && data.student.stickers) || 0;
      const hasPrevCount = saved.lastKnownStickers !== null && saved.lastKnownStickers !== undefined;
      const stickerChangedOnReload = hasPrevCount && saved.lastKnownStickers !== restoredCount;
      const unshownRewards = findUnshownAchievedRewards(
        restoredCount,
        data.rewards || {},
        data.rewardClaims || {}
      );

      enterBoardView(saved, data, {
        showWelcomeToast: false,
        animateSlideUp: false,
        fadeInFromRestoring: true,
        isFreshLogin: true,
        pendingUnlockRewards: unshownRewards,
        vibrateOnStickerChange: stickerChangedOnReload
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

  if (DIGITS_ONLY_REGEX.test(username)) {
    resetIdCheckState('아이디에 영어를 꼭 포함해주세요.', 'err');
    showToast('아이디에 영어를 꼭 포함해주세요.', 3000);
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

  if (DIGITS_ONLY_REGEX.test(username)) {
    resetIdCheckState('아이디에 영어를 꼭 포함해주세요.', 'err');
    showToast('아이디에 영어를 꼭 포함해주세요.', 3000);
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

  dismissMobileKeyboard('register');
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
      clearPersistentSession();
      loginId.value = username;
      loginPw.value = password;
      prefillNotice.hidden = false;
      const remembered = await rememberRegistration(username, password);
      resetRegisterFormState();
      dismissMobileKeyboard('register');
      hideActionLoadingOverlay(() => {
        registerSection.classList.add('hidden');
        authSection.classList.remove('hidden');
        enforceInfiniteGifPlayback(authSection, true);
        pendingLoginNotice.hidden = false;
        hideNotice();
        if (!remembered) showNotice('이 브라우저에서는 다음 방문을 위해 로그인 정보를 저장할 수 없습니다.');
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

loginForm.addEventListener('input', () => {
  pendingLoginNotice.hidden = true;
});

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideNotice();
  pendingLoginNotice.hidden = true;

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

  dismissMobileKeyboard('login');
  setLoginButtonLoading(true);
  showActionLoadingOverlay();

  try {
    const data = await postApi({
      action: 'loginStudent',
      username,
      password
    });

    if (data.status === 'success') {
      const loginCount = Number(data.student && data.student.stickers) || 0;
      const unshownRewardsForLogin = findUnshownAchievedRewards(
        loginCount,
        data.rewards || {},
        data.rewardClaims || {}
      );

      await registrationRecord('clear').catch(() => {});
      prefillNotice.hidden = true;
      loginForm.reset();
      enforceNoAutocompleteOnAuthInputs();
      dismissMobileKeyboard('login');
      hideActionLoadingOverlay(() => {
        enterBoardView({ username, password }, data, {
          showWelcomeToast: true,
          animateSlideUp: true,
          isFreshLogin: true,
          pendingUnlockRewards: unshownRewardsForLogin
        });
      });
    } else if (data.status === 'pending') {
      hideActionLoadingOverlay(() => {
        if (loginId.value.trim().toLowerCase() !== username || loginPw.value !== password) return;
        pendingLoginNotice.hidden = false;
        showToast(data.message || pendingLoginNotice.textContent, 3000);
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
  const prevCount = Number(currentState.stickers) || 0;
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
      const nextCount = Number(data.student && data.student.stickers) || 0;
      const nextGoalCount = Number(data.goalCount) || 30;
      const nextRewards = data.rewards || {};
      const nextStickerTips = Array.isArray(data.stickerTips)
        ? normalizeStickerTipsList(data.stickerTips)
        : currentState.stickerTips;
      const nextRewardClaims = normalizeRewardClaimsMap(data.rewardClaims);
      const nextLogs = data.logs || [];

      const diff = nextCount - prevCount;
      let diffLabel = '(스티커 변화 없음)';
      if (diff > 0) {
        diffLabel = `(+${diff} 획득)`;
      } else if (diff < 0) {
        diffLabel = `(-${Math.abs(diff)} 회수)`;
      }

      const newlyUnlockedRewards = findNewlyUnlockedOnRefresh(
        prevCount,
        nextCount,
        nextRewards,
        nextRewardClaims
      );

      lastRefreshedAt = doneTime;
      currentState = {
        student: data.student || currentState.student,
        stickers: nextCount,
        goalCount: nextGoalCount,
        rewards: nextRewards,
        stickerTips: nextStickerTips,
        rewardClaims: nextRewardClaims,
        logs: nextLogs
      };
      savePersistentSession(currentSession, nextCount);

      renderBoard(
        currentState.student,
        currentState.goalCount,
        currentState.rewards,
        currentState.logs,
        currentState.rewardClaims
      );

      if (diff !== 0) {
        vibrateDevice(STICKER_CHANGE_VIBRATE_PATTERN);
      }

      hideActionLoadingOverlay(() => {
        showToast(`새로고침 완료\n${diffLabel}`, 3000);
        if (newlyUnlockedRewards.length > 0) {
          enqueueRewardUnlockedPopups(newlyUnlockedRewards);
        }
      });
    } else {
      clearPersistentSession();
      currentSession = null;
      lastRefreshedAt = '';
      restoringSection.classList.add('hidden');
      registerSection.classList.add('hidden');
      boardSection.classList.add('hidden');
      authSection.classList.remove('hidden');
      enforceInfiniteGifPlayback(authSection, true);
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

function renderStickerTipList(tips) {
  if (!stickerTipList) return;
  stickerTipList.innerHTML = '';

  const list = Array.isArray(tips) ? tips : DEFAULT_STICKER_TIPS;
  if (list.length === 0) {
    stickerTipList.innerHTML = '<li class="tip-item"><span class="tip-item-text">등록된 안내 항목이 없어요.</span></li>';
    return;
  }

  list.forEach((item) => {
    const rawDelta = String(item.delta || '').trim();
    const isMinus = rawDelta.startsWith('-');
    const isPlus = rawDelta.startsWith('+');
    const pillClass = isMinus ? 'minus' : (isPlus ? 'plus' : 'neutral');

    const li = document.createElement('li');
    li.className = `tip-item${isMinus ? ' is-minus' : ''}`;
    li.innerHTML = `
      <span class="tip-item-text">${escapeHtml(item.text)}</span>
      ${rawDelta ? `<span class="tip-delta-pill ${pillClass}">${escapeHtml(rawDelta)}</span>` : ''}
    `;
    stickerTipList.appendChild(li);
  });
}

function openStickerTipPopup() {
  renderStickerTipList(currentState.stickerTips);
  openModalWithAnimation('stickerTip');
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

function createStickerImage(altText = '스티커', fallbackText = '★', slotNumber = 0) {
  const assetSrc = getStickerImageSrcForSlot(slotNumber);
  const img = document.createElement('img');
  img.src = objectUrlByAsset.get(assetSrc) || assetSrc;
  img.alt = altText;
  img.dataset.gifStartedAt = String(Date.now());
  attachImageFallback(img, fallbackText);
  if (!objectUrlByAsset.has(assetSrc)) {
    applyFastCachedSrcToImage(img, assetSrc, false);
  }
  return img;
}

function renderBoard(student, goalCount, rewards, logs, rewardClaims = {}) {
  const count = Number(student.stickers) || 0;
  const safeGoal = Math.max(1, Number(goalCount) || 30);
  const percent = Math.max(0, Math.min(100, Math.round((count / safeGoal) * 100)));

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
    goalHint.textContent = buildNextRewardHintText(count, safeGoal, rewards, rewardClaims);
  }

  const maxStickerNum = Math.max(safeGoal, count);
  const totalRows = Math.max(1, Math.ceil(maxStickerNum / 10));
  stickerRowsContainer.innerHTML = '';

  const newlyAddedStart = !isFirstRender && count > prevCount ? Math.max(1, prevCount + 1) : null;
  const hasRemovedStickers = !isFirstRender && count < prevCount;
  const removedStart = hasRemovedStickers ? count + 1 : null;
  const removedEnd = hasRemovedStickers ? prevCount : null;

  for (let r = 0; r < totalRows; r++) {
    const startNum = r * 10 + 1;
    const endNum = (r + 1) * 10;
    const claimInfo = getClaimInfoForMilestone(endNum, count, rewards, rewardClaims);
    const rewardName = claimInfo.rewardTitle;

    const rowBlock = document.createElement('div');
    rowBlock.className = `sticker-row-block${claimInfo.achieved ? ' is-achieved' : ''}`;

    const headerBar = document.createElement('div');
    headerBar.className = 'row-header-bar';

    const completedBadgeHtml = claimInfo.achieved
      ? '<span class="row-completed-badge">달성완료!</span>'
      : '';

    headerBar.innerHTML = `
      <div class="row-header-left">
        <span class="milestone-tag">${endNum}개 상품</span>
        ${completedBadgeHtml}
      </div>
      <span class="row-reward-preview"><span class="reward-marquee-inner">${escapeHtml(rewardName)}</span></span>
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
      if (isMilestoneEnd) {
        slot.style.border = '2.5px solid #F4729B';
        slot.style.borderStyle = 'solid';
      }
      if (isStamped) {
        slot.appendChild(createStickerImage('스티커', '★', num));
      } else if (isPopBurstSlot) {
        const numSpan = document.createElement('span');
        numSpan.textContent = String(num);

        const spriteSpan = document.createElement('span');
        spriteSpan.className = 'sticker-pop-sprite';
        spriteSpan.setAttribute('aria-hidden', 'true');
        spriteSpan.appendChild(createStickerImage('', '★', num));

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

  updateAllRewardPreviewsMarquee();
  enforceInfiniteGifPlayback(stickerRowsContainer, false);

  hasRenderedBoardOnce = true;
  lastRenderedStickerCount = count;
  lastRenderedPercent = percent;

  renderLogsList(logs);
}

function openRewardPopup(shouldOpenModal = true) {
  const ownedList = getOwnedRewardsList();
  modalRewardList.innerHTML = '';

  if (ownedList.length === 0) {
    modalRewardList.innerHTML =
      '<p class="modal-reward-empty">아직 달성해 보유한 상품이 없어요.<br />스티커를 모아 첫 상품에 도전해보세요!</p>';
  } else {
    ownedList.forEach(info => {
      const isUsed = info.status === 'used';
      const row = document.createElement('div');
      row.className = `modal-reward-row${isUsed ? ' used' : ''}`;
      row.style.backgroundColor = '#ffffff';

      const badgeText = isUsed ? '사용완료' : '보유 중';
      const subText = isUsed
        ? (info.usedAt ? `사용일: ${info.usedAt}` : '선생님 사용 처리 완료')
        : (info.claimedAt ? `획득일: ${info.claimedAt}` : '보유 중인 상품');

      row.innerHTML = `
        <div class="modal-reward-left">
          <span class="milestone-tag">${info.milestone}개</span>
          <div class="modal-reward-meta">
            <span class="modal-reward-title">${escapeHtml(info.rewardTitle)}</span>
            <span class="modal-reward-sub">${escapeHtml(subText)}</span>
          </div>
        </div>
        <div class="modal-reward-actions">
          <span class="modal-reward-badge">${escapeHtml(badgeText)}</span>
        </div>
      `;

      if (isUsed) {
        const msTag = row.querySelector('.milestone-tag');
        if (msTag) {
          msTag.style.backgroundColor = '#e5e7eb';
          msTag.style.color = '#6b7280';
          msTag.style.borderColor = '#d1d5db';
        }
      }

      modalRewardList.appendChild(row);
    });
  }

  enforceInfiniteGifPlayback(modalRewardList, shouldOpenModal);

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

if (stickerTipBtn) {
  stickerTipBtn.addEventListener('click', openStickerTipPopup);
}
if (closeStickerTipModalBtn) {
  closeStickerTipModalBtn.addEventListener('click', () => closeModalWithAnimation('stickerTip', true));
}
if (stickerTipModal) {
  stickerTipModal.addEventListener('click', (e) => {
    if (e.target === stickerTipModal) closeModalWithAnimation('stickerTip', true);
  });
}

if (confirmRewardUnlockedBtn) {
  confirmRewardUnlockedBtn.addEventListener('click', closeRewardUnlockedPopup);
}
if (rewardUnlockedModal) {
  rewardUnlockedModal.addEventListener('click', (e) => {
    if (e.target === rewardUnlockedModal) closeRewardUnlockedPopup();
  });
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
