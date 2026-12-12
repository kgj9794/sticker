// ★ 배포한 Google Apps Script 웹 앱 URL을 입력하세요.
const GAS_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxP3PiboebyqRklmB47mRBmz6iDHx_MznplEakZybpEjY-AX6ZedthyU2Bsah4lOr-ATg/exec';
const STUDENT_SESSION_STORAGE_KEY = 'mymelody_sticker_student_session_v1';

const restoringSection = document.getElementById('restoringSection');
const authSection = document.getElementById('authSection');
const boardSection = document.getElementById('boardSection');

const tabLogin = document.getElementById('tabLogin');
const tabRegister = document.getElementById('tabRegister');
const loginForm = document.getElementById('loginForm');
const registerForm = document.getElementById('registerForm');
const authNotice = document.getElementById('authNotice');

const loginId = document.getElementById('loginId');
const loginPw = document.getElementById('loginPw');
const regName = document.getElementById('regName');
const regId = document.getElementById('regId');
const regPw = document.getElementById('regPw');

const userIdBadge = document.getElementById('userIdBadge');
const studentGreeting = document.getElementById('studentGreeting');
const stickerCountTitle = document.getElementById('stickerCountTitle');
const percentBadge = document.getElementById('percentBadge');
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

const toast = document.getElementById('toast');

let currentSession = null;
let lastRefreshedAt = '';
let isClosingModalByHistory = false;
let currentState = {
  stickers: 0,
  goalCount: 30,
  rewards: {}
};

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

function showToast(message, autoHideMs = 2200) {
  toast.textContent = message;
  toast.classList.remove('hidden');
  clearTimeout(toast._timer);
  if (autoHideMs > 0) {
    toast._timer = setTimeout(() => {
      toast.classList.add('hidden');
    }, autoHideMs);
  }
}

function isRewardModalOpen() {
  return !rewardModal.classList.contains('hidden');
}

// 브라우저/기기 뒤로가기 처리: 선물 안내 팝업이 열려 있으면 팝업만 닫고 스티커 판 화면으로 복귀
window.addEventListener('popstate', () => {
  if (isRewardModalOpen()) {
    isClosingModalByHistory = true;
    rewardModal.classList.add('hidden');
    setTimeout(() => {
      isClosingModalByHistory = false;
    }, 0);
  }
});

function enterBoardView(session, data) {
  currentSession = session;
  savePersistentSession(session);
  lastRefreshedAt = formatNowKorean();
  currentState = {
    stickers: Number(data.student.stickers) || 0,
    goalCount: Number(data.goalCount) || 30,
    rewards: data.rewards || {}
  };

  renderBoard(data.student, currentState.goalCount, currentState.rewards, data.logs || []);
  restoringSection.classList.add('hidden');
  authSection.classList.add('hidden');
  boardSection.classList.remove('hidden');
}

function logoutToAuthScreen() {
  if (isRewardModalOpen()) {
    rewardModal.classList.add('hidden');
    if (window.history.state && window.history.state.modal === 'reward') {
      isClosingModalByHistory = true;
      window.history.back();
      setTimeout(() => {
        isClosingModalByHistory = false;
      }, 0);
    }
  }
  currentSession = null;
  lastRefreshedAt = '';
  clearPersistentSession();
  toast.classList.add('hidden');
  restoringSection.classList.add('hidden');
  boardSection.classList.add('hidden');
  authSection.classList.remove('hidden');
  hideNotice();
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
  restoringSection.classList.remove('hidden');

  try {
    const data = await postApi({
      action: 'getStudentMe',
      username: saved.username,
      password: saved.password
    });

    if (data.status === 'success') {
      enterBoardView(saved, data);
    } else {
      logoutToAuthScreen();
      if (data.message) {
        showNotice(data.message, false);
      }
    }
  } catch (err) {
    console.error('자동 로그인 복원 오류:', err);
    restoringSection.classList.add('hidden');
    authSection.classList.remove('hidden');
    showNotice('서버와 연결하지 못했습니다. 잠시 후 다시 시도해주세요.', false);
  }
}

tabLogin.addEventListener('click', () => {
  tabLogin.classList.add('active');
  tabRegister.classList.remove('active');
  loginForm.classList.remove('hidden');
  registerForm.classList.add('hidden');
  hideNotice();
});

tabRegister.addEventListener('click', () => {
  tabRegister.classList.add('active');
  tabLogin.classList.remove('active');
  registerForm.classList.remove('hidden');
  loginForm.classList.add('hidden');
  hideNotice();
});

function showNotice(msg, isSuccess = false) {
  authNotice.textContent = msg;
  authNotice.className = `notice-box ${isSuccess ? 'success' : ''}`;
}

function hideNotice() {
  authNotice.className = 'notice-box hidden';
  authNotice.textContent = '';
}

async function postApi(payload) {
  const res = await fetch(GAS_WEB_APP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  return await res.json();
}

registerForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideNotice();

  const name = regName.value.trim();
  const username = regId.value.trim().toLowerCase();
  const password = regPw.value;

  try {
    const data = await postApi({
      action: 'registerStudent',
      name,
      username,
      password
    });

    if (data.status === 'success') {
      registerForm.reset();
      showNotice(data.message, true);
    } else {
      showNotice(data.message || '신청 처리에 실패했습니다.', false);
    }
  } catch (err) {
    showNotice('서버 연결에 실패했습니다. GAS URL을 확인해주세요.', false);
  }
});

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  hideNotice();

  const username = loginId.value.trim().toLowerCase();
  const password = loginPw.value;

  try {
    const data = await postApi({
      action: 'loginStudent',
      username,
      password
    });

    if (data.status === 'success') {
      loginForm.reset();
      enterBoardView({ username, password }, data);
    } else {
      showNotice(data.message || '로그인에 실패했습니다.', false);
    }
  } catch (err) {
    showNotice('서버 연결에 실패했습니다. GAS URL을 확인해주세요.', false);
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
        rewards: data.rewards || {}
      };
      renderBoard(data.student, currentState.goalCount, currentState.rewards, data.logs || []);
      showToast(`새로고침 완료 (${doneTime})`, 2400);
    } else {
      logoutToAuthScreen();
      if (data.message) showNotice(data.message, false);
    }
  } catch (err) {
    console.error(err);
    showToast('새로고침 실패', 2000);
  }
}

function renderBoard(student, goalCount, rewards, logs) {
  const count = Number(student.stickers) || 0;
  const percent = Math.min(100, Math.round((count / goalCount) * 100));
  const remain = Math.max(0, goalCount - count);

  userIdBadge.textContent = `@${student.username}`;
  studentGreeting.textContent = `${student.name}의 스티커 판`;
  stickerCountTitle.textContent = `${count} / ${goalCount}개 모았어요`;
  percentBadge.textContent = `${percent}%`;
  progressFill.style.width = `${percent}%`;
  lastRefreshedText.textContent = lastRefreshedAt ? `마지막 새로고침: ${lastRefreshedAt}` : '마지막 새로고침: -';
  updatedAtText.textContent = student.updatedAt ? `스티커 반영: ${student.updatedAt}` : '';

  if (remain === 0) {
    goalHint.textContent = '목표 스티커를 모두 달성했어요!';
  } else {
    goalHint.textContent = `목표 달성까지 ${remain}개 남았어요! (10·20·30개 마다 선물)`;
  }

  const maxStickerNum = Math.max(goalCount, count);
  const totalRows = Math.max(1, Math.ceil(maxStickerNum / 10));
  stickerRowsContainer.innerHTML = '';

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

      slot.className = `sticker-slot ${isStamped ? 'stamped' : ''} ${isMilestoneEnd ? 'milestone-end' : ''}`;
      if (isStamped) {
        slot.innerHTML = `<img src="mymelody.png" alt="스티커" onerror="this.outerHTML='★'" />`;
      } else {
        slot.textContent = num;
      }
      tenGrid.appendChild(slot);
    }

    rowBlock.appendChild(headerBar);
    rowBlock.appendChild(tenGrid);
    stickerRowsContainer.appendChild(rowBlock);
  }

  myLogsList.innerHTML = '';
  if (!logs || logs.length === 0) {
    myLogsList.innerHTML = '<li class="log-item"><span>아직 기록된 칭찬 내역이 없어요.</span></li>';
    return;
  }

  logs.forEach(log => {
    const isPlus = log.delta > 0;
    const li = document.createElement('li');
    li.className = 'log-item';
    li.innerHTML = `
      <div>
        <span class="log-delta ${isPlus ? 'plus' : 'minus'}">${isPlus ? '+' + log.delta : log.delta}</span>
        <span>${escapeHtml(log.reason)}</span>
      </div>
      <span class="log-time">${escapeHtml(log.timestamp)}</span>
    `;
    myLogsList.appendChild(li);
  });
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

  if (!isRewardModalOpen()) {
    rewardModal.classList.remove('hidden');
    window.history.pushState({ modal: 'reward' }, '', '#reward');
  }
}

function closeRewardPopup() {
  if (!isRewardModalOpen()) return;
  rewardModal.classList.add('hidden');
  if (!isClosingModalByHistory && window.history.state && window.history.state.modal === 'reward') {
    isClosingModalByHistory = true;
    window.history.back();
    setTimeout(() => {
      isClosingModalByHistory = false;
    }, 0);
  }
}

rewardGiftBtn.addEventListener('click', openRewardPopup);
closeRewardModalBtn.addEventListener('click', closeRewardPopup);
rewardModal.addEventListener('click', (e) => {
  if (e.target === rewardModal) closeRewardPopup();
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
