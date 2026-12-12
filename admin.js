// ★ 배포한 Google Apps Script 웹 앱 URL을 입력하세요.
const GAS_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbxP3PiboebyqRklmB47mRBmz6iDHx_MznplEakZybpEjY-AX6ZedthyU2Bsah4lOr-ATg/exec';

let adminPassword = '';
let pendingStudents = [];
let approvedStudents = [];
let goalCount = 30;
let rewards = {};
let lastAdminRefreshedAt = '';
let inactivityTimer = null;
const SESSION_TIMEOUT_MS = 15 * 60 * 1000;

const loginSection = document.getElementById('loginSection');
const dashboardSection = document.getElementById('dashboardSection');
const loginForm = document.getElementById('loginForm');
const passwordInput = document.getElementById('passwordInput');
const logoutBtn = document.getElementById('logoutBtn');
const reloadAdminBtn = document.getElementById('reloadAdminBtn');

const adminLastRefreshed = document.getElementById('adminLastRefreshed');
const goalForm = document.getElementById('goalForm');
const goalInput = document.getElementById('goalInput');
const rewardsForm = document.getElementById('rewardsForm');
const rewardInputsContainer = document.getElementById('rewardInputsContainer');
const globalReason = document.getElementById('globalReason');
const pendingCount = document.getElementById('pendingCount');
const approvedCount = document.getElementById('approvedCount');
const pendingList = document.getElementById('pendingList');
const approvedList = document.getElementById('approvedList');
const toast = document.getElementById('toast');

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
  if (!adminPassword) return;
  clearTimeout(inactivityTimer);
  inactivityTimer = setTimeout(() => {
    logout('장시간 동작이 없어 자동 로그아웃되었습니다.');
  }, SESSION_TIMEOUT_MS);
}

['click', 'keydown', 'mousemove', 'touchstart'].forEach(evt => {
  document.addEventListener(evt, resetInactivityTimer);
});

async function callApi(payload) {
  const res = await fetch(GAS_WEB_APP_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  return await res.json();
}

loginForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const pw = passwordInput.value;
  showToast('확인 중...', 0);

  try {
    const res = await callApi({ action: 'verifyAdmin', password: pw });
    if (res.status === 'success') {
      adminPassword = pw;
      passwordInput.value = '';
      loginSection.classList.add('hidden');
      dashboardSection.classList.remove('hidden');
      resetInactivityTimer();
      await loadAdminData(false);
      showToast('로그인되었습니다.', 2000);
    } else {
      toast.classList.add('hidden');
      alert(res.message || '로그인 실패');
    }
  } catch (err) {
    toast.classList.add('hidden');
    alert('서버 연결 오류: GAS URL을 확인해주세요.');
  }
});

function logout(msg) {
  adminPassword = '';
  lastAdminRefreshedAt = '';
  clearTimeout(inactivityTimer);
  dashboardSection.classList.add('hidden');
  loginSection.classList.remove('hidden');
  if (msg) alert(msg);
}

logoutBtn.addEventListener('click', () => logout());
reloadAdminBtn.addEventListener('click', () => loadAdminData(true));

async function loadAdminData(showRefreshToast = true) {
  if (showRefreshToast) {
    showToast('새로고침 중...', 0);
  }

  try {
    const res = await callApi({ action: 'getAdminData', password: adminPassword });
    if (res.status === 'success') {
      const doneTime = formatNowKorean();
      lastAdminRefreshedAt = doneTime;
      adminLastRefreshed.textContent = `마지막 새로고침: ${doneTime}`;

      pendingStudents = res.pendingStudents || [];
      approvedStudents = res.approvedStudents || [];
      goalCount = Number(res.goalCount) || 30;
      rewards = res.rewards || {};
      goalInput.value = goalCount;
      renderMilestoneInputs();
      renderAll();

      if (showRefreshToast) {
        showToast(`새로고침 완료 (${doneTime})`, 2400);
      }
    } else if (res.status === 'unauthorized') {
      toast.classList.add('hidden');
      logout(res.message);
    } else if (showRefreshToast) {
      showToast('새로고침 실패', 2000);
    }
  } catch (err) {
    console.error(err);
    if (showRefreshToast) {
      showToast('새로고침 실패', 2000);
    }
  }
}

function renderMilestoneInputs() {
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

  showToast('상품 저장 중...', 0);
  const res = await callApi({
    action: 'updateRewards',
    password: adminPassword,
    rewards: updatedRewards
  });

  if (res.status === 'success') {
    rewards = updatedRewards;
    showToast(res.message, 2200);
  } else {
    toast.classList.add('hidden');
    alert(res.message || '상품 저장 실패');
  }
});

function renderAll() {
  pendingCount.textContent = pendingStudents.length;
  approvedCount.textContent = approvedStudents.length;

  pendingList.innerHTML = '';
  if (pendingStudents.length === 0) {
    pendingList.innerHTML = '<p class="empty-msg">승인 대기 중인 학생 계정이 없습니다.</p>';
  } else {
    pendingStudents.forEach(s => {
      const row = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = `
        <div class="item-meta">
          <div class="item-title-line">
            <span class="item-name">${escapeHtml(s.name)}</span>
            <span class="item-id">@${escapeHtml(s.username)}</span>
          </div>
          <span class="item-sub">신청일: ${escapeHtml(s.createdAt)}</span>
        </div>
        <div class="action-group">
          <button type="button" class="btn-action btn-approve" onclick="decideApproval('${escapeJs(s.username)}', 'APPROVE')">승인</button>
          <button type="button" class="btn-action btn-reject" onclick="decideApproval('${escapeJs(s.username)}', 'REJECT')">거절</button>
        </div>
      `;
      pendingList.appendChild(row);
    });
  }

  approvedList.innerHTML = '';
  if (approvedStudents.length === 0) {
    approvedList.innerHTML = '<p class="empty-msg">승인된 학생이 없습니다.</p>';
  } else {
    approvedStudents.forEach(s => {
      const row = document.createElement('div');
      row.className = 'item-row';
      row.innerHTML = `
        <div class="item-meta">
          <div class="item-title-line">
            <span class="item-name">${escapeHtml(s.name)}</span>
            <span class="item-id">@${escapeHtml(s.username)}</span>
            <span class="sticker-badge">${s.stickers} / ${goalCount}개</span>
          </div>
        </div>
        <div class="action-group">
          <button type="button" class="btn-action btn-minus" onclick="changeSticker('${escapeJs(s.username)}', -1)">-1</button>
          <button type="button" class="btn-action btn-plus" onclick="changeSticker('${escapeJs(s.username)}', 1)">+1</button>
          <button type="button" class="btn-action btn-plus" onclick="changeSticker('${escapeJs(s.username)}', 2)">+2</button>
          <button type="button" class="btn-action btn-del" onclick="removeStudent('${escapeJs(s.username)}', '${escapeJs(s.name)}')">삭제</button>
        </div>
      `;
      approvedList.appendChild(row);
    });
  }
}

window.decideApproval = async function(username, decision) {
  showToast('처리 중...', 0);
  const res = await callApi({
    action: 'setStudentApproval',
    password: adminPassword,
    username,
    decision
  });
  if (res.status === 'success') {
    showToast(res.message, 2200);
    await loadAdminData(false);
  } else {
    toast.classList.add('hidden');
    alert(res.message);
  }
};

window.changeSticker = async function(username, delta) {
  const reason = globalReason.value.trim();
  showToast('반영 중...', 0);
  const res = await callApi({
    action: 'updateSticker',
    password: adminPassword,
    username,
    delta,
    reason
  });
  if (res.status === 'success') {
    showToast(res.message, 2200);
    await loadAdminData(false);
  } else {
    toast.classList.add('hidden');
    alert(res.message);
  }
};

window.removeStudent = async function(username, name) {
  if (!confirm(`'${name}'(@${username}) 계정을 삭제할까요?`)) return;
  showToast('삭제 중...', 0);
  const res = await callApi({
    action: 'deleteStudent',
    password: adminPassword,
    username
  });
  if (res.status === 'success') {
    showToast(res.message, 2200);
    await loadAdminData(false);
  } else {
    toast.classList.add('hidden');
    alert(res.message);
  }
};

goalForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  const newGoal = Number(goalInput.value);
  showToast('저장 중...', 0);
  const res = await callApi({
    action: 'updateGoal',
    password: adminPassword,
    goalCount: newGoal
  });
  if (res.status === 'success') {
    showToast(res.message, 2200);
    await loadAdminData(false);
  } else {
    toast.classList.add('hidden');
    alert(res.message);
  }
});

function showToast(msg, autoHideMs = 2200) {
  toast.textContent = msg;
  toast.classList.remove('hidden');
  clearTimeout(toast._timer);
  if (autoHideMs > 0) {
    toast._timer = setTimeout(() => {
      toast.classList.add('hidden');
    }, autoHideMs);
  }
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
