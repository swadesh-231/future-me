const STORAGE_KEY = 'futureMe.messages';
const THEME_KEY = 'futureMe.theme';

const $ = (s) => document.querySelector(s);

const form = $('#messageForm');
const nameInput = $('#name');
const messageInput = $('#message');
const dateInput = $('#unlockDate');
const list = $('#messageList');
const emptyState = $('#emptyState');
const totalCount = $('#totalCount');
const themeToggle = $('#themeToggle');
const toast = $('#toast');

let messages = loadMessages();

function loadMessages() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
  catch { return []; }
}
function saveMessages() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
}
function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}
function showToast(text) {
  toast.textContent = text;
  toast.classList.add('show');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => toast.classList.remove('show'), 2200);
}
function setMinDate() {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset() + 1);
  dateInput.min = now.toISOString().slice(0, 16);
}
function formatDate(ts) {
  return new Date(ts).toLocaleString(undefined, {
    month: 'short', day: 'numeric', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}
function timeParts(ms) {
  if (ms < 0) ms = 0;
  const s = Math.floor(ms / 1000);
  return {
    days: Math.floor(s / 86400),
    hours: Math.floor((s % 86400) / 3600),
    minutes: Math.floor((s % 3600) / 60),
    seconds: s % 60,
  };
}
function pad(n) { return String(n).padStart(2, '0'); }
function escapeHTML(str) {
  return str.replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  }[c]));
}

function render() {
  messages.sort((a, b) => a.unlockAt - b.unlockAt);
  totalCount.textContent = messages.length;

  if (messages.length === 0) {
    emptyState.classList.remove('hidden');
    list.innerHTML = '';
    return;
  }
  emptyState.classList.add('hidden');

  list.innerHTML = messages.map((m) => {
    const now = Date.now();
    const unlocked = now >= m.unlockAt;
    const total = m.unlockAt - m.createdAt;
    const elapsed = now - m.createdAt;
    const progress = Math.min(100, Math.max(0, (elapsed / total) * 100));
    const parts = timeParts(m.unlockAt - now);

    return `
      <article class="letter ${unlocked ? 'letter-unlocked' : 'letter-locked'}" data-id="${m.id}">
        <div class="letter-head">
          <div class="letter-from">${escapeHTML(m.name)} <span class="muted">→ future you</span></div>
          <div class="letter-actions">
            <span class="letter-status ${unlocked ? 'unlocked' : ''}"><span class="dot"></span>${unlocked ? 'Unlocked' : 'Sealed'}</span>
            <button class="icon-btn" data-action="delete" data-id="${m.id}" aria-label="Delete">✕</button>
          </div>
        </div>

        ${unlocked ? '' : `
          <div class="countdown" data-cd="${m.id}">
            <div class="cd-cell"><div class="cd-num" data-unit="days">${pad(parts.days)}</div><div class="cd-label">Days</div></div>
            <div class="cd-cell"><div class="cd-num" data-unit="hours">${pad(parts.hours)}</div><div class="cd-label">Hours</div></div>
            <div class="cd-cell"><div class="cd-num" data-unit="minutes">${pad(parts.minutes)}</div><div class="cd-label">Min</div></div>
            <div class="cd-cell"><div class="cd-num" data-unit="seconds">${pad(parts.seconds)}</div><div class="cd-label">Sec</div></div>
          </div>
          <div class="progress"><div class="progress-bar" data-pb="${m.id}" style="width:${progress}%"></div></div>
        `}

        <div class="letter-body">${unlocked ? escapeHTML(m.message) : 'Sealed until the unlock date.'}</div>
        <div class="letter-date">${unlocked ? 'Unlocked' : 'Unlocks'} ${formatDate(m.unlockAt)}</div>
      </article>
    `;
  }).join('');

  list.querySelectorAll('[data-action="delete"]').forEach((btn) => {
    btn.addEventListener('click', () => deleteMessage(btn.dataset.id));
  });
}

function tick() {
  const now = Date.now();
  let needsRerender = false;

  messages.forEach((m) => {
    const card = list.querySelector(`.letter[data-id="${m.id}"]`);
    if (!card) return;
    const wasUnlocked = card.classList.contains('letter-unlocked');
    const isUnlocked = now >= m.unlockAt;

    if (isUnlocked && !wasUnlocked) { needsRerender = true; return; }
    if (isUnlocked) return;

    const parts = timeParts(m.unlockAt - now);
    const cd = card.querySelector(`[data-cd="${m.id}"]`);
    if (cd) {
      cd.querySelector('[data-unit="days"]').textContent = pad(parts.days);
      cd.querySelector('[data-unit="hours"]').textContent = pad(parts.hours);
      cd.querySelector('[data-unit="minutes"]').textContent = pad(parts.minutes);
      cd.querySelector('[data-unit="seconds"]').textContent = pad(parts.seconds);
    }
    const pb = card.querySelector(`[data-pb="${m.id}"]`);
    if (pb) {
      const total = m.unlockAt - m.createdAt;
      const elapsed = now - m.createdAt;
      pb.style.width = Math.min(100, Math.max(0, (elapsed / total) * 100)) + '%';
    }
  });

  if (needsRerender) {
    render();
    showToast('A letter just unlocked');
  }
}

function deleteMessage(id) {
  if (!confirm('Delete this letter?')) return;
  messages = messages.filter((m) => m.id !== id);
  saveMessages();
  render();
  showToast('Letter deleted');
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = nameInput.value.trim();
  const message = messageInput.value.trim();
  const unlockAt = new Date(dateInput.value).getTime();

  if (!name || !message || !unlockAt) return;
  if (unlockAt <= Date.now()) { showToast('Pick a future date'); return; }

  messages.push({ id: uid(), name, message, createdAt: Date.now(), unlockAt });
  saveMessages();
  render();
  form.reset();
  setMinDate();
  showToast('Letter sealed');
});

function applyTheme(theme) {
  document.documentElement.setAttribute('data-theme', theme);
  localStorage.setItem(THEME_KEY, theme);
}
themeToggle.addEventListener('click', () => {
  const current = document.documentElement.getAttribute('data-theme') || 'light';
  applyTheme(current === 'light' ? 'dark' : 'light');
});

(function initTheme() {
  const saved = localStorage.getItem(THEME_KEY);
  if (saved) applyTheme(saved);
  else applyTheme(window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
})();

setMinDate();
render();
setInterval(tick, 1000);
