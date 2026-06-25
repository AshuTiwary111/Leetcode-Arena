// =============================================
//  LEETCODE 1v1 ARENA — Application Logic
// =============================================

const API_BASE = 'https://alfa-leetcode-api.onrender.com';
const REFRESH_INTERVAL = 60; // seconds

// --- State ---
let state = {
  player1: null,
  player2: null,
  p1Username: '',
  p2Username: '',
  refreshTimer: null,
  countdown: REFRESH_INTERVAL,
  countdownInterval: null,
};

// --- DOM References ---
const $ = (id) => document.getElementById(id);

const DOM = {
  entryScreen: $('entry-screen'),
  arenaScreen: $('arena-screen'),
  inputP1: $('input-player1'),
  inputP2: $('input-player2'),
  btnBattle: $('btn-battle'),
  btnRefresh: $('btn-refresh'),
  btnChangePlayers: $('btn-change-players'),
  entryError: $('entry-error'),
  loadingOverlay: $('loading-overlay'),
  liveBadge: $('live-badge'),
  winnerBanner: $('winner-banner'),
  refreshProgress: $('refresh-progress'),
  countdown: $('countdown'),
};

// --- Particles Background ---
function createParticles() {
  const container = $('particles');
  const count = 30;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('div');
    p.className = 'particle';
    p.style.left = Math.random() * 100 + '%';
    p.style.animationDuration = (8 + Math.random() * 12) + 's';
    p.style.animationDelay = Math.random() * 10 + 's';
    p.style.width = (1 + Math.random() * 2) + 'px';
    p.style.height = p.style.width;
    container.appendChild(p);
  }
}

// --- API Calls ---
async function fetchUserProfile(username) {
  const res = await fetch(`${API_BASE}/${username}`);
  if (!res.ok) throw new Error(`User "${username}" not found`);
  return res.json();
}

async function fetchUserSolved(username) {
  const res = await fetch(`${API_BASE}/${username}/solved`);
  if (!res.ok) throw new Error(`Could not fetch solved data for "${username}"`);
  return res.json();
}

async function fetchUserContest(username) {
  const res = await fetch(`${API_BASE}/${username}/contest`);
  if (!res.ok) throw new Error(`Could not fetch contest data for "${username}"`);
  return res.json();
}

async function fetchUserCalendar(username) {
  const res = await fetch(`${API_BASE}/${username}/calendar`);
  if (!res.ok) throw new Error(`Could not fetch calendar data for "${username}"`);
  return res.json();
}

// --- Calendar Helpers ---
function getTodaySubmissions(calendarData) {
  if (!calendarData || !calendarData.submissionCalendar) return 0;
  try {
    const calendar = typeof calendarData.submissionCalendar === 'string'
      ? JSON.parse(calendarData.submissionCalendar)
      : calendarData.submissionCalendar;
    // Get today's date at midnight UTC
    const now = new Date();
    const todayMidnight = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const todayTimestamp = Math.floor(todayMidnight.getTime() / 1000);
    return calendar[todayTimestamp] || 0;
  } catch {
    return 0;
  }
}

function getStreak(calendarData) {
  return calendarData?.streak || 0;
}

function getTodayDateString() {
  return new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

async function fetchAllData(username) {
  const [profile, solved, contest, calendar] = await Promise.all([
    fetchUserProfile(username),
    fetchUserSolved(username),
    fetchUserContest(username),
    fetchUserCalendar(username),
  ]);
  return { profile, solved, contest, calendar };
}

// --- UI Helpers ---
function showLoading(show) {
  DOM.loadingOverlay.style.display = show ? 'flex' : 'none';
}

function showError(msg) {
  DOM.entryError.textContent = msg;
  DOM.entryError.style.opacity = msg ? '1' : '0';
}

function animateValue(el, newValue) {
  const oldText = el.textContent;
  const newText = String(newValue);
  if (oldText !== newText && oldText !== '—') {
    el.classList.remove('value-updated');
    void el.offsetWidth; // force reflow
    el.classList.add('value-updated');
  }
  el.textContent = newText;
}

function setBarWidths(barP1Id, barP2Id, v1, v2) {
  const p1Bar = $(barP1Id);
  const p2Bar = $(barP2Id);
  const total = v1 + v2;
  if (total === 0) {
    p1Bar.style.width = '50%';
    p2Bar.style.width = '50%';
  } else {
    p1Bar.style.width = ((v1 / total) * 100) + '%';
    p2Bar.style.width = ((v2 / total) * 100) + '%';
  }
}

function setWinnerBadge(badgeId, v1, v2, lowerIsBetter = false) {
  const badge = $(badgeId);
  badge.className = 'battle-card__winner-badge';
  
  let winner;
  if (lowerIsBetter) {
    if (v1 < v2) winner = 'p1';
    else if (v2 < v1) winner = 'p2';
    else winner = 'tie';
  } else {
    if (v1 > v2) winner = 'p1';
    else if (v2 > v1) winner = 'p2';
    else winner = 'tie';
  }
  
  if (winner === 'p1') {
    badge.textContent = '🔴 WINS';
    badge.classList.add('show', 'p1-wins');
    return 1;
  } else if (winner === 'p2') {
    badge.textContent = '🔵 WINS';
    badge.classList.add('show', 'p2-wins');
    return -1;
  } else {
    badge.textContent = 'TIE';
    badge.classList.add('show', 'tied');
    return 0;
  }
}

function formatNumber(n) {
  if (n === undefined || n === null) return '—';
  if (typeof n === 'number' && !Number.isInteger(n)) return Math.round(n).toLocaleString();
  return Number(n).toLocaleString();
}

// --- Render Arena ---
function renderArena() {
  const p1 = state.player1;
  const p2 = state.player2;
  
  if (!p1 || !p2) return;
  
  // Profile Info
  $('p1-avatar').src = p1.profile.avatar || 'https://assets.leetcode.com/users/default_avatar.jpg';
  $('p2-avatar').src = p2.profile.avatar || 'https://assets.leetcode.com/users/default_avatar.jpg';
  $('p1-name').textContent = p1.profile.name || p1.profile.username || state.p1Username;
  $('p2-name').textContent = p2.profile.name || p2.profile.username || state.p2Username;
  $('p1-username').textContent = '@' + state.p1Username;
  $('p2-username').textContent = '@' + state.p2Username;
  
  // Solved Stats
  const p1Total = p1.solved.solvedProblem || 0;
  const p2Total = p2.solved.solvedProblem || 0;
  const p1Easy = p1.solved.easySolved || 0;
  const p2Easy = p2.solved.easySolved || 0;
  const p1Medium = p1.solved.mediumSolved || 0;
  const p2Medium = p2.solved.mediumSolved || 0;
  const p1Hard = p1.solved.hardSolved || 0;
  const p2Hard = p2.solved.hardSolved || 0;
  
  animateValue($('p1-total-solved'), formatNumber(p1Total));
  animateValue($('p2-total-solved'), formatNumber(p2Total));
  animateValue($('p1-easy'), formatNumber(p1Easy));
  animateValue($('p2-easy'), formatNumber(p2Easy));
  animateValue($('p1-medium'), formatNumber(p1Medium));
  animateValue($('p2-medium'), formatNumber(p2Medium));
  animateValue($('p1-hard'), formatNumber(p1Hard));
  animateValue($('p2-hard'), formatNumber(p2Hard));
  
  // Today & Streak Stats (from calendar)
  const p1Today = getTodaySubmissions(p1.calendar);
  const p2Today = getTodaySubmissions(p2.calendar);
  const p1Streak = getStreak(p1.calendar);
  const p2Streak = getStreak(p2.calendar);
  
  // Set today's date label
  $('today-date').textContent = getTodayDateString();
  
  animateValue($('p1-today'), formatNumber(p1Today));
  animateValue($('p2-today'), formatNumber(p2Today));
  animateValue($('p1-streak'), formatNumber(p1Streak));
  animateValue($('p2-streak'), formatNumber(p2Streak));
  
  // Contest Stats
  const p1Rating = p1.contest.contestRating || 0;
  const p2Rating = p2.contest.contestRating || 0;
  const p1Ranking = p1.contest.contestGlobalRanking || 0;
  const p2Ranking = p2.contest.contestGlobalRanking || 0;
  const p1Attended = p1.contest.contestAttend || 0;
  const p2Attended = p2.contest.contestAttend || 0;
  const p1Rep = p1.profile.reputation || 0;
  const p2Rep = p2.profile.reputation || 0;
  
  animateValue($('p1-contest-rating'), formatNumber(p1Rating));
  animateValue($('p2-contest-rating'), formatNumber(p2Rating));
  animateValue($('p1-ranking'), p1Ranking ? '#' + formatNumber(p1Ranking) : '—');
  animateValue($('p2-ranking'), p2Ranking ? '#' + formatNumber(p2Ranking) : '—');
  animateValue($('p1-attended'), formatNumber(p1Attended));
  animateValue($('p2-attended'), formatNumber(p2Attended));
  animateValue($('p1-reputation'), formatNumber(p1Rep));
  animateValue($('p2-reputation'), formatNumber(p2Rep));
  
  // Bars
  setBarWidths('bar-total-p1', 'bar-total-p2', p1Total, p2Total);
  setBarWidths('bar-today-p1', 'bar-today-p2', p1Today, p2Today);
  setBarWidths('bar-streak-p1', 'bar-streak-p2', p1Streak, p2Streak);
  setBarWidths('bar-easy-p1', 'bar-easy-p2', p1Easy, p2Easy);
  setBarWidths('bar-medium-p1', 'bar-medium-p2', p1Medium, p2Medium);
  setBarWidths('bar-hard-p1', 'bar-hard-p2', p1Hard, p2Hard);
  setBarWidths('bar-contest-p1', 'bar-contest-p2', p1Rating, p2Rating);
  setBarWidths('bar-attended-p1', 'bar-attended-p2', p1Attended, p2Attended);
  setBarWidths('bar-rep-p1', 'bar-rep-p2', p1Rep, p2Rep);
  
  // For ranking, lower is better — but bar visual should still show proportionally (invert for bar)
  if (p1Ranking && p2Ranking) {
    // Lower ranking number = better → give them more bar
    setBarWidths('bar-ranking-p1', 'bar-ranking-p2', p2Ranking, p1Ranking);
  } else {
    setBarWidths('bar-ranking-p1', 'bar-ranking-p2', 50, 50);
  }
  
  // Winner badges & scoring
  let p1Score = 0;
  let p2Score = 0;
  
  const categories = [
    { badge: 'total-solved-winner', v1: p1Total, v2: p2Total, card: 'card-total-solved' },
    { badge: 'today-winner', v1: p1Today, v2: p2Today, card: 'card-today' },
    { badge: 'streak-winner', v1: p1Streak, v2: p2Streak, card: 'card-streak' },
    { badge: 'easy-winner', v1: p1Easy, v2: p2Easy, card: 'card-easy' },
    { badge: 'medium-winner', v1: p1Medium, v2: p2Medium, card: 'card-medium' },
    { badge: 'hard-winner', v1: p1Hard, v2: p2Hard, card: 'card-hard' },
    { badge: 'contest-winner', v1: p1Rating, v2: p2Rating, card: 'card-contest' },
    { badge: 'ranking-winner', v1: p1Ranking, v2: p2Ranking, lowerBetter: true, card: 'card-ranking' },
    { badge: 'attended-winner', v1: p1Attended, v2: p2Attended, card: 'card-contests-attended' },
    { badge: 'reputation-winner', v1: p1Rep, v2: p2Rep, card: 'card-reputation' },
  ];
  
  categories.forEach(cat => {
    const card = $(cat.card);
    card.classList.remove('p1-winner', 'p2-winner');
    
    const result = setWinnerBadge(cat.badge, cat.v1, cat.v2, cat.lowerBetter || false);
    if (result === 1) {
      p1Score++;
      card.classList.add('p1-winner');
    } else if (result === -1) {
      p2Score++;
      card.classList.add('p2-winner');
    }
  });
  
  // Total scores
  animateValue($('p1-total-score'), p1Score);
  animateValue($('p2-total-score'), p2Score);
  
  // Overall winner banner
  const winnerBanner = DOM.winnerBanner;
  const winnerTitle = $('winner-title');
  const winnerSubtitle = $('winner-subtitle');
  const winnerScore = $('winner-score-detail');
  const battleStatus = $('battle-status');
  
  winnerTitle.className = 'winner-banner__title';
  winnerBanner.style.display = 'block';
  
  if (p1Score > p2Score) {
    const name = p1.profile.name || state.p1Username;
    winnerTitle.textContent = `🔴 ${name.toUpperCase()} WINS!`;
    winnerTitle.classList.add('p1-wins');
    winnerSubtitle.textContent = `Dominates with ${p1Score} out of ${categories.length} categories!`;
    winnerScore.textContent = `${p1Score} — ${p2Score}`;
    battleStatus.textContent = `${name.toUpperCase()} LEADS`;
    battleStatus.style.color = 'var(--accent-p1)';
  } else if (p2Score > p1Score) {
    const name = p2.profile.name || state.p2Username;
    winnerTitle.textContent = `🔵 ${name.toUpperCase()} WINS!`;
    winnerTitle.classList.add('p2-wins');
    winnerSubtitle.textContent = `Dominates with ${p2Score} out of ${categories.length} categories!`;
    winnerScore.textContent = `${p1Score} — ${p2Score}`;
    battleStatus.textContent = `${name.toUpperCase()} LEADS`;
    battleStatus.style.color = 'var(--accent-p2)';
  } else {
    winnerTitle.textContent = `⚔️ IT'S A TIE!`;
    winnerTitle.classList.add('tied');
    winnerSubtitle.textContent = 'Both warriors are equally matched!';
    winnerScore.textContent = `${p1Score} — ${p2Score}`;
    battleStatus.textContent = 'DEADLOCKED';
    battleStatus.style.color = 'var(--accent-gold)';
  }
}

// --- Battle Flow ---
async function startBattle() {
  const p1 = DOM.inputP1.value.trim();
  const p2 = DOM.inputP2.value.trim();
  
  if (!p1 || !p2) {
    showError('Please enter both usernames to start the battle.');
    return;
  }
  
  if (p1.toLowerCase() === p2.toLowerCase()) {
    showError("You can't battle yourself! Enter two different usernames.");
    return;
  }
  
  showError('');
  state.p1Username = p1;
  state.p2Username = p2;
  
  // Save to localStorage
  localStorage.setItem('leetcode-arena-p1', p1);
  localStorage.setItem('leetcode-arena-p2', p2);
  
  await loadBattleData();
}

async function loadBattleData() {
  showLoading(true);
  DOM.btnBattle.disabled = true;
  
  try {
    const [data1, data2] = await Promise.all([
      fetchAllData(state.p1Username),
      fetchAllData(state.p2Username),
    ]);
    
    state.player1 = data1;
    state.player2 = data2;
    
    // Switch screens
    DOM.entryScreen.style.display = 'none';
    DOM.arenaScreen.style.display = 'block';
    
    renderArena();
    startAutoRefresh();
  } catch (err) {
    showError(`Error: ${err.message}. Please check the usernames and try again.`);
    console.error('Battle data fetch error:', err);
  } finally {
    showLoading(false);
    DOM.btnBattle.disabled = false;
  }
}

async function refreshData() {
  try {
    const [data1, data2] = await Promise.all([
      fetchAllData(state.p1Username),
      fetchAllData(state.p2Username),
    ]);
    
    state.player1 = data1;
    state.player2 = data2;
    renderArena();
  } catch (err) {
    console.error('Refresh error:', err);
  }
}

// --- Auto Refresh ---
function startAutoRefresh() {
  stopAutoRefresh();
  
  state.countdown = REFRESH_INTERVAL;
  updateCountdown();
  
  state.countdownInterval = setInterval(() => {
    state.countdown--;
    updateCountdown();
    
    if (state.countdown <= 0) {
      state.countdown = REFRESH_INTERVAL;
      refreshData();
    }
  }, 1000);
}

function stopAutoRefresh() {
  if (state.countdownInterval) {
    clearInterval(state.countdownInterval);
    state.countdownInterval = null;
  }
}

function updateCountdown() {
  DOM.countdown.textContent = state.countdown + 's';
  const pct = (state.countdown / REFRESH_INTERVAL) * 100;
  DOM.refreshProgress.style.width = pct + '%';
}

// --- Change Players ---
function changePlayers() {
  stopAutoRefresh();
  DOM.arenaScreen.style.display = 'none';
  DOM.entryScreen.style.display = 'flex';
  DOM.winnerBanner.style.display = 'none';
  state.player1 = null;
  state.player2 = null;
}

// --- Event Listeners ---
DOM.btnBattle.addEventListener('click', startBattle);
DOM.btnRefresh.addEventListener('click', async () => {
  DOM.btnRefresh.disabled = true;
  await refreshData();
  state.countdown = REFRESH_INTERVAL;
  DOM.btnRefresh.disabled = false;
});
DOM.btnChangePlayers.addEventListener('click', changePlayers);

// Enter key support
[DOM.inputP1, DOM.inputP2].forEach(input => {
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') startBattle();
  });
});

// --- Init ---
function init() {
  createParticles();
  
  // Restore saved usernames
  const savedP1 = localStorage.getItem('leetcode-arena-p1');
  const savedP2 = localStorage.getItem('leetcode-arena-p2');
  if (savedP1) DOM.inputP1.value = savedP1;
  if (savedP2) DOM.inputP2.value = savedP2;
}

init();
