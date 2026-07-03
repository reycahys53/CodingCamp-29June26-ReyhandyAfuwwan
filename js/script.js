/**
 * TO-DO LIST LIFE DASHBOARD — app logic
 * Architecture: IIFE widget namespaces, shared state, write-through LocalStorage cache
 * No external dependencies — runs directly from file:// protocol
 */

/* ═══════════════════════════════════════════════════════════════════
   STORAGE SERVICE
   Central point for all localStorage access. All reads/writes go here
   so error handling is never duplicated across widgets.
═══════════════════════════════════════════════════════════════════ */
const storageService = (() => {
  /** Test whether localStorage is accessible at all */
  function available() {
    try {
      const k = '__tld_test__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch {
      return false;
    }
  }

  /** Read a JSON-serialized value. Returns null on any failure. */
  function get(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? null : JSON.parse(raw);
    } catch {
      return null;
    }
  }

  /** Write a value as JSON. Returns false if the write fails. */
  function set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  /** Remove a key silently. */
  function remove(key) {
    try { localStorage.removeItem(key); } catch { /* ignore */ }
  }

  return { available, get, set, remove };
})();

/* ═══════════════════════════════════════════════════════════════════
   TOAST SERVICE
   Non-blocking warning banner at bottom of screen.
   Auto-dismisses after 4 seconds.
═══════════════════════════════════════════════════════════════════ */
const toastService = (() => {
  let _timer = null;

  function warn(message) {
    let el = document.getElementById('tld-toast');
    if (!el) {
      el = document.createElement('div');
      el.id = 'tld-toast';
      el.setAttribute('role', 'alert');
      el.setAttribute('aria-live', 'polite');
      document.body.appendChild(el);
    }
    el.textContent = message;
    el.classList.add('toast--visible');
    clearTimeout(_timer);
    _timer = setTimeout(() => el.classList.remove('toast--visible'), 4000);
  }

  return { warn };
})();

const state = {
  tasks: [],        // Task[]  — { id, text, done }
  links: [],        // Link[]  — { id, name, url }
  name:  '',        // string  — trimmed, max 50 chars
  theme: 'light',   // 'light' | 'dark'
};

function loadAllState() {
  const rawTasks = storageService.get('tld_tasks');
  state.tasks = Array.isArray(rawTasks) ? rawTasks : [];

  const rawLinks = storageService.get('tld_links');
  state.links = Array.isArray(rawLinks) ? rawLinks : [];

  state.name = typeof storageService.get('tld_name') === 'string'
    ? storageService.get('tld_name')
    : '';

  const rawTheme = storageService.get('tld_theme');
  if (rawTheme === 'light' || rawTheme === 'dark') {
    state.theme = rawTheme;
  } else {
    // Fall back to system preference, then light
    const prefersDark = window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false;
    state.theme = prefersDark ? 'dark' : 'light';
  }
}


function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

/* ═══════════════════════════════════════════════════════════════════
   CLOCK WIDGET
   Displays real-time HH:MM:SS in 24-hour format. Updates every second.
   Syncs on tab visibility change.
═══════════════════════════════════════════════════════════════════ */
const clockWidget = (() => {
  let intervalId = null;

  function formatTime(date) {
    const h = String(date.getHours()).padStart(2, '0');
    const m = String(date.getMinutes()).padStart(2, '0');
    const s = String(date.getSeconds()).padStart(2, '0');
    return `${h}:${m}:${s}`;
  }

  function tick() {
    const el = document.getElementById('clock');
    if (el) el.textContent = formatTime(new Date());
  }

  function init() {
    tick(); // Immediate first render
    if (intervalId) clearInterval(intervalId);
    intervalId = setInterval(tick, 1000);
  }

  return { init, tick };
})();

/* ═══════════════════════════════════════════════════════════════════
   DATE WIDGET
   Displays "Day_Name, Day Month Year" (e.g. "Monday, 29 June 2026")
   Updates at midnight and on tab visibility change.
═══════════════════════════════════════════════════════════════════ */
const dateWidget = (() => {
  let midnightTimeoutId = null;

  function formatDate(date) {
    try {
      const formatter = new Intl.DateTimeFormat('en-GB', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
      return formatter.format(date);
    } catch {
      return 'Date unavailable';
    }
  }

  function render() {
    const el = document.getElementById('date-display');
    if (el) el.textContent = formatDate(new Date());
  }

  function scheduleNextMidnight() {
    const now = new Date();
    const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const msUntilMidnight = tomorrow - now;

    if (midnightTimeoutId) clearTimeout(midnightTimeoutId);
    midnightTimeoutId = setTimeout(() => {
      render();
      scheduleNextMidnight();
    }, msUntilMidnight);
  }

  function init() {
    render();
    scheduleNextMidnight();
  }

  return { init, render };
})();

const greetingWidget = (() => {
  /** Property 3: phrase selection — pure function */
  function getPhrase(hour) {
    if (hour < 12) return 'Good Morning';
    if (hour < 18) return 'Good Afternoon';
    return 'Good Evening';
  }

  /** Property 4: message assembly — pure function */
  function buildMessage(phrase, name) {
    if (!name) return phrase;
    return `${phrase}, ${name.slice(0, 50)}!`;
  }

  function render() {
    const el = document.getElementById('greeting');
    if (!el) return;
    const hour   = new Date().getHours();
    const phrase = getPhrase(hour);
    el.textContent = buildMessage(phrase, state.name);
  }

  function init() {
    render();
  }

  return { init, render, getPhrase, buildMessage };
})();

/* ═══════════════════════════════════════════════════════════════════
   THEME TOGGLE WIDGET
═══════════════════════════════════════════════════════════════════ */
const themeToggleWidget = (() => {
  function apply(theme) {
    document.documentElement.dataset.theme = theme;
    const btn = document.getElementById('theme-toggle');
    if (!btn) return;
    if (theme === 'dark') {
      btn.textContent = '☀️';
      btn.setAttribute('aria-label', 'Switch to light mode');
    } else {
      btn.textContent = '🌙';
      btn.setAttribute('aria-label', 'Switch to dark mode');
    }
  }

  function toggle() {
    state.theme = state.theme === 'dark' ? 'light' : 'dark';
    apply(state.theme);
    const ok = storageService.set('tld_theme', state.theme);
    if (!ok) toastService.warn('⚠️ Could not save theme preference.');
  }

  function init() {
    apply(state.theme);
    const btn = document.getElementById('theme-toggle');
    if (btn) btn.addEventListener('click', toggle);
  }

  return { init, toggle, apply };
})();

/* ═══════════════════════════════════════════════════════════════════
   FOCUS TIMER WIDGET
   State machine: IDLE → RUNNING ↔ PAUSED → COMPLETE → RUNNING
   25 minutes = 1500 seconds.
═══════════════════════════════════════════════════════════════════ */
const focusTimerWidget = (() => {
  const TOTAL = 1500; // 25 min in seconds
  let status      = 'IDLE';     // IDLE | RUNNING | PAUSED | COMPLETE
  let remaining   = TOTAL;
  let intervalId  = null;

  function formatTimer(secs) {
    const m = String(Math.floor(secs / 60)).padStart(2, '0');
    const s = String(secs % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  function render() {
    const display = document.getElementById('timer-display');
    if (display) display.textContent = formatTimer(remaining);
  }

  function showComplete(visible) {
    const msg = document.getElementById('timer-complete-msg');
    if (msg) msg.hidden = !visible;
  }

  function tick() {
    remaining--;
    render();
    if (remaining <= 0) {
      clearInterval(intervalId);
      intervalId = null;
      status = 'COMPLETE';
      showComplete(true);
    }
  }

  function start() {
    // Property 6: guard against duplicate start when already running
    if (status === 'RUNNING') return;

    // If we completed a session, restart from 25:00
    if (status === 'COMPLETE') {
      remaining = TOTAL;
      render();
      showComplete(false);
    }

    // Clear any stale interval before creating a new one
    if (intervalId) clearInterval(intervalId);
    intervalId = setInterval(tick, 1000);
    status = 'RUNNING';
  }

  function stop() {
    if (status !== 'RUNNING') return;
    clearInterval(intervalId);
    intervalId = null;
    status = 'PAUSED';
  }

  function reset() {
    clearInterval(intervalId);
    intervalId = null;
    remaining = TOTAL;
    status = 'IDLE';
    render();
    showComplete(false);
  }

  function init() {
    render();
    document.getElementById('timer-start')?.addEventListener('click', start);
    document.getElementById('timer-stop')?.addEventListener('click', stop);
    document.getElementById('timer-reset')?.addEventListener('click', reset);
  }

  return { init, start, stop, reset, formatTimer };
})();

/* ═══════════════════════════════════════════════════════════════════
   TO-DO LIST WIDGET
   Full CRUD: add, edit (inline), complete toggle, delete.
   Properties 7–11 enforced: whitespace rejection, case-insensitive
   duplicate detection, edit no-op, toggle round-trip, delete from storage.
═══════════════════════════════════════════════════════════════════ */
const todoListWidget = (() => {
  const MAX_TASKS = 100;

  // ── Persistence ──────────────────────────────────────────────────
  function persist() {
    const ok = storageService.set('tld_tasks', state.tasks);
    if (!ok) toastService.warn('⚠️ Could not save tasks to storage.');
  }

  // ── Validation helpers ───────────────────────────────────────────
  function showMsg(text) {
    const el = document.getElementById('task-validation-msg');
    if (el) el.textContent = text;
  }

  /** Property 8: case-insensitive duplicate check */
  function isDuplicate(text, excludeIndex = -1) {
    const lower = text.trim().toLowerCase();
    return state.tasks.some((t, i) => i !== excludeIndex && t.text.toLowerCase() === lower);
  }

  // ── Rendering ────────────────────────────────────────────────────
  function renderItem(task, index) {
    const li = document.createElement('li');
    li.className = `task-item${task.done ? ' done' : ''}`;
    li.dataset.index = index;

    // Checkbox
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.className = 'task-checkbox';
    checkbox.checked = task.done;
    checkbox.setAttribute('aria-label', `Mark "${task.text}" as ${task.done ? 'incomplete' : 'complete'}`);
    checkbox.dataset.action = 'toggle';
    checkbox.dataset.index  = index;

    // Text span
    const span = document.createElement('span');
    span.className = 'task-text';
    span.textContent = task.text;

    // Action buttons container
    const actions = document.createElement('div');
    actions.className = 'task-actions';

    const editBtn = document.createElement('button');
    editBtn.className = 'btn btn--icon btn--ghost';
    editBtn.textContent = '✏️';
    editBtn.dataset.action = 'edit';
    editBtn.dataset.index  = index;
    editBtn.setAttribute('aria-label', `Edit task: ${task.text}`);

    const delBtn = document.createElement('button');
    delBtn.className = 'btn btn--icon btn--ghost';
    delBtn.textContent = '🗑️';
    delBtn.dataset.action = 'delete';
    delBtn.dataset.index  = index;
    delBtn.setAttribute('aria-label', `Delete task: ${task.text}`);

    actions.appendChild(editBtn);
    actions.appendChild(delBtn);
    li.appendChild(checkbox);
    li.appendChild(span);
    li.appendChild(actions);
    return li;
  }

  function renderAll() {
    const ul = document.getElementById('task-list');
    if (!ul) return;
    ul.innerHTML = '';
    state.tasks.forEach((task, i) => ul.appendChild(renderItem(task, i)));
  }

  // ── CRUD Operations ──────────────────────────────────────────────
  function addTask(rawText) {
    const text = rawText.trim();
    showMsg('');

    // Property 7: reject empty / whitespace-only
    if (!text) {
      showMsg('⚠️ Task cannot be empty.');
      return;
    }
    // Property 8: reject duplicates
    if (isDuplicate(text)) {
      showMsg('⚠️ Task already exists.');
      return;
    }
    if (state.tasks.length >= MAX_TASKS) {
      showMsg('⚠️ Maximum task limit (100) reached.');
      return;
    }

    state.tasks.push({ id: generateId(), text, done: false });
    const ok = storageService.set('tld_tasks', state.tasks);
    if (!ok) {
      // Property 6.7: roll back on write failure
      state.tasks.pop();
      toastService.warn('⚠️ Could not save task — storage unavailable.');
      return;
    }
    renderAll();
    const input = document.getElementById('task-input');
    if (input) input.value = '';
  }

  function deleteTask(index) {
    state.tasks.splice(index, 1);
    persist();
    renderAll();
  }

  function toggleTask(index) {
    state.tasks[index].done = !state.tasks[index].done;
    const ok = storageService.set('tld_tasks', state.tasks);
    if (!ok) toastService.warn('⚠️ Could not save completion state.');
    renderAll();
  }

  // ── Inline Edit ──────────────────────────────────────────────────
  function beginEdit(index) {
    const ul  = document.getElementById('task-list');
    const li  = ul?.querySelector(`[data-index="${index}"]`);
    const span = li?.querySelector('.task-text');
    if (!li || !span) return;

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'task-edit-input';
    input.value = state.tasks[index].text;
    input.maxLength = 255;
    input.setAttribute('aria-label', 'Edit task text');

    span.replaceWith(input);
    input.focus();
    input.select();

    // Inline validation message inside the li
    let editMsg = li.querySelector('.edit-msg');
    if (!editMsg) {
      editMsg = document.createElement('span');
      editMsg.className = 'validation-msg edit-msg';
      editMsg.style.marginLeft = '0.5rem';
      li.appendChild(editMsg);
    }

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter')  confirmEdit(index, input.value, li, input, editMsg);
      if (e.key === 'Escape') cancelEdit(index, li, input);
    });

    // Save / Cancel buttons
    const saveBtn = document.createElement('button');
    saveBtn.className = 'btn btn--sm btn--primary';
    saveBtn.textContent = '✓';
    saveBtn.setAttribute('aria-label', 'Save edit');
    saveBtn.addEventListener('click', () => confirmEdit(index, input.value, li, input, editMsg));

    const cancelBtn = document.createElement('button');
    cancelBtn.className = 'btn btn--sm btn--ghost';
    cancelBtn.textContent = '✕';
    cancelBtn.setAttribute('aria-label', 'Cancel edit');
    cancelBtn.addEventListener('click', () => cancelEdit(index, li, input));

    const actions = li.querySelector('.task-actions');
    if (actions) {
      actions.innerHTML = '';
      actions.appendChild(saveBtn);
      actions.appendChild(cancelBtn);
    }
  }

  function confirmEdit(index, rawNewText, li, input, editMsg) {
    const newText = rawNewText.trim();

    if (!newText) {
      editMsg.textContent = '⚠️ Task cannot be empty.';
      return;
    }
    // Property 9: no-op if unchanged
    if (newText === state.tasks[index].text) {
      cancelEdit(index, li, input);
      return;
    }
    // Property 8: duplicate check (exclude current)
    if (isDuplicate(newText, index)) {
      editMsg.textContent = '⚠️ Task already exists.';
      return;
    }

    state.tasks[index].text = newText;
    persist();
    renderAll();
  }

  function cancelEdit(index, li, input) {
    // Restore span without touching storage
    const span = document.createElement('span');
    span.className = 'task-text';
    span.textContent = state.tasks[index].text;
    input.replaceWith(span);
    renderAll(); // Full re-render restores buttons
  }

  // ── Event Delegation ─────────────────────────────────────────────
  function init() {
    const rawTasks = storageService.get('tld_tasks');
    state.tasks = Array.isArray(rawTasks) ? rawTasks : [];
    renderAll();

    // Add form
    document.getElementById('task-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      addTask(document.getElementById('task-input')?.value ?? '');
    });

    // Single delegated listener on <ul>
    document.getElementById('task-list')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action]');
      if (!btn) return;
      const action = btn.dataset.action;
      const index  = parseInt(btn.dataset.index, 10);
      if (action === 'delete') deleteTask(index);
      if (action === 'edit')   beginEdit(index);
      if (action === 'toggle') toggleTask(index);
    });

    // Checkbox change (accessibility — space/click both fire change)
    document.getElementById('task-list')?.addEventListener('change', (e) => {
      const cb = e.target.closest('[data-action="toggle"]');
      if (cb) toggleTask(parseInt(cb.dataset.index, 10));
    });
  }

  return { init, addTask, deleteTask, toggleTask, isDuplicate };
})();

/* ═══════════════════════════════════════════════════════════════════
   QUICK LINKS WIDGET
   Add, open-in-new-tab, delete. URL must start with http:// or https://.
   Property 12: URL validation. Property 13: name truncation at 50 chars.
   Property 16: protocol normalization before window.open.
═══════════════════════════════════════════════════════════════════ */
const quickLinksWidget = (() => {
  // ── Persistence ──────────────────────────────────────────────────
  function persist() {
    const ok = storageService.set('tld_links', state.links);
    if (!ok) toastService.warn('⚠️ Could not save links to storage.');
  }

  // ── Helpers ───────────────────────────────────────────────────────
  function showNameMsg(text) {
    const el = document.getElementById('link-name-validation');
    if (el) el.textContent = text;
  }

  function showUrlMsg(text) {
    const el = document.getElementById('link-url-validation');
    if (el) el.textContent = text;
  }

  /** Property 16: normalize URL protocol */
  function normalizeUrl(url) {
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      return `https://${url}`;
    }
    return url;
  }

  /** Property 13: truncate display name to 50 chars */
  function truncateName(name) {
    return name.length > 50 ? `${name.slice(0, 50)}\u2026` : name;
  }

  // ── Rendering ────────────────────────────────────────────────────
  function renderItem(link, index) {
    const li = document.createElement('li');
    li.className = 'link-item';

    const a = document.createElement('a');
    a.className = 'link-anchor';
    a.href      = link.url;
    a.target    = '_blank';
    a.rel       = 'noopener noreferrer';
    a.textContent = truncateName(link.name);
    a.setAttribute('aria-label', `Open ${link.name} in a new tab`);

    // Intercept click to ensure protocol normalization
    a.addEventListener('click', (e) => {
      e.preventDefault();
      window.open(normalizeUrl(link.url), '_blank', 'noopener,noreferrer');
    });

    const delBtn = document.createElement('button');
    delBtn.className = 'link-delete';
    delBtn.textContent = '×';
    delBtn.dataset.action = 'delete';
    delBtn.dataset.index  = index;
    delBtn.setAttribute('aria-label', `Delete link: ${link.name}`);

    li.appendChild(a);
    li.appendChild(delBtn);
    return li;
  }

  function renderAll() {
    const ul = document.getElementById('links-list');
    if (!ul) return;
    ul.innerHTML = '';
    state.links.forEach((link, i) => ul.appendChild(renderItem(link, i)));
  }

  // ── CRUD Operations ──────────────────────────────────────────────
  function addLink(rawName, rawUrl) {
    const name = rawName.trim();
    const url  = rawUrl.trim();
    showNameMsg('');
    showUrlMsg('');

    let valid = true;
    if (!name) {
      showNameMsg('⚠️ Name is required.');
      valid = false;
    }
    // Property 12: URL must begin with http:// or https://
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      showUrlMsg('⚠️ Enter a valid URL starting with http:// or https://');
      valid = false;
    }
    if (!valid) return;

    state.links.push({ id: generateId(), name, url });
    persist();
    renderAll();

    // Clear inputs
    const nameInput = document.getElementById('link-name-input');
    const urlInput  = document.getElementById('link-url-input');
    if (nameInput) nameInput.value = '';
    if (urlInput)  urlInput.value  = '';
  }

  function deleteLink(index) {
    state.links.splice(index, 1);
    persist();
    renderAll();
  }

  // ── Event Delegation ─────────────────────────────────────────────
  function init() {
    const rawLinks = storageService.get('tld_links');
    state.links = Array.isArray(rawLinks) ? rawLinks : [];
    renderAll();

    document.getElementById('link-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      addLink(
        document.getElementById('link-name-input')?.value ?? '',
        document.getElementById('link-url-input')?.value  ?? ''
      );
    });

    document.getElementById('links-list')?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-action="delete"]');
      if (btn) deleteLink(parseInt(btn.dataset.index, 10));
    });
  }

  return { init, addLink, deleteLink };
})();

/* ═══════════════════════════════════════════════════════════════════
   CUSTOM NAME WIDGET
   Reads/writes state.name and tld_name key. Property 5: trims input.
   Updates greeting widget immediately.
═══════════════════════════════════════════════════════════════════ */
const customNameWidget = (() => {
  function save(rawInput) {
    const trimmed = rawInput.trim();
    const msgEl   = document.getElementById('name-validation');
    if (msgEl) msgEl.textContent = '';

    if (!trimmed) {
      // Clear name
      state.name = '';
      storageService.remove('tld_name');
      greetingWidget.render();
      return;
    }

    // Save trimmed name (max 50 chars)
    state.name = trimmed.slice(0, 50);
    const ok = storageService.set('tld_name', state.name);
    if (!ok && msgEl) {
      msgEl.textContent = '⚠️ Could not save name — storage unavailable.';
    }
    greetingWidget.render();
  }

  function init() {
    const input = document.getElementById('name-input');
    if (input) input.value = state.name;

    document.getElementById('name-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      save(input?.value ?? '');
    });
  }

  return { init, save };
})();

/* ═══════════════════════════════════════════════════════════════════
   INITIALIZATION
═══════════════════════════════════════════════════════════════════ */
document.addEventListener('DOMContentLoaded', () => {
  // Check localStorage availability
  if (!storageService.available()) {
    toastService.warn('⚠️ Local storage unavailable. Data will not persist.');
  }

  // Load state from storage
  loadAllState();

  // Apply theme before first paint (prevent FOUC)
  themeToggleWidget.init();

  // Initialize all widgets
  clockWidget.init();
  dateWidget.init();
  greetingWidget.init();
  focusTimerWidget.init();
  todoListWidget.init();
  quickLinksWidget.init();
  customNameWidget.init();

  // Tab visibility sync for clock and date
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') {
      clockWidget.tick();
      dateWidget.render();
      greetingWidget.render();
    }
  });

  // Re-render greeting every 1 second (to catch boundary crossings)
  setInterval(() => greetingWidget.render(), 1000);
});
