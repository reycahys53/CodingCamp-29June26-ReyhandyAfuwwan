# Design Document — To-Do List Life Dashboard

## Overview

The **To-Do List Life Dashboard** is a single-page web application delivered as three plain files: `index.html`, `style.css`, and `app.js`. There is no build step, no package manager, and no server — the user simply opens `index.html` in any modern browser.

The dashboard combines eight independent widgets (Clock, Date, Greeting, Focus Timer, To-Do List, Quick Links, Theme Toggle, Custom Name) on one screen. Each widget is self-contained: it owns a slice of the DOM, reads and writes its own Local Storage key(s), and communicates with other widgets only through a lightweight shared state object and explicit function calls (no event bus, no pub/sub).

### Design Principles

- **Zero dependencies** — only the native browser APIs `Date`, `setInterval`, `clearInterval`, `localStorage`, `document.querySelector*`, and `window.open`.
- **State-first** — every widget holds its data as a plain JavaScript object/array in memory. The DOM is a projection of that state. Local Storage is a write-through cache: state changes are written to storage immediately after the in-memory update.
- **Graceful degradation** — all Local Storage operations are wrapped in `try/catch`. Failures show a non-blocking toast; the session continues normally.
- **Accessibility by construction** — semantic HTML elements, explicit `aria-label` on icon-only controls, and visible `:focus-visible` outlines are part of the initial render, not added later.

---

## Architecture

### High-Level Structure

```
index.html
│
├── <link rel="stylesheet" href="style.css">
└── <script src="app.js" defer>

app.js (single IIFE or module-style script)
│
├── storageService      — thin wrapper around localStorage (get/set/remove)
├── toastService        — non-blocking warning banner
├── state               — single in-memory object (tasks, links, name, theme)
│
├── clockWidget         — setInterval 1 s, formats HH:MM:SS
├── dateWidget          — reads Date on load + midnight check
├── greetingWidget      — reads hour + state.name
├── focusTimerWidget    — countdown state machine
├── todoListWidget      — CRUD on state.tasks
├── quickLinksWidget    — CRUD on state.links
├── themeToggleWidget   — applies data-theme attribute
└── customNameWidget    — reads/writes state.name
```

### Initialization Sequence

```mermaid
sequenceDiagram
    participant B as Browser
    participant S as storageService
    participant W as Widgets

    B->>S: DOMContentLoaded fires
    S->>S: loadAll() — read theme, tasks, links, name
    S->>W: themeToggle.init()   (apply theme before paint)
    S->>W: clock.init()
    S->>W: date.init()
    S->>W: greeting.init()
    S->>W: focusTimer.init()
    S->>W: todoList.init()
    S->>W: quickLinks.init()
    S->>W: customName.init()
```

Applying the theme is intentionally first so the `<html>` element gets its `data-theme` attribute before the browser completes its first paint, preventing a flash of the wrong theme.

### Module Boundaries

All code lives in `app.js`. Internal structure is achieved through object literals (widget namespaces) rather than ES modules, keeping the file openable directly from the `file://` protocol without a bundler:

```js
const clockWidget = (() => { /* … */ })();
const todoListWidget = (() => { /* … */ })();
// …
document.addEventListener('DOMContentLoaded', () => { /* init */ });
```

---

## Components and Interfaces

### storageService

Central point for all Local Storage access. Every read and write goes through here so error handling is not duplicated across widgets.

```js
storageService = {
  get(key)          → any | null,   // JSON.parse, returns null on failure
  set(key, value)   → boolean,      // JSON.stringify + setItem, returns false on QuotaExceededError
  remove(key)       → void,
  available()       → boolean       // probes localStorage with a test write
}
```

Keys used:

| Key | Type | Default |
|---|---|---|
| `tld_tasks` | `Task[]` | `[]` |
| `tld_links` | `Link[]` | `[]` |
| `tld_name` | `string` | `""` |
| `tld_theme` | `"light" \| "dark"` | system pref or `"light"` |

### toastService

Displays a brief, non-blocking warning banner at the bottom of the screen. Auto-dismisses after 4 seconds.

```js
toastService = {
  warn(message: string) → void   // creates/replaces a <div role="alert"> in DOM
}
```

### state (shared in-memory object)

```js
const state = {
  tasks: Task[],        // ordered array, index = display order
  links: Link[],        // ordered array
  name: string,         // trimmed, max 50 chars, may be ""
  theme: "light"|"dark"
};
```

### clockWidget

| Member | Description |
|---|---|
| `init()` | Renders immediately; starts `setInterval(tick, 1000)`. Registers `visibilitychange` listener to re-sync on tab focus. |
| `tick()` | Calls `new Date()`, formats, writes to `#clock` element. |
| `formatTime(date)` | Returns `"HH:MM:SS"` string with zero-padding. |

DOM target: `<time id="clock">` inside `<header>`.

### dateWidget

| Member | Description |
|---|---|
| `init()` | Renders current date; schedules `scheduleNextMidnight()`. Registers `visibilitychange` listener. |
| `render()` | Formats date as "Day_Name, Day Month Year"; writes to `#date-display`. On failure writes `"Date unavailable"`. |
| `scheduleNextMidnight()` | Computes ms until next midnight; calls `setTimeout(render, ms)`, then calls `scheduleNextMidnight()` recursively. |
| `formatDate(date)` | Returns `"Monday, 29 June 2026"` using `Intl.DateTimeFormat` or manual lookup arrays as fallback. |

DOM target: `<p id="date-display">` inside `<header>`.

### greetingWidget

| Member | Description |
|---|---|
| `init()` | Calls `render()`. |
| `render()` | Reads `new Date().getHours()`, selects greeting phrase, appends `state.name` if non-empty (trimmed to 50 chars), writes to `#greeting`. |
| `getPhrase(hour)` | Pure function: 0–11 → `"Good Morning"`, 12–17 → `"Good Afternoon"`, 18–23 → `"Good Evening"`. |
| `buildMessage(phrase, name)` | Returns `"${phrase}, ${name}!"` or `phrase` when name is falsy. |

DOM target: `<h1 id="greeting">` inside `<header>`.

The greeting is re-evaluated every clock tick (1 s), so a category boundary crossing is detected within 1 second, well within the 60-second requirement.

### focusTimerWidget

State machine:

```
         start                 stop
  IDLE ──────→ RUNNING ◄────────────┐
   ↑              │ stop            │
   │ reset        ↓                 │
   └──────── PAUSED ────────────────┘
                         reach 00:00
  RUNNING ────────────────────────→ COMPLETE
  COMPLETE ──── start ────────────→ RUNNING (reset to 25:00 first)
```

| Member | Description |
|---|---|
| `init()` | Renders 25:00; wires button clicks. |
| `start()` | Guard: if RUNNING, no-op. If COMPLETE, reset to 1500 s first. Transitions to RUNNING, starts `setInterval(tick, 1000)`. |
| `stop()` | If RUNNING, clears interval, transitions to PAUSED. |
| `reset()` | Clears interval, sets `remaining = 1500`, transitions to IDLE, renders 25:00, hides completion message. |
| `tick()` | Decrements `remaining`; if 0, auto-stops, transitions to COMPLETE, shows completion message. Otherwise re-renders. |
| `formatTimer(seconds)` | Returns `"MM:SS"` zero-padded. |
| `render()` | Writes formatted time to `#timer-display`. |

DOM targets: `#timer-display`, `#timer-start`, `#timer-stop`, `#timer-reset`, `#timer-complete-msg`.

### todoListWidget

| Member | Description |
|---|---|
| `init()` | Loads `state.tasks` from storage; calls `renderAll()`. Wires add-form submit. |
| `renderAll()` | Clears `#task-list`; iterates `state.tasks`, calls `renderItem(task, index)` for each. |
| `renderItem(task, i)` | Creates `<li>` with checkbox, `<span>` text, edit button, delete button. Applies completed styling if `task.done`. |
| `addTask(text)` | Validates (non-empty, non-duplicate, under limit); pushes to `state.tasks`; persists; re-renders. |
| `deleteTask(index)` | Splices `state.tasks`; persists; re-renders. |
| `toggleTask(index)` | Flips `task.done`; persists; re-renders item in place. |
| `beginEdit(index)` | Replaces the `<span>` with an `<input>` pre-filled with task text. |
| `confirmEdit(index, newText)` | Validates; updates `state.tasks[index].text`; persists; exits edit mode. |
| `cancelEdit(index)` | Restores display mode without writing to storage. |
| `isDuplicate(text, excludeIndex)` | Case-insensitive comparison against all tasks except `excludeIndex`. |
| `persist()` | Calls `storageService.set('tld_tasks', state.tasks)`; shows toast on failure. |

DOM targets: `#task-input`, `#task-add-btn`, `#task-validation-msg`, `#task-list`.

### quickLinksWidget

| Member | Description |
|---|---|
| `init()` | Loads `state.links` from storage; calls `renderAll()`. Wires add-form submit. |
| `renderAll()` | Clears `#links-list`; iterates `state.links`, calls `renderItem(link, index)`. |
| `renderItem(link, i)` | Creates `<li>` with an `<a target="_blank">` and a delete button. Truncates name to 50 chars + `"…"` if longer. |
| `addLink(name, url)` | Validates name non-empty, URL starts with `http://` or `https://`; pushes to `state.links`; persists; re-renders. |
| `deleteLink(index)` | Splices `state.links`; persists; re-renders. |
| `openLink(url)` | Prepends `https://` if URL lacks protocol; calls `window.open(url, '_blank', 'noopener,noreferrer')`. |
| `persist()` | Calls `storageService.set('tld_links', state.links)`; shows toast on failure. |

DOM targets: `#link-name-input`, `#link-url-input`, `#link-add-btn`, `#link-name-validation`, `#link-url-validation`, `#links-list`.

### themeToggleWidget

| Member | Description |
|---|---|
| `init()` | Reads `tld_theme` from storage. Validates ("light"/"dark"); falls back to `prefers-color-scheme`, then `"light"`. Calls `apply(theme)`. |
| `toggle()` | Flips `state.theme`; calls `apply(state.theme)`; persists. |
| `apply(theme)` | Sets `document.documentElement.dataset.theme = theme`. Updates toggle button's `aria-label` and icon. |

DOM target: `#theme-toggle` button (sticky in header).

### customNameWidget

| Member | Description |
|---|---|
| `init()` | Sets `#name-input` value from `state.name`. |
| `save(rawInput)` | Trims input. If non-empty: saves to `state.name` and `tld_name`; else removes `tld_name` and sets `state.name = ""`. Calls `greetingWidget.render()`. Shows toast on storage failure. |

DOM targets: `#name-input`, `#name-save-btn`, `#name-validation`.

---

## Data Models

All models are plain JSON-serializable objects stored in Local Storage.

### Task

```ts
interface Task {
  id:   string;   // crypto.randomUUID() or Date.now().toString() fallback
  text: string;   // 1–500 chars, trimmed
  done: boolean;  // false = incomplete, true = complete
}
```

Example:
```json
{ "id": "1719651932000", "text": "Buy groceries", "done": false }
```

### Link

```ts
interface Link {
  id:   string;   // crypto.randomUUID() or Date.now().toString() fallback
  name: string;   // 1–100 chars, trimmed
  url:  string;   // 1–2048 chars, starts with http:// or https://
}
```

Example:
```json
{ "id": "1719651945000", "name": "GitHub", "url": "https://github.com" }
```

### Theme

Stored as a plain string under key `tld_theme`. Valid values: `"light"` or `"dark"`.

### CustomName

Stored as a plain string under key `tld_name`. Value is the trimmed name (1–50 chars) or absent/empty string meaning no name set.

### Local Storage Schema Summary

```
tld_tasks  → JSON.stringify(Task[])
tld_links  → JSON.stringify(Link[])
tld_theme  → "light" | "dark"
tld_name   → string (trimmed, max 50 chars)
```

---

## State Management

### Pattern: In-Memory Array + Write-Through Cache

```
User action
    │
    ▼
Validate input
    │
    ▼
Mutate state.* (in-memory)
    │
    ├──→ Re-render affected DOM fragment
    │
    └──→ storageService.set(key, value)
              │
              ├── success → done
              └── failure → toastService.warn(msg)
```

On load, state is fully reconstructed from Local Storage before any widget renders. If Local Storage is unavailable, state starts empty and a global toast warns the user.

### Re-render Strategy

Widgets use **targeted re-renders** rather than full page repaints:

- Clock: updates a single `textContent` every second.
- Date: updates a single `textContent` once per day.
- Greeting: updates a single `textContent` on clock tick (cheap string op).
- Focus Timer: updates a single `textContent` every second.
- Todo List: re-renders the full `<ul>` on structural changes (add/delete); updates a single `<li>` on completion toggle; swaps `<span>` ↔ `<input>` on edit.
- Quick Links: re-renders the full `<ul>` on add/delete.

Full re-renders of a list are acceptable because the lists are small (max 100 tasks, no stated limit on links).

---

## Event Handling and DOM Interaction Patterns

### Event Delegation for Lists

Task list and link list use a single listener on the parent `<ul>` element, inspecting `event.target.dataset.action` and `event.target.dataset.index`:

```html
<button data-action="delete" data-index="2" aria-label="Delete task: Exercise">🗑️</button>
```

```js
taskList.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-action]');
  if (!btn) return;
  const { action, index } = btn.dataset;
  if (action === 'delete') todoListWidget.deleteTask(+index);
  if (action === 'edit')   todoListWidget.beginEdit(+index);
  if (action === 'toggle') todoListWidget.toggleTask(+index);
});
```

This pattern avoids re-attaching listeners after every re-render.

### Keyboard Handling for Edit Mode

Inside an active task edit `<input>`:

```js
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter')  todoListWidget.confirmEdit(index, input.value);
  if (e.key === 'Escape') todoListWidget.cancelEdit(index);
});
```

### Form Submission Prevention

All `<form>` elements (task add, link add, name save) call `e.preventDefault()` on submit to avoid page reload.

### visibilitychange Listener

Both the clock and date widgets listen for the page visibility API:

```js
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') {
    clockWidget.tick();
    dateWidget.render();
  }
});
```

---

## CSS Architecture

### Custom Properties (Design Tokens)

All colors, spacing, and typography are expressed as CSS custom properties on `:root`. The `[data-theme="dark"]` selector on `<html>` overrides the color tokens:

```css
:root {
  /* Color tokens — light mode defaults */
  --color-bg:           #f5f5f5;
  --color-surface:      #ffffff;
  --color-text-primary: #1a1a1a;
  --color-text-muted:   #6b7280;
  --color-accent:       #3b82f6;
  --color-accent-hover: #2563eb;
  --color-border:       #e5e7eb;
  --color-danger:       #ef4444;
  --color-success:      #10b981;
  --color-timer-done:   #f59e0b;

  /* Spacing scale */
  --space-xs:  0.25rem;
  --space-sm:  0.5rem;
  --space-md:  1rem;
  --space-lg:  1.5rem;
  --space-xl:  2rem;

  /* Typography */
  --font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  --font-size-sm:  0.875rem;
  --font-size-md:  1rem;
  --font-size-lg:  1.25rem;
  --font-size-xl:  2rem;
  --font-size-clock: clamp(2rem, 5vw, 3.5rem);

  /* Transitions */
  --transition-fast: 150ms ease;
}

[data-theme="dark"] {
  --color-bg:           #0f172a;
  --color-surface:      #1e293b;
  --color-text-primary: #f1f5f9;
  --color-text-muted:   #94a3b8;
  --color-accent:       #60a5fa;
  --color-accent-hover: #93c5fd;
  --color-border:       #334155;
}
```

Theme switching is achieved by toggling `data-theme` on `<html>` — a single attribute change propagates to all custom properties instantly in the same frame.

### Responsive Grid Layout

```css
/* Mobile first — single column */
.dashboard-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: var(--space-md);
  padding: var(--space-md);
}

/* Tablet — 2 columns */
@media (min-width: 768px) {
  .dashboard-grid {
    grid-template-columns: repeat(2, 1fr);
  }
}

/* Desktop — 3 columns */
@media (min-width: 1200px) {
  .dashboard-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}
```

Breakpoints summary:

| Range | Columns | Notes |
|---|---|---|
| 320px–767px | 1 | Full-width widgets, stacked |
| 768px–1199px | 2 | Focus Timer + Todo List side by side |
| 1200px+ | 3 | Full layout |

### Task Completion Styling

```css
.task-item.done .task-text {
  text-decoration: line-through;
  opacity: 0.5;
  transition: opacity var(--transition-fast);
}
```

### Focus Indicators

```css
:focus-visible {
  outline: 3px solid var(--color-accent);
  outline-offset: 2px;
}
```

This satisfies WCAG 2.1 AA 3:1 contrast requirement against adjacent colors.

### Toast Notification

```css
.toast {
  position: fixed;
  bottom: var(--space-lg);
  left: 50%;
  transform: translateX(-50%);
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  color: var(--color-text-primary);
  padding: var(--space-sm) var(--space-md);
  border-radius: 6px;
  box-shadow: 0 4px 12px rgba(0,0,0,0.15);
  z-index: 1000;
}
```

---

## Error Handling Strategy

### Local Storage Availability Check

On startup, `storageService.available()` probes Local Storage with a test write/read/delete. If it throws (private browsing mode, storage quota exceeded, browser restriction), the widget layer is informed and proceeds with empty in-memory state. A single global toast is shown.

### Per-Operation Error Handling

Every `storageService.set()` call is wrapped in `try/catch`:

```js
set(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch (e) {
    return false;
  }
}
```

Each widget checks the boolean return and calls `toastService.warn()` on `false`. The in-memory state is **not** rolled back on write failure (per Requirement 14.7) — the session continues with the latest state, but the user is warned the change won't survive a reload.

### Read Failures

`storageService.get()` returns `null` on any parse error or missing key. Widgets treat `null` as "use default":

```js
state.tasks = storageService.get('tld_tasks') ?? [];
state.links = storageService.get('tld_links') ?? [];
state.name  = storageService.get('tld_name')  ?? '';
const rawTheme = storageService.get('tld_theme');
state.theme = ['light','dark'].includes(rawTheme) ? rawTheme : detectSystemTheme();
```

### Date Formatting Failure

`dateWidget.render()` wraps `Intl.DateTimeFormat` in `try/catch`. On failure, writes `"Date unavailable"` to the DOM (Requirement 2.5).

### Timer ID Safety

`focusTimerWidget` always stores the interval ID and clears it before starting a new one:

```js
if (this._intervalId) clearInterval(this._intervalId);
this._intervalId = setInterval(() => this.tick(), 1000);
```

This prevents runaway interval accumulation.

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*


### Property 1: Clock Format Validity

*For any* valid `Date` object, `clockWidget.formatTime(date)` SHALL return a string matching the pattern `HH:MM:SS` where HH is in 00–23, MM is in 00–59, and SS is in 00–59 (all zero-padded).

**Validates: Requirements 1.1**

---

### Property 2: Date Format Validity

*For any* valid `Date` object, `dateWidget.formatDate(date)` SHALL return a string that (a) contains the correct full weekday name, (b) contains the correct unpadded day number, (c) contains the correct full month name, and (d) contains the correct 4-digit year — matching the browser's local timezone.

**Validates: Requirements 2.1**

---

### Property 3: Greeting Phrase Selection

*For any* integer hour `h` where `0 ≤ h ≤ 23`, `greetingWidget.getPhrase(h)` SHALL return:
- `"Good Morning"` when `0 ≤ h ≤ 11`,
- `"Good Afternoon"` when `12 ≤ h ≤ 17`,
- `"Good Evening"` when `18 ≤ h ≤ 23`.

No other value is acceptable.

**Validates: Requirements 3.1, 3.2, 3.3**

---

### Property 4: Greeting Message Assembly

*For any* greeting phrase string and *for any* non-empty name string (1–50 characters), `greetingWidget.buildMessage(phrase, name)` SHALL return `"${phrase}, ${name}!"`. When the name is an empty string or falsy, `buildMessage(phrase, name)` SHALL return the phrase unchanged (no suffix).

**Validates: Requirements 3.4, 3.5**

---

### Property 5: Custom Name Trimming

*For any* raw input string submitted as a Custom_Name, the value stored in Local Storage and in `state.name` SHALL equal the result of calling `.trim()` on the input. When the trimmed result is an empty string, `state.name` SHALL be set to `""` and the `tld_name` key SHALL be absent from (or cleared from) Local Storage.

**Validates: Requirements 4.2, 4.4**

---

### Property 6: Focus Timer Start Idempotence

*For any* timer state where `status === "RUNNING"`, calling `focusTimerWidget.start()` one or more additional times SHALL NOT create additional `setInterval` instances — the timer SHALL continue with exactly one active interval and the `remaining` countdown value SHALL be unchanged from what it was before the redundant start calls.

**Validates: Requirements 5.9**

---

### Property 7: Whitespace Task Rejection

*For any* string composed entirely of whitespace characters (spaces, tabs, newlines), submitting it as a new Task input SHALL leave `state.tasks` unchanged and SHALL display a non-empty validation message adjacent to the task input field.

**Validates: Requirements 6.3, 7.6**

---

### Property 8: Case-Insensitive Duplicate Detection

*For any* existing task with text `T` in `state.tasks`, attempting to add or confirm-edit a task whose trimmed text equals `T.trim()` under case-insensitive comparison SHALL leave `state.tasks` unchanged (no new task added, no existing task mutated) and SHALL display a non-empty duplicate message adjacent to the input field.

**Validates: Requirements 6.4, 7.4**

---

### Property 9: Edit No-Op for Identical Text

*For any* task at index `i`, confirming an edit where the trimmed submitted text is strictly equal to `state.tasks[i].text` SHALL result in zero write calls to `localStorage.setItem` and SHALL restore the task to display mode without altering any task's `text` or `done` fields.

**Validates: Requirements 7.7**

---

### Property 10: Task Completion Toggle Round-Trip

*For any* task in `state.tasks`, toggling its completion state twice in succession SHALL return the task's `done` property to its original value and SHALL restore the original visual styling (strikethrough present ↔ absent) to the task's rendered `<li>` element.

**Validates: Requirements 8.2, 8.3, 8.4, 8.5**

---

### Property 11: Task Delete Removes from Memory and Storage

*For any* non-empty `state.tasks` array and *for any* valid index `i`, after `todoListWidget.deleteTask(i)` completes: (a) `state.tasks` SHALL have length `n - 1` where `n` was the original length; (b) the task that was at index `i` SHALL no longer appear in `state.tasks`; and (c) the value written to `localStorage` under `tld_tasks` SHALL match `JSON.stringify(state.tasks)`.

**Validates: Requirements 9.2, 9.3, 14.1**

---

### Property 12: Link URL Validation

*For any* URL string that does not begin with exactly `http://` or `https://` (case-sensitive), calling `quickLinksWidget.addLink(name, url)` with a valid non-empty name SHALL leave `state.links` unchanged and SHALL display a non-empty validation message adjacent to the URL input field.

**Validates: Requirements 10.4**

---

### Property 13: Link Name Truncation in Render

*For any* `Link` object whose `name` property has length `> 50`, the rendered anchor element `<a>` SHALL have `textContent` equal to the first 50 characters of `name` followed by `"…"` (the Unicode ellipsis character U+2026 or three ASCII dots). *For any* `Link` whose `name` length is `≤ 50`, the rendered `<a>` SHALL display the full name without truncation.

**Validates: Requirements 11.3**

---

### Property 14: Link Delete Removes from Memory and Storage

*For any* non-empty `state.links` array and *for any* valid index `i`, after `quickLinksWidget.deleteLink(i)` completes: (a) `state.links` SHALL have length `n - 1`; (b) the link at original index `i` SHALL no longer appear in `state.links`; and (c) the value written to `localStorage` under `tld_links` SHALL match `JSON.stringify(state.links)`.

**Validates: Requirements 12.2, 12.3, 14.2**

---

### Property 15: Theme Toggle Round-Trip

*For any* current `state.theme` value (`"light"` or `"dark"`), calling `themeToggleWidget.toggle()` twice SHALL return `state.theme`, `document.documentElement.dataset.theme`, and the value stored under `tld_theme` in Local Storage all to their original values.

**Validates: Requirements 13.2, 13.3, 13.4**

---

### Property 16: URL Protocol Normalization Before Open

*For any* URL string stored in a `Link` that does not begin with `http://` or `https://`, when the user activates the link, `quickLinksWidget.openLink(url)` SHALL prepend `"https://"` to the URL before passing it to `window.open`. URLs that already begin with `http://` or `https://` SHALL be passed to `window.open` unchanged.

**Validates: Requirements 11.2**

---

### Property 17: ARIA Labels on Icon-Only Controls

*For any* rendered task `<li>` element, the edit button and delete button SHALL each have a non-empty `aria-label` attribute whose value includes a description of the action and the relevant task's text. *For any* rendered link `<li>` element, the delete button SHALL have a non-empty `aria-label` attribute. The theme toggle button SHALL have a non-empty `aria-label` that reflects the current action (e.g., "Switch to dark mode").

**Validates: Requirements 17.3**

---

## Error Handling

### Strategy Summary

| Scenario | Detection | Response |
|---|---|---|
| `localStorage` unavailable on load | `storageService.available()` returns `false` | Initialize with defaults; show global toast |
| `localStorage` read returns invalid JSON | `JSON.parse` throws in `storageService.get()` | Return `null`; widget uses default |
| `localStorage` write fails (QuotaExceededError, SecurityError) | `storageService.set()` returns `false` | Show toast warning; do NOT roll back in-memory state |
| `localStorage` theme value invalid | Value not in `["light","dark"]` | Discard; read `prefers-color-scheme`; default to `"light"` |
| `Intl.DateTimeFormat` or `Date` formatting throws | `try/catch` in `dateWidget.render()` | Display `"Date unavailable"` |
| Timer interval accumulation | Guard in `focusTimerWidget.start()` | `clearInterval` before every new `setInterval` |
| Task list corrupted on load | `storageService.get('tld_tasks')` returns non-array | Treat as `[]` using `Array.isArray()` guard |
| Link list corrupted on load | Same as above for `tld_links` | Treat as `[]` |
| URL opened without protocol | `quickLinksWidget.openLink()` always normalizes | Prepend `https://` if missing |

### Toast Service Implementation

```js
const toastService = (() => {
  let _timer = null;
  return {
    warn(message) {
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
  };
})();
```

### storageService Probe

```js
const storageService = (() => {
  function available() {
    try {
      const k = '__tld_test__';
      localStorage.setItem(k, '1');
      localStorage.removeItem(k);
      return true;
    } catch { return false; }
  }
  // …
})();
```

---

## Testing Strategy

### Overview

This feature uses a **dual testing approach**:

1. **Unit tests** — specific examples, error conditions, and edge cases tested with plain JavaScript test helpers (no framework required, or using a lightweight runner like [uvu](https://github.com/lukeed/uvu) or [Vitest](https://vitest.dev/)).
2. **Property-based tests** — universal properties tested with [fast-check](https://fast-check.dev/), a JavaScript property-based testing library. Each property test runs **at minimum 100 iterations** with randomized inputs.

### Property-Based Test Configuration

```js
import fc from 'fast-check';

// Minimum 100 runs per property
fc.assert(fc.property(/* arbitraries */, /* test fn */), { numRuns: 100 });
```

Each property test is tagged with a comment referencing the design property:

```js
// Feature: todo-life-dashboard, Property 3: Greeting phrase selection
fc.assert(fc.property(
  fc.integer({ min: 0, max: 23 }),
  (hour) => {
    const phrase = greetingWidget.getPhrase(hour);
    if (hour <= 11)  return phrase === 'Good Morning';
    if (hour <= 17)  return phrase === 'Good Afternoon';
    return phrase === 'Good Evening';
  }
), { numRuns: 100 });
```

### Property Test Coverage

| Property | Generator(s) | What Varies |
|---|---|---|
| P1: Clock format | `fc.date()` | Any valid JS Date |
| P2: Date format | `fc.date()` | Any valid JS Date |
| P3: Greeting phrase | `fc.integer({min:0, max:23})` | All 24 possible hours |
| P4: Message assembly | `fc.string()` × `fc.string({minLength:1, maxLength:50})` | Any phrase + any name |
| P5: Name trimming | `fc.string()` with leading/trailing spaces | Any raw input with whitespace |
| P6: Start idempotence | `fc.integer({min:2, max:20})` (click count) | Multiple start clicks |
| P7: Whitespace rejection | `fc.stringMatching(/^\s+$/)` | Any whitespace-only string |
| P8: Duplicate detection | `fc.string({minLength:1})`, random casing | Any task text, any casing |
| P9: Edit no-op | `fc.array(fc.string({minLength:1}))` (tasks) | Any list, any unchanged edit |
| P10: Toggle round-trip | `fc.boolean()` (initial done state) | Any task, any start state |
| P11: Task delete | `fc.array(fc.record({...}), {minLength:1})`, `fc.nat()` | Any list, any index |
| P12: URL validation | `fc.string()` filtered to non-http strings | Any invalid URL |
| P13: Name truncation | `fc.string({minLength:1, maxLength:200})` | Names of all lengths |
| P14: Link delete | `fc.array(fc.record({...}), {minLength:1})`, `fc.nat()` | Any list, any index |
| P15: Theme round-trip | `fc.constantFrom("light","dark")` | Both initial theme states |
| P16: URL normalization | `fc.domain()` or `fc.string()` without protocol | Any URL-like string |
| P17: ARIA labels | `fc.array(fc.string({minLength:1, maxLength:500}))` | Any task list |

### Unit Test Coverage

Unit tests cover:
- All five timer state machine transitions (IDLE→RUNNING, RUNNING→PAUSED, PAUSED→RUNNING, RUNNING→COMPLETE, COMPLETE→RUNNING)
- Error paths: storage unavailable, storage write failure, invalid stored JSON
- Edge cases: 100-task limit enforcement, midnight date rollover, tab visibility sync
- All validation messages appearing and clearing on appropriate inputs

### Integration / Smoke Tests

- Dashboard renders initial view in < 2 s (`file://` protocol)
- User-initiated interactions reflect in DOM within 100 ms
- Responsive layout at 320 px, 768 px, and 1200 px viewports
- Cross-browser smoke: Chrome, Firefox, Edge

### Accessibility Testing

- Automated: run `axe-core` against rendered page in JSDOM
- Manual: keyboard-only navigation traversal, screen reader announcement verification
- Note: full WCAG AA validation requires manual testing with real assistive technologies and expert review

### Test File Location

```
todo-life-dashboard/
├── tests/
│   ├── unit/
│   │   ├── clock.test.js
│   │   ├── date.test.js
│   │   ├── greeting.test.js
│   │   ├── focusTimer.test.js
│   │   ├── todoList.test.js
│   │   ├── quickLinks.test.js
│   │   ├── theme.test.js
│   │   └── customName.test.js
│   ├── property/
│   │   ├── clock.prop.test.js      (P1)
│   │   ├── date.prop.test.js       (P2)
│   │   ├── greeting.prop.test.js   (P3, P4)
│   │   ├── customName.prop.test.js (P5)
│   │   ├── focusTimer.prop.test.js (P6)
│   │   ├── todoList.prop.test.js   (P7, P8, P9, P10, P11)
│   │   ├── quickLinks.prop.test.js (P12, P13, P14, P16)
│   │   ├── theme.prop.test.js      (P15)
│   │   └── accessibility.prop.test.js (P17)
│   └── integration/
│       ├── persistence.test.js
│       ├── responsive.test.js
│       └── performance.test.js
```
