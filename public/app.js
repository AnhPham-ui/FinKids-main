// ==========================================================================
// CLIENT APP LOGIC - SMART KID VN (VANILLA JS)
// ==========================================================================

// Global Application State
let currentUser = null;
let currentChild = null;
let pinInput = '';
let selectedQuestForProof = null;
let selectedQuestForReview = null;
let chartInstance = null;
let selectedRole = 'kid'; // Default role

// Initialize on page load
window.addEventListener('DOMContentLoaded', () => {
  // Check if session exists
  const savedUser = localStorage.getItem('smartkidvn_user');
  if (savedUser) {
    currentUser = JSON.parse(savedUser);
    setupWorkspace();
  } else {
    showView('landing-page');
    // Pre-select kid role visual state on landing
    setTimeout(() => selectRoleOnLanding('kid'), 50);
  }
});

// Select Role on Landing Page
function selectRoleOnLanding(role) {
  selectedRole = role;
  
  const roles = ['parent', 'kid', 'teacher'];
  roles.forEach(r => {
    const card = document.getElementById(`card-role-${r}`);
    if (card) {
      if (r === role) {
        card.classList.add('selected');
      } else {
        card.classList.remove('selected');
      }
    }
  });
  
  playAudioFeedback('click');
}

// Start Selected Role
function startSelectedRoleOnLanding() {
  if (!selectedRole) {
    showToast('Vui lòng chọn vai trò của bạn trước!', 'error');
    return;
  }
  
  if (selectedRole === 'parent') {
    quickLogin('parent_lan', '123456');
  } else if (selectedRole === 'kid') {
    quickLoginKid('Minh');
  } else if (selectedRole === 'teacher') {
    quickLogin('teacher_nam', '123456');
  }
}

// Toast Notifications Helper
function showToast(message, type = 'success') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  
  let icon = 'fa-circle-info';
  if (type === 'success') icon = 'fa-circle-check';
  if (type === 'error') icon = 'fa-circle-exclamation';
  
  toast.innerHTML = `<i class="fa-solid ${icon}"></i> <span>${message}</span>`;
  container.appendChild(toast);
  
  // Audio feedback for notifications
  if (type === 'success') playAudioFeedback('success');
  if (type === 'error') playAudioFeedback('error');
  
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateY(-20px)';
    setTimeout(() => toast.remove(), 300);
  }, 4000);
}

// Visual screen switcher helper
function showView(viewId) {
  // Hide all main wrappers
  document.getElementById('landing-page').classList.add('hidden');
  document.getElementById('app-area').classList.add('hidden');
  document.getElementById('workspace-parent').classList.add('hidden');
  document.getElementById('workspace-kid').classList.add('hidden');
  document.getElementById('workspace-teacher').classList.add('hidden');
  
  // Show target view
  if (viewId === 'landing-page') {
    document.getElementById('landing-page').classList.remove('hidden');
  } else {
    document.getElementById('app-area').classList.remove('hidden');
    document.getElementById(viewId).classList.remove('hidden');
  }
}

// Modal Toggle Handlers
function showAuthModal() {
  document.getElementById('auth-modal').classList.remove('hidden');
  switchAuthTab('login');
}
function hideAuthModal() {
  document.getElementById('auth-modal').classList.add('hidden');
}

// Toggle between Login and Register tabs
function switchAuthTab(tab) {
  const loginForm = document.getElementById('login-form');
  const registerForm = document.getElementById('register-form');
  const loginTabBtn = document.getElementById('tab-login-btn');
  const registerTabBtn = document.getElementById('tab-register-btn');

  if (tab === 'login') {
    loginForm.classList.remove('hidden');
    registerForm.classList.add('hidden');
    loginTabBtn.classList.add('active');
    loginTabBtn.style.color = 'var(--primary)';
    registerTabBtn.classList.remove('active');
    registerTabBtn.style.color = 'var(--text-muted)';
  } else {
    loginForm.classList.add('hidden');
    registerForm.classList.remove('hidden');
    loginTabBtn.classList.remove('active');
    loginTabBtn.style.color = 'var(--text-muted)';
    registerTabBtn.classList.add('active');
    registerTabBtn.style.color = 'var(--primary)';
  }
}

// Onboarding Wizard triggers
function showOnboardingWizard() {
  document.getElementById('parent-onboarding-modal').classList.remove('hidden');
  wizardGoToStep1();
}

function wizardGoToStep1() {
  document.getElementById('onboarding-step-1').classList.remove('hidden');
  document.getElementById('onboarding-step-2').classList.add('hidden');
  document.getElementById('onboarding-step-indicator').innerText = 'Bước 1 trên 2: Tạo hồ sơ cho con';
  document.getElementById('onboarding-progress-bar').style.width = '50%';
}

function wizardGoToStep2() {
  const name = document.getElementById('wizard-child-name').value.trim();
  const age = document.getElementById('wizard-child-age').value.trim();
  const pin = document.getElementById('wizard-child-pin').value.trim();
  
  if (!name) {
    showToast('Vui lòng nhập tên của bé!', 'error');
    return;
  }
  if (!age || isNaN(age) || parseInt(age) <= 0) {
    showToast('Vui lòng nhập tuổi của bé!', 'error');
    return;
  }
  if (!pin || pin.length !== 4 || isNaN(pin)) {
    showToast('Mã PIN của con phải gồm đúng 4 chữ số!', 'error');
    return;
  }
  
  document.getElementById('onboarding-step-1').classList.add('hidden');
  document.getElementById('onboarding-step-2').classList.remove('hidden');
  document.getElementById('onboarding-step-indicator').innerText = 'Bước 2 trên 2: Đặt mục tiêu quà tặng';
  document.getElementById('onboarding-progress-bar').style.width = '100%';
}

async function submitWizardOnboarding() {
  const name = document.getElementById('wizard-child-name').value.trim();
  const age = document.getElementById('wizard-child-age').value.trim();
  const gender = document.getElementById('wizard-child-gender').value;
  const pin = document.getElementById('wizard-child-pin').value.trim();
  const mascot = document.getElementById('wizard-child-mascot').value;
  const targetTitle = document.getElementById('wizard-target-reward-title').value.trim();
  const targetPoints = document.getElementById('wizard-target-reward-points').value.trim();

  if (!targetTitle) {
    showToast('Vui lòng nhập tên quà tặng mục tiêu!', 'error');
    return;
  }
  if (!targetPoints || isNaN(targetPoints) || parseInt(targetPoints) <= 0) {
    showToast('Điểm mục tiêu quà tặng phải lớn hơn 0!', 'error');
    return;
  }

  try {
    const response = await fetch('/api/children', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        parentId: currentUser.id,
        name,
        age: parseInt(age),
        gender,
        mascot_type: mascot,
        pin,
        target_reward_title: targetTitle,
        target_reward_points: parseInt(targetPoints)
      })
    });

    const data = await response.json();
    if (!response.ok) throw new Error(data.error);

    showToast('Thiết lập hồ sơ con và mục tiêu quà tặng thành công!');
    document.getElementById('parent-onboarding-modal').classList.add('hidden');
    
    currentUser.childId = data.id;
    localStorage.setItem('smartkidvn_user', JSON.stringify(currentUser));
    setupWorkspace();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// Link student for parent
function copyParentLinkCode() {
  const code = document.getElementById('parent-child-link-code').innerText;
  navigator.clipboard.writeText(code).then(() => {
    showToast('Đã sao chép mã liên kết lớp học!');
  }).catch(err => {
    showToast('Không thể sao chép tự động: ' + code, 'info');
  });
}

// Handles registering users
async function handleFormRegister(event) {
  event.preventDefault();
  const username = document.getElementById('reg-username').value.trim();
  const password = document.getElementById('reg-password').value.trim();
  const email = document.getElementById('reg-email').value.trim();
  const name = document.getElementById('reg-name').value.trim();
  const role = document.getElementById('reg-role').value;

  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password, email, name, role })
    });
    
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    showToast('Đăng ký tài khoản thành công! Đang tự động đăng nhập...');
    
    currentUser = {
      id: data.id,
      username: data.username,
      name: data.name,
      role: data.role
    };
    localStorage.setItem('smartkidvn_user', JSON.stringify(currentUser));
    hideAuthModal();
    setupWorkspace();
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// Handles logging in users
async function handleFormLogin(event) {
  event.preventDefault();
  const username = document.getElementById('username-input').value.trim();
  const password = document.getElementById('password-input').value.trim();
  await quickLogin(username, password);
}

// Quick login mapping
async function quickLogin(username, password) {
  try {
    const response = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    });
    
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    
    currentUser = data;
    localStorage.setItem('smartkidvn_user', JSON.stringify(currentUser));
    hideAuthModal();
    showToast(`Đăng nhập thành công! Xin chào ${currentUser.name}`);
    setupWorkspace();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// Switch to kid mode (needs PIN entry check)
function quickLoginKid(childName) {
  // Setup a mock user session for kid mode
  currentUser = {
    id: 1,
    username: 'parent_lan',
    name: 'Bé ' + childName,
    role: 'kid',
    childId: 1
  };
  localStorage.setItem('smartkidvn_user', JSON.stringify(currentUser));
  hideAuthModal();
  setupWorkspace();
}

function logout() {
  localStorage.removeItem('smartkidvn_user');
  currentUser = null;
  currentChild = null;
  pinInput = '';
  showView('landing-page');
  showToast('Đã đăng xuất.');
}

// Switch Parent workspace to Kiosk Mode (requires locking verification status)
function switchToKidModeKiosk() {
  if (!currentUser || currentUser.role !== 'parent') return;
  if (!currentUser.childId) {
    showToast('Vui lòng tạo hồ sơ con trước khi chuyển chế độ.', 'error');
    return;
  }
  
  // Switch session role to kid mode
  const kidUser = {
    id: currentUser.id,
    username: currentUser.username,
    name: currentChild ? currentChild.name : 'Con yêu',
    role: 'kid',
    childId: currentUser.childId
  };
  
  localStorage.setItem('smartkidvn_user', JSON.stringify(kidUser));
  currentUser = kidUser;
  
  setupWorkspace();
  showToast('Đã khóa Kiosk Mode! Giao thiết bị cho bé.');
}

// Kiosk Mode Exit Verifications
function triggerKioskExit() {
  document.getElementById('kiosk-exit-modal').classList.remove('hidden');
  document.getElementById('kiosk-exit-input').value = '';
  document.getElementById('kiosk-exit-input').focus();
}

function closeKioskExit() {
  document.getElementById('kiosk-exit-modal').classList.add('hidden');
}

async function submitKioskExit() {
  const credential = document.getElementById('kiosk-exit-input').value.trim();
  if (!credential) {
    showToast('Vui lòng nhập mã PIN con hoặc mật khẩu bố mẹ!', 'error');
    return;
  }
  
  try {
    // 1. Verify child PIN code
    const pinRes = await fetch(`/api/children/${currentUser.childId}/pin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: credential })
    });
    
    let isVerified = false;
    if (pinRes.ok) {
      isVerified = true;
    } else {
      // 2. Fallback check: Parent account password
      const loginRes = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: currentUser.username, password: credential })
      });
      if (loginRes.ok) {
        isVerified = true;
      }
    }
    
    if (isVerified) {
      showToast('Mở khóa thành công! Quay trở lại chế độ Phụ huynh.');
      closeKioskExit();
      
      // Restore parent role session
      const parentUser = {
        id: currentUser.id,
        username: currentUser.username,
        name: 'Phụ huynh',
        role: 'parent',
        childId: currentUser.childId
      };
      
      localStorage.setItem('smartkidvn_user', JSON.stringify(parentUser));
      currentUser = parentUser;
      
      setupWorkspace();
    } else {
      showToast('Mã PIN hoặc Mật khẩu không chính xác!', 'error');
      playAudioFeedback('error');
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// Set up correct role workspace panels
async function setupWorkspace() {
  if (!currentUser) return;

  // Toggle "Chế độ con" button visibility in header
  const kioskBtn = document.getElementById('header-switch-to-kid-btn');
  if (kioskBtn) {
    if (currentUser.role === 'parent') {
      kioskBtn.classList.remove('hidden');
    } else {
      kioskBtn.classList.add('hidden');
    }
  }

  if (currentUser.role === 'parent') {
    // Fetch parent's children if not loaded
    if (!currentUser.childId) {
      try {
        const res = await fetch(`/api/children/parent/${currentUser.id}`);
        const children = await res.json();
        if (children && children.length > 0) {
          currentUser.childId = children[0].id;
          localStorage.setItem('smartkidvn_user', JSON.stringify(currentUser));
        } else {
          // No children associated, open wizard!
          showOnboardingWizard();
          return;
        }
      } catch (err) {
        console.error('Error fetching parent children:', err);
      }
    }
    showView('workspace-parent');
    switchTabParent('quests');
    
  } else if (currentUser.role === 'teacher') {
    showView('workspace-teacher');
    loadTeacherDashboard();
    
  } else if (currentUser.role === 'kid') {
    showView('workspace-kid');
    // Lock screen with PIN by default
    document.getElementById('kid-pin-shield').classList.remove('hidden');
    document.getElementById('kid-dashboard-view').classList.add('hidden');
    clearPin();
  }
}

// ==========================================
// PIN PAD HANDLERS (Kid Shield)
// ==========================================
function pressPin(digit) {
  if (pinInput.length >= 4) return;
  pinInput += digit;
  updatePinDots();
  
  if (pinInput.length === 4) {
    // Small delay for transition
    setTimeout(submitPin, 200);
  }
}

function clearPin() {
  pinInput = '';
  updatePinDots();
}

function updatePinDots() {
  for (let i = 1; i <= 4; i++) {
    const dot = document.getElementById(`pin-dot-${i}`);
    if (i <= pinInput.length) {
      dot.classList.add('active');
    } else {
      dot.classList.remove('active');
    }
  }
}

async function submitPin() {
  try {
    const response = await fetch(`/api/children/${currentUser.childId}/pin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pin: pinInput })
    });
    
    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || 'PIN không chính xác');
    }
    
    // Shield open
    document.getElementById('kid-pin-shield').classList.add('hidden');
    document.getElementById('kid-dashboard-view').classList.remove('hidden');
    showToast('Xin chào Minh! Chúc con có một ngày nhiều niềm vui.');
    loadKidDashboard();
  } catch (error) {
    showToast(error.message, 'error');
    clearPin();
  }
}

// ==========================================
// PARENT WORKSPACE METHODS
// ==========================================

function switchTabParent(tabId) {
  // Tab buttons class toggle
  const items = document.querySelectorAll('#workspace-parent .parent-bottom-nav .bottom-nav-item');
  items.forEach(el => el.classList.remove('active'));
  
  // Contents toggle
  document.getElementById('tab-parent-quests').classList.add('hidden');
  document.getElementById('tab-parent-rewards').classList.add('hidden');
  document.getElementById('tab-parent-reports').classList.add('hidden');
  
  if (tabId === 'quests') {
    if (items[0]) items[0].classList.add('active');
    document.getElementById('tab-parent-quests').classList.remove('hidden');
    loadParentQuests();
  } else if (tabId === 'rewards') {
    if (items[1]) items[1].classList.add('active');
    document.getElementById('tab-parent-rewards').classList.remove('hidden');
    loadParentRewards();
  } else if (tabId === 'reports') {
    if (items[2]) items[2].classList.add('active');
    document.getElementById('tab-parent-reports').classList.remove('hidden');
    loadParentReports();
  }
}

async function loadParentQuests() {
  const childId = currentUser.childId;
  if (!childId) return;

  try {
    // 1. Fetch child profile
    const childRes = await fetch(`/api/children/${childId}`);
    const child = await childRes.json();
    currentChild = child;
    
    document.getElementById('parent-child-name').innerText = `Bé ${child.name}`;
    document.getElementById('parent-child-age').innerText = `${child.age} tuổi - Gói Plus`;
    document.getElementById('parent-child-points').innerText = child.points;

    // 2. Fetch today's quests
    const questsRes = await fetch(`/api/quests/today/${childId}`);
    const todayQuests = await questsRes.json();

    const pendingList = document.getElementById('pending-quests-list');
    const assignedList = document.getElementById('assigned-quests-list');
    pendingList.innerHTML = '';
    assignedList.innerHTML = '';

    let pendingCount = 0;

    todayQuests.forEach(cq => {
      const card = document.createElement('div');
      card.className = 'quest-card';
      
      const catClass = getCategoryClass(cq.category);
      
      card.innerHTML = `
        <div class="quest-category-badge ${catClass}">${cq.category}</div>
        <div class="quest-points">+${cq.points}đ</div>
        <h3 class="quest-title">${cq.title}</h3>
        <p class="quest-desc">${cq.description || 'Không có mô tả chi tiết.'}</p>
        <div class="quest-status-footer">
          <div class="status-label ${getStatusClass(cq.status)}">
            <i class="${getStatusIcon(cq.status)}"></i> ${getStatusText(cq.status)}
          </div>
          ${cq.status === 'completed' ? `<button class="btn btn-sm btn-primary" onclick="openReviewQuest(${cq.id})">Xem duyệt</button>` : ''}
        </div>
      `;

      if (cq.status === 'completed') {
        pendingList.appendChild(card);
        pendingCount++;
      } else {
        assignedList.appendChild(card);
      }
    });

    document.getElementById('pending-quest-count').innerText = pendingCount;
    if (pendingCount === 0) {
      pendingList.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 20px; color: var(--text-muted);">Không có nhiệm vụ nào cần phê duyệt lúc này.</div>`;
    }
    if (assignedList.children.length === 0) {
      assignedList.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 20px; color: var(--text-muted);">Không có nhiệm vụ nào được giao ngày hôm nay.</div>`;
    }

  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function loadParentRewards() {
  const childId = currentUser.childId;
  if (!childId) return;

  try {
    const res = await fetch(`/api/rewards/store/${childId}`);
    const data = await res.json();
    
    // Claim requests list
    const pendingClaimsList = document.getElementById('pending-rewards-list');
    pendingClaimsList.innerHTML = '';

    let pendingCount = 0;
    data.claims.forEach(claim => {
      if (claim.status === 'pending') {
        const card = document.createElement('div');
        card.className = 'reward-card';
        card.innerHTML = `
          <div class="reward-points-required">${claim.points}đ</div>
          <h3 class="reward-title">${claim.title}</h3>
          <p class="subtitle-text">Danh mục: ${claim.category}</p>
          <button class="btn btn-sm btn-primary" onclick="approveClaim(${claim.id})"><i class="fa-solid fa-gift"></i> Trao quà & Hoàn tất</button>
        `;
        pendingClaimsList.appendChild(card);
        pendingCount++;
      }
    });

    if (pendingCount === 0) {
      pendingClaimsList.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 20px; color: var(--text-muted);">Chưa có yêu cầu nhận quà nào từ bé.</div>`;
    }

    // Reward catalog list
    const rewardsCatalogList = document.getElementById('rewards-list');
    rewardsCatalogList.innerHTML = '';

    data.rewards.forEach(reward => {
      const card = document.createElement('div');
      card.className = 'reward-card';
      card.innerHTML = `
        <div class="reward-points-required">${reward.points}đ</div>
        <h3 class="reward-title">${reward.title}</h3>
        <p class="subtitle-text">Loại: ${reward.category}</p>
        <button class="btn btn-sm btn-outline ${currentChild && currentChild.target_reward_id === reward.id ? 'btn-primary' : ''}" onclick="setTargetReward(${reward.id})">
          ${currentChild && currentChild.target_reward_id === reward.id ? '<i class="fa-solid fa-star text-gold"></i> Mục tiêu lớn của bé' : 'Đặt làm mục tiêu'}
        </button>
      `;
      rewardsCatalogList.appendChild(card);
    });

  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function loadParentReports() {
  const childId = currentUser.childId;
  if (!childId) return;

  try {
    const res = await fetch(`/api/reports/weekly/${childId}`);
    const data = await res.json();
    
    const report = data.report;
    const stats = data.stats;

    // Update Report panel text
    document.getElementById('report-assigned-count').innerText = report.quests_assigned;
    document.getElementById('report-completed-count').innerText = report.quests_completed;
    
    const rate = report.quests_assigned > 0 ? Math.round((report.quests_completed / report.quests_assigned) * 100) : 0;
    document.getElementById('report-completion-rate').innerText = `${rate}%`;

    // AI Box content
    document.getElementById('ai-strength-text').innerText = report.strength_summary;
    document.getElementById('ai-weakness-text').innerText = report.weakness_summary;
    document.getElementById('ai-suggestions-text').innerText = report.suggestions;

    // Draw Chart.js report
    const labels = stats.map(s => s.category);
    const assignedData = stats.map(s => s.assigned);
    const approvedData = stats.map(s => s.approved);

    const ctx = document.getElementById('weeklyReportChart').getContext('2d');
    
    if (chartInstance) {
      chartInstance.destroy();
    }

    chartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels.length > 0 ? labels : ['Việc nhà', 'Học tập', 'Kỹ năng', 'Sức khỏe', 'Tự lập'],
        datasets: [
          {
            label: 'Đã giao',
            data: assignedData.length > 0 ? assignedData : [4, 5, 3, 2, 4],
            backgroundColor: 'rgba(99, 102, 241, 0.4)',
            borderColor: 'rgba(99, 102, 241, 1)',
            borderWidth: 1
          },
          {
            label: 'Đã hoàn thành',
            data: approvedData.length > 0 ? approvedData : [3, 4, 2, 2, 3],
            backgroundColor: 'rgba(16, 185, 129, 0.6)',
            borderColor: 'rgba(16, 185, 129, 1)',
            borderWidth: 1
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              stepSize: 1,
              color: '#9ca3af'
            },
            grid: {
              color: 'rgba(255, 255, 255, 0.05)'
            }
          },
          x: {
            ticks: { color: '#9ca3af' },
            grid: { display: false }
          }
        },
        plugins: {
          legend: {
            labels: { color: '#f3f4f6' }
          }
        }
      }
    });

  } catch (error) {
    showToast(error.message, 'error');
  }
}

// Assign Quest Modals
async function openAssignQuestModal() {
  document.getElementById('assign-quest-modal').classList.remove('hidden');
  try {
    const res = await fetch('/api/quests/library');
    const library = await res.json();
    
    const select = document.getElementById('library-quest-select');
    select.innerHTML = '<option value="">-- Tự gõ nhiệm vụ tùy biến phía dưới --</option>';
    
    library.forEach(q => {
      select.innerHTML += `<option value="${q.id}" data-title="${q.title}" data-desc="${q.description}" data-cat="${q.category}" data-points="${q.points}">${q.category} - ${q.title} (+${q.points}đ)</option>`;
    });
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function closeAssignQuestModal() {
  document.getElementById('assign-quest-modal').classList.add('hidden');
}

function onLibraryQuestChange() {
  const select = document.getElementById('library-quest-select');
  const option = select.options[select.selectedIndex];
  
  if (select.value === '') {
    document.getElementById('custom-quest-title').value = '';
    document.getElementById('custom-quest-desc').value = '';
    document.getElementById('custom-quest-category').value = 'Việc nhà';
    document.getElementById('custom-quest-points').value = '10';
  } else {
    document.getElementById('custom-quest-title').value = option.getAttribute('data-title');
    document.getElementById('custom-quest-desc').value = option.getAttribute('data-desc');
    document.getElementById('custom-quest-category').value = option.getAttribute('data-cat');
    document.getElementById('custom-quest-points').value = option.getAttribute('data-points');
  }
}

async function submitAssignQuest() {
  const select = document.getElementById('library-quest-select');
  let questId = select.value;
  const childId = currentUser.childId;

  const title = document.getElementById('custom-quest-title').value;
  const description = document.getElementById('custom-quest-desc').value;
  const category = document.getElementById('custom-quest-category').value;
  const points = parseInt(document.getElementById('custom-quest-points').value);

  if (!title || !category || isNaN(points)) {
    return showToast('Vui lòng nhập đầy đủ Tên, Phân loại và Điểm.', 'error');
  }

  try {
    // If not selected from library, create a custom quest in the library database first
    if (!questId) {
      const createRes = await fetch('/api/quests/library', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, category, points, created_by: currentUser.id })
      });
      const createData = await createRes.json();
      if (!createRes.ok) throw new Error(createData.error);
      questId = createData.id;
    }

    // Now assign
    const assignRes = await fetch('/api/quests/assign', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ childId, questId })
    });
    
    const assignData = await assignRes.json();
    if (!assignRes.ok) throw new Error(assignData.error);

    showToast('Đã giao nhiệm vụ thành công cho con!');
    closeAssignQuestModal();
    loadParentQuests();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// Reward Modals
function openCreateRewardModal() {
  document.getElementById('create-reward-modal').classList.remove('hidden');
}
function closeCreateRewardModal() {
  document.getElementById('create-reward-modal').classList.add('hidden');
}

async function submitCreateReward() {
  const title = document.getElementById('reward-title-input').value;
  const category = document.getElementById('reward-category-input').value;
  const points = parseInt(document.getElementById('reward-points-input').value);

  if (!title || !category || isNaN(points)) {
    return showToast('Vui lòng điền đầy đủ thông tin phần thưởng.', 'error');
  }

  try {
    const res = await fetch('/api/rewards/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ parentId: currentUser.id, title, category, points })
    });
    
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    showToast('Đã tạo thành công phần thưởng mới!');
    closeCreateRewardModal();
    loadParentRewards();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function setTargetReward(rewardId) {
  const childId = currentUser.childId;
  try {
    const res = await fetch('/api/rewards/set-target', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ childId, rewardId })
    });
    if (!res.ok) throw new Error('Không thể đổi mục tiêu.');
    showToast('Đã cập nhật mục tiêu lớn cho bé thành công!');
    loadParentRewards();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function approveClaim(claimId) {
  try {
    const res = await fetch('/api/rewards/approve-claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ claimId })
    });
    if (!res.ok) throw new Error('Duyệt nhận quà thất bại.');
    showToast('Chúc mừng bé! Đã trao quà thực tế và tích lũy thói quen.');
    loadParentRewards();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// Review submissions modal
async function openReviewQuest(cqId) {
  selectedQuestForReview = cqId;
  document.getElementById('review-submission-modal').classList.remove('hidden');
  
  try {
    // Fill mockup preview
    const childId = currentUser.childId;
    const questsRes = await fetch(`/api/quests/today/${childId}`);
    const todayQuests = await questsRes.json();
    const target = todayQuests.find(q => q.id === cqId);
    
    if (target) {
      document.getElementById('review-quest-title').innerText = target.title;
      document.getElementById('review-quest-points').innerText = `+${target.points}đ`;
      document.getElementById('review-quest-notes').innerText = target.notes ? `"${target.notes}"` : '"Con đã làm xong rồi ạ!"';
    }
  } catch (err) {
    showToast(err.message, 'error');
  }
}

function closeReviewSubmissionModal() {
  document.getElementById('review-submission-modal').classList.add('hidden');
  selectedQuestForReview = null;
}

async function submitReviewAction(action) {
  const feedback = document.getElementById('review-feedback').value;
  if (!selectedQuestForReview) return;

  try {
    const res = await fetch('/api/quests/approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        childQuestId: selectedQuestForReview,
        action: action,
        feedback: feedback
      })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    if (action === 'approve') {
      showToast('Đã phê duyệt nhiệm vụ và cộng điểm cho bé!');
    } else {
      showToast('Đã gửi yêu cầu bé thực hiện lại nhiệm vụ này.', 'info');
    }
    
    closeReviewSubmissionModal();
    loadParentQuests();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// ==========================================
// KID WORKSPACE METHODS
// ==========================================

function switchTabKid(tabId) {
  const btns = document.querySelectorAll('.kid-nav-tabs .kid-tab-btn');
  btns.forEach(b => b.classList.remove('active'));

  document.getElementById('tab-kid-quests').classList.add('hidden');
  document.getElementById('tab-kid-shop').classList.add('hidden');
  document.getElementById('tab-kid-badges').classList.add('hidden');

  if (tabId === 'quests') {
    document.getElementById('kid-tab-quests-btn').classList.add('active');
    document.getElementById('tab-kid-quests').classList.remove('hidden');
    loadKidQuests();
  } else if (tabId === 'shop') {
    document.getElementById('kid-tab-shop-btn').classList.add('active');
    document.getElementById('tab-kid-shop').classList.remove('hidden');
    loadKidShop();
  } else if (tabId === 'badges') {
    document.getElementById('kid-tab-badges-btn').classList.add('active');
    document.getElementById('tab-kid-badges').classList.remove('hidden');
  }
}

async function loadKidDashboard() {
  const childId = currentUser.childId;
  try {
    const res = await fetch(`/api/children/${childId}`);
    const child = await res.json();
    currentChild = child;

    document.getElementById('kid-points-total').innerText = child.points;
    
    // Mascot speech welcoming
    const bubble = document.getElementById('mascot-speech-bubble');
    if (child.target_reward_title) {
      document.getElementById('kid-target-title').innerText = child.target_reward_title;
      document.getElementById('kid-target-points').innerText = child.target_reward_points;
      
      const percent = child.target_reward_points > 0 ? Math.min(100, Math.round((child.points / child.target_reward_points) * 100)) : 0;
      document.getElementById('kid-target-progress-fill').style.width = `${percent}%`;
      document.getElementById('kid-target-progress-percent').innerText = `${percent}%`;
      
      if (percent >= 100) {
        bubble.innerText = `Woah! Con đã đủ ${child.points} điểm rồi! Hãy vào mục Đổi quà để nhận món quà "${child.target_reward_title}" nhe!`;
      } else {
        bubble.innerText = `Chào ${child.name}! Con có thêm điểm chưa? Chỉ còn thiếu ${child.target_reward_points - child.points} điểm nữa là đạt được "${child.target_reward_title}" rồi!`;
      }
    } else {
      document.getElementById('kid-target-title').innerText = 'Chưa chọn';
      document.getElementById('kid-target-points').innerText = '0';
      document.getElementById('kid-target-progress-fill').style.width = `0%`;
      document.getElementById('kid-target-progress-percent').innerText = `0%`;
      bubble.innerText = `Chào ${child.name}! Hãy bảo bố mẹ đặt mục tiêu quà tặng để con có động lực rèn luyện nhé!`;
    }

    switchTabKid('quests');

  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function loadKidQuests() {
  const childId = currentUser.childId;
  try {
    const res = await fetch(`/api/quests/today/${childId}`);
    const quests = await res.json();

    const list = document.getElementById('kid-quests-list');
    list.innerHTML = '';

    quests.forEach(cq => {
      const card = document.createElement('div');
      card.className = `kid-quest-card ${cq.status}`;
      
      let actionHtml = '';
      if (cq.status === 'pending') {
        actionHtml = `<button class="btn btn-primary btn-block" onclick="openSubmitProof(${cq.id}, '${cq.title.replace(/'/g, "\\'")}')">Làm xong!</button>`;
      } else if (cq.status === 'completed') {
        actionHtml = `<div class="text-orange" style="font-weight:600; text-align:center;"><i class="fa-solid fa-hourglass-half"></i> Chờ bố mẹ duyệt</div>`;
      } else if (cq.status === 'approved') {
        actionHtml = `<div class="text-success" style="font-weight:600; text-align:center;"><i class="fa-solid fa-circle-check"></i> Đã nhận +${cq.points}đ</div>`;
      } else if (cq.status === 'rejected') {
        actionHtml = `
          <div class="text-red" style="font-weight:600; text-align:center; margin-bottom: 10px;"><i class="fa-solid fa-circle-xmark"></i> Cần làm lại</div>
          <button class="btn btn-primary btn-block" onclick="openSubmitProof(${cq.id}, '${cq.title.replace(/'/g, "\\'")}')">Nộp lại báo cáo</button>
        `;
      }

      const catClass = getCategoryClass(cq.category);

      card.innerHTML = `
        <div class="quest-category-badge ${catClass}">${cq.category}</div>
        <div class="quest-points" style="top:24px; right:24px;">+${cq.points}đ</div>
        <h3 class="quest-title" style="margin-top:10px; margin-bottom:12px;">${cq.title}</h3>
        <p class="quest-desc" style="margin-bottom:20px;">${cq.description || 'Nhiệm vụ hàng ngày giúp rèn luyện bản thân.'}</p>
        <div>${actionHtml}</div>
      `;
      list.appendChild(card);
    });

    if (quests.length === 0) {
      list.innerHTML = `<div style="grid-column: 1/-1; text-align: center; padding: 20px; color: var(--text-muted);">Hôm nay con chưa có nhiệm vụ nào.</div>`;
    }
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function loadKidShop() {
  const childId = currentUser.childId;
  try {
    const res = await fetch(`/api/rewards/store/${childId}`);
    const data = await res.json();
    
    const list = document.getElementById('kid-shop-list');
    list.innerHTML = '';

    data.rewards.forEach(reward => {
      const card = document.createElement('div');
      card.className = 'reward-card';
      
      // Check if child has claimed this reward already
      const activeClaim = data.claims.find(c => c.reward_id === reward.id && c.status === 'pending');
      const deliveredClaim = data.claims.find(c => c.reward_id === reward.id && c.status === 'claimed');

      let actionBtn = '';
      if (activeClaim) {
        actionBtn = `<button class="btn btn-block btn-outline" disabled><i class="fa-solid fa-clock"></i> Chờ bố mẹ mua quà</button>`;
      } else if (currentChild.points < reward.points) {
        actionBtn = `<button class="btn btn-block btn-outline" disabled>Thiếu ${reward.points - currentChild.points}đ để đổi</button>`;
      } else {
        actionBtn = `<button class="btn btn-block btn-primary" onclick="claimReward(${reward.id})"><i class="fa-solid fa-basket-shopping"></i> Đổi quà nỗ lực</button>`;
      }

      card.innerHTML = `
        <div class="reward-points-required" style="color: #fbbf24;">${reward.points}đ</div>
        <h3 class="reward-title">${reward.title}</h3>
        <p class="subtitle-text" style="margin-bottom:20px;">Loại: ${reward.category}</p>
        <div>${actionBtn}</div>
      `;
      list.appendChild(card);
    });

  } catch (error) {
    showToast(error.message, 'error');
  }
}

// Submit proof dialog (Kid)
function openSubmitProof(cqId, title) {
  selectedQuestForProof = cqId;
  document.getElementById('proof-quest-title').innerText = title;
  
  // Reset preview
  document.getElementById('proof-photo-placeholder').classList.remove('hidden');
  document.getElementById('proof-photo-preview').classList.add('hidden');
  document.getElementById('proof-notes').value = '';
  
  document.getElementById('submit-proof-modal').classList.remove('hidden');
}

function closeSubmitProofModal() {
  document.getElementById('submit-proof-modal').classList.add('hidden');
  selectedQuestForProof = null;
}

function simulatePhotoUpload() {
  document.getElementById('proof-photo-placeholder').classList.add('hidden');
  document.getElementById('proof-photo-preview').classList.remove('hidden');
  showToast('Đã chụp ảnh công việc hoàn thành thành công!');
}

async function submitQuestWithProof() {
  const notes = document.getElementById('proof-notes').value;
  const isPhotoUploaded = !document.getElementById('proof-photo-preview').classList.contains('hidden');

  if (!selectedQuestForProof) return;
  if (!isPhotoUploaded) {
    return showToast('Vui lòng chụp ảnh báo cáo công việc hoàn thành.', 'error');
  }

  try {
    const res = await fetch('/api/quests/submit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        childQuestId: selectedQuestForProof,
        notes: notes,
        imageProof: 'simulated_image_url.png' // simulated proof
      })
    });

    if (!res.ok) throw new Error('Nộp báo cáo thất bại.');
    
    playAudioFeedback('success'); // Cheer noise!
    showToast('Đã gửi báo cáo cho bố mẹ. Đợi bố mẹ phê duyệt để nhận điểm nhé!');
    closeSubmitProofModal();
    loadKidDashboard();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

async function claimReward(rewardId) {
  const childId = currentUser.childId;
  try {
    const res = await fetch('/api/rewards/claim', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ childId, rewardId })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    playAudioFeedback('claim'); // Magic sound!
    showToast('Đã đăng ký đổi quà thành công! Hãy báo bố mẹ tặng quà thực tế nhé.');
    loadKidDashboard();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// ==========================================
// TEACHER WORKSPACE METHODS
// ==========================================

async function loadTeacherDashboard() {
  const teacherId = currentUser.id;
  try {
    const classId = 1; // Default classroom id
    const res = await fetch(`/api/classrooms/students/${classId}`);
    const students = await res.json();

    const tbody = document.getElementById('teacher-students-list');
    tbody.innerHTML = '';

    if (students.length === 0) {
      tbody.innerHTML = `<tr><td colspan="3" style="text-align:center; padding:15px; color:var(--text-muted);">Chưa có học sinh liên kết.</td></tr>`;
      return;
    }

    students.forEach(st => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td style="padding:6px;"><i class="fa-solid fa-child" style="color:var(--primary); margin-right:4px;"></i> <strong>${st.name}</strong><br><small style="color:var(--text-muted);">PH: ${st.parent_name}</small></td>
        <td style="text-align:center; padding:6px; font-weight:800; color:var(--color-warning);"><i class="fa-solid fa-star"></i> ${st.points}</td>
        <td style="text-align:center; padding:6px;">
          <button class="btn btn-sm btn-outline" onclick="giveClassroomStars(${st.child_id}, 10)" style="padding:4px 8px; font-size:0.75rem;">+10 Sao</button>
        </td>
      `;
      tbody.appendChild(row);
    });

  } catch (error) {
    showToast(error.message, 'error');
  }
}

// Teacher link student using code
async function submitLinkStudent() {
  const linkCode = document.getElementById('teacher-link-code-input').value.trim();
  if (!linkCode) {
    showToast('Vui lòng nhập mã liên kết lớp học của con!', 'error');
    return;
  }
  
  const classroomId = 1; // Default demo class
  try {
    const res = await fetch('/api/classrooms/link-student', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ classroomId, linkCode })
    });
    
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    
    showToast(`Đã liên kết học sinh ${data.studentName} thành công!`);
    document.getElementById('teacher-link-code-input').value = '';
    loadTeacherDashboard(); // Refresh students roster
  } catch (err) {
    showToast(err.message, 'error');
  }
}

// Teacher assign class quest modals
async function openAssignClassQuestModal() {
  document.getElementById('assign-class-quest-modal').classList.remove('hidden');
  try {
    const res = await fetch('/api/quests/library');
    const library = await res.json();
    const select = document.getElementById('teacher-quest-select');
    select.innerHTML = '';
    
    library.forEach(q => {
      select.innerHTML += `<option value="${q.id}">${q.category} - ${q.title} (+${q.points}đ)</option>`;
    });
  } catch (error) {
    showToast(error.message, 'error');
  }
}

function closeAssignClassQuestModal() {
  document.getElementById('assign-class-quest-modal').classList.add('hidden');
}

async function submitAssignClassQuest() {
  const questId = document.getElementById('teacher-quest-select').value;
  const classroomId = 1; // Default MVP class

  if (!questId) return;

  try {
    const res = await fetch('/api/classrooms/assign-quest', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ classroomId, questId })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    showToast(`Đã giao thành công bài tập tới ${data.count} học sinh trong lớp!`);
    closeAssignClassQuestModal();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// Quick bonus points from teacher
async function giveClassroomStars(childId, amount) {
  try {
    const res = await fetch('/api/classrooms/stars', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ childId, stars: amount })
    });

    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    showToast(`Đã cộng ${amount} sao khen thưởng thành công!`);
    loadTeacherDashboard();
  } catch (error) {
    showToast(error.message, 'error');
  }
}

// ==========================================
// STYLING/MAPPING UTILITY FUNCTIONS
// ==========================================

function getCategoryClass(cat) {
  if (cat === 'Học tập') return 'cat-hoc-tap';
  if (cat === 'Tự lập') return 'cat-tu-lap';
  if (cat === 'Việc nhà') return 'cat-viec-nha';
  if (cat === 'Kỹ năng') return 'cat-ky-nang';
  if (cat === 'Sức khỏe') return 'cat-suc-khoe';
  return 'cat-viec-nha';
}

function getStatusClass(status) {
  if (status === 'pending') return 'status-pending';
  if (status === 'completed') return 'status-completed';
  if (status === 'approved') return 'status-approved';
  if (status === 'rejected') return 'status-rejected';
  return 'status-pending';
}

function getStatusIcon(status) {
  if (status === 'pending') return 'fa-regular fa-clock';
  if (status === 'completed') return 'fa-solid fa-hourglass-half';
  if (status === 'approved') return 'fa-solid fa-circle-check';
  if (status === 'rejected') return 'fa-solid fa-circle-xmark';
  return 'fa-regular fa-clock';
}

function getStatusText(status) {
  if (status === 'pending') return 'Chưa làm';
  if (status === 'completed') return 'Đang chờ duyệt';
  if (status === 'approved') return 'Đã duyệt';
  if (status === 'rejected') return 'Cần làm lại';
  return 'Chưa làm';
}

// Web Audio API Retro synthesizer feedback
let audioContext = null;

function playAudioFeedback(type) {
  try {
    if (!audioContext) {
      audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    
    // Resume context if suspended
    if (audioContext.state === 'suspended') {
      audioContext.resume();
    }

    const osc = audioContext.createOscillator();
    const gain = audioContext.createGain();
    
    osc.connect(gain);
    gain.connect(audioContext.destination);
    
    const now = audioContext.currentTime;

    if (type === 'success') {
      // 8-bit retro level up sound
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(400, now);
      osc.frequency.exponentialRampToValueAtTime(800, now + 0.15);
      
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.15);
      
      osc.start(now);
      osc.stop(now + 0.15);
    } else if (type === 'claim') {
      // Magic coins sound
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.setValueAtTime(659.25, now + 0.08); // E5
      osc.frequency.setValueAtTime(783.99, now + 0.16); // G5
      osc.frequency.setValueAtTime(1046.50, now + 0.24); // C6
      
      gain.gain.setValueAtTime(0.15, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.4);
      
      osc.start(now);
      osc.stop(now + 0.4);
    } else if (type === 'click') {
      // Short 8-bit synthesizer click beep
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, now); // D5
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.linearRampToValueAtTime(0.001, now + 0.06);
      osc.start(now);
      osc.stop(now + 0.06);
    } else if (type === 'error') {
      // Buzz error
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(120, now);
      osc.frequency.linearRampToValueAtTime(80, now + 0.25);
      
      gain.gain.setValueAtTime(0.1, now);
      gain.gain.linearRampToValueAtTime(0.01, now + 0.25);
      
      osc.start(now);
      osc.stop(now + 0.25);
    }
  } catch (err) {
    console.warn('Audio Web API not supported or user gesture required.', err);
  }
}
