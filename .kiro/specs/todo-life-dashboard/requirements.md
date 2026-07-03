# Requirements Document

## Introduction

The **To-Do List Life Dashboard** is a browser-based personal productivity mini project built for a Coding Camp. It provides a single-page dashboard experience using only HTML5, CSS3, and Vanilla JavaScript — no frameworks, no backend. Users can view the current time and date, receive a time-based greeting, use a Pomodoro-style focus timer, manage a to-do list, and store quick-access website links. All data persists in the browser via the Local Storage API. The dashboard also supports light/dark mode, a custom greeting name, and duplicate task prevention.

---

## Glossary

- **Dashboard**: The single-page HTML application that hosts all widgets.
- **Clock_Widget**: The UI component that displays the current time in real-time.
- **Date_Widget**: The UI component that displays the current date.
- **Greeting_Widget**: The UI component that displays a greeting message based on the time of day and optionally the user's name.
- **Focus_Timer**: The Pomodoro-style countdown timer widget with 25-minute sessions.
- **Todo_List**: The UI component that manages tasks (add, edit, complete, delete).
- **Task**: A single to-do item stored in Local Storage.
- **Quick_Links**: The UI component that stores and displays user-defined website shortcuts.
- **Link**: A single quick-link entry consisting of a website name and a URL.
- **Local_Storage**: The browser's Web Storage API used to persist Tasks and Links between sessions.
- **Theme**: The visual appearance of the Dashboard, either light mode or dark mode.
- **Custom_Name**: The user-configured name used in the Greeting_Widget.

---

## Requirements

---

### Requirement 1: Real-Time Clock Display

**User Story:** As a user, I want to see the current time updating every second, so that I can always know what time it is without leaving the dashboard.

#### Acceptance Criteria

1. THE Clock_Widget SHALL display the current local time in 24-hour HH:MM:SS format, where HH is zero-padded hours (00–23), MM is zero-padded minutes (00–59), and SS is zero-padded seconds (00–59).
2. WHEN the Dashboard is loaded, THE Clock_Widget SHALL display the current local time immediately on first render (within the same animation frame as page load) and begin updating every 1 second thereafter.
3. WHILE the Dashboard is open, THE Clock_Widget SHALL continuously reflect the current local time with a maximum drift of 2 seconds from the system clock, without requiring a page reload.
4. WHEN the Dashboard tab becomes visible again after being hidden (e.g., user switches back to the tab), THE Clock_Widget SHALL immediately synchronize its displayed time to the current local time.

---

### Requirement 2: Current Date Display

**User Story:** As a user, I want to see today's date on the dashboard, so that I always have a quick reference to the current date.

#### Acceptance Criteria

1. THE Date_Widget SHALL display the current date in "Day_Name, Day Month Year" format using the browser's local timezone (e.g., "Monday, 29 June 2026"), where Day_Name is the full weekday name, Day is the unpadded day number, Month is the full month name, and Year is the 4-digit year.
2. WHEN the Dashboard is loaded, THE Date_Widget SHALL retrieve and display the current date based on the browser's local timezone immediately on first render.
3. WHEN the date changes at midnight in the browser's local timezone, THE Date_Widget SHALL update to display the new date without requiring a page reload.
4. WHEN the Dashboard tab becomes visible again after being hidden or the device wakes from sleep, THE Date_Widget SHALL verify and, if necessary, update the displayed date to the current local date.
5. IF the browser fails to retrieve a valid date, THEN THE Date_Widget SHALL display a fallback message (e.g., "Date unavailable") in place of the date.

---

### Requirement 3: Time-Based Greeting

**User Story:** As a user, I want to receive a greeting based on the time of day, so that the dashboard feels personal and context-aware.

#### Acceptance Criteria

1. WHEN the local time is between 00:00 and 11:59, THE Greeting_Widget SHALL display "Good Morning".
2. WHEN the local time is between 12:00 and 17:59, THE Greeting_Widget SHALL display "Good Afternoon".
3. WHEN the local time is between 18:00 and 23:59, THE Greeting_Widget SHALL display "Good Evening".
4. WHERE a Custom_Name has been saved to Local_Storage and is not an empty string, THE Greeting_Widget SHALL append ", [Custom_Name]!" to the greeting message (e.g., "Good Morning, Reyhan!"), where [Custom_Name] is the first 50 characters of the saved name.
5. WHERE no Custom_Name has been saved or the saved Custom_Name is an empty string, THE Greeting_Widget SHALL display the greeting without a name suffix.
6. WHEN the Dashboard is open and the time crosses an hour boundary that changes the greeting category (e.g., 11:59→12:00 or 17:59→18:00), THE Greeting_Widget SHALL automatically update the displayed greeting message within 60 seconds of the boundary crossing without requiring a page reload.

---

### Requirement 4: Custom Name Greeting

**User Story:** As a user, I want to set my name on the dashboard, so that the greeting feels personalized to me.

#### Acceptance Criteria

1. THE Dashboard SHALL provide an input field (max 50 characters) and a submit control (button or Enter key) where the user can enter a Custom_Name.
2. WHEN the user submits a non-empty, non-whitespace-only Custom_Name, THE Dashboard SHALL trim leading and trailing whitespace, save the trimmed value to Local_Storage, and immediately update the Greeting_Widget to display the new name.
3. WHEN the Dashboard is loaded, THE Greeting_Widget SHALL retrieve and display the Custom_Name from Local_Storage if one exists and is non-empty.
4. WHEN the user clears the input field (or enters only whitespace) and submits, THE Dashboard SHALL remove the Custom_Name from Local_Storage and immediately update the Greeting_Widget to display the greeting without a name suffix.
5. IF Local_Storage is unavailable when attempting to save or clear the Custom_Name, THEN THE Dashboard SHALL display a non-blocking inline warning message and retain the current in-memory state for the session.

---

### Requirement 5: Focus Timer (Pomodoro)

**User Story:** As a user, I want a 25-minute countdown timer I can start, stop, and reset, so that I can use the Pomodoro technique to stay focused.

#### Acceptance Criteria

1. THE Focus_Timer SHALL initialize with a countdown value of 25 minutes and 00 seconds (25:00) displayed in MM:SS format.
2. WHEN the user activates the Start control while the timer is in the initial (25:00) or reset state, THE Focus_Timer SHALL begin counting down in 1-second intervals from 25:00.
3. WHEN the user activates the Start control while the timer is in a paused state (countdown previously stopped), THE Focus_Timer SHALL resume counting down from the current remaining time.
4. WHILE the Focus_Timer is counting down, THE Focus_Timer SHALL update the displayed time every 1 second.
5. WHEN the user activates the Stop control, THE Focus_Timer SHALL pause the countdown at the current remaining time.
6. WHEN the user activates the Reset control, THE Focus_Timer SHALL stop any active countdown and restore the display to 25:00.
7. WHEN the countdown reaches 00:00, THE Focus_Timer SHALL stop automatically and display a visible completion message (e.g., "Session complete!") to the user.
8. WHEN the user activates the Start control after the timer has reached 00:00, THE Focus_Timer SHALL restart a new 25-minute countdown from 25:00.
9. IF the user activates the Start control while the Focus_Timer is already counting down, THEN THE Focus_Timer SHALL ignore the duplicate Start action.

---

### Requirement 6: To-Do List — Add Task

**User Story:** As a user, I want to add tasks to my to-do list, so that I can track what I need to accomplish.

#### Acceptance Criteria

1. THE Todo_List SHALL provide an input field (max 500 characters) and a submit control for entering new Tasks.
2. WHEN the user submits a new Task with valid, non-duplicate text, THE Todo_List SHALL trim leading/trailing whitespace, add the Task to the end of the list, clear the input field, and persist the updated Task list to Local_Storage.
3. WHEN the user submits an empty input field or an input containing only whitespace characters, THE Todo_List SHALL not add a Task and SHALL display an inline validation message (e.g., "Task cannot be empty") adjacent to the input field.
4. WHEN the user submits a Task whose trimmed text matches an existing Task's trimmed text on a case-insensitive basis, THE Todo_List SHALL not add the duplicate Task and SHALL display an inline message (e.g., "Task already exists") adjacent to the input field.
5. WHEN the Todo_List already contains 100 Tasks and the user attempts to add another Task, THE Todo_List SHALL not add the Task and SHALL display an inline message (e.g., "Maximum task limit reached") adjacent to the input field.
6. WHEN the Dashboard is loaded, THE Todo_List SHALL retrieve and render all Tasks from Local_Storage in the order they were saved.
7. IF the Local_Storage write operation fails when adding a Task, THEN THE Todo_List SHALL display a non-blocking warning message indicating the change could not be saved, and SHALL remove the Task from the in-memory list to maintain consistency with the persisted state.

---

### Requirement 7: To-Do List — Edit Task

**User Story:** As a user, I want to edit an existing task, so that I can correct mistakes or update task descriptions.

#### Acceptance Criteria

1. THE Todo_List SHALL provide an edit control for each Task in the list.
2. WHEN the user activates the edit control for a Task, THE Todo_List SHALL replace the Task's display text with an editable input field (max 255 characters) pre-filled with the current Task text, and the user can confirm the edit by pressing the Enter key or activating a Save control, or cancel the edit by pressing the Escape key or activating a Cancel control.
3. WHEN the user confirms the edit with valid, non-duplicate text, THE Todo_List SHALL trim leading/trailing whitespace, update the Task text in memory, re-render the Task in display mode, and persist the updated Tasks to Local_Storage.
4. WHEN the user confirms an edit that results in trimmed text matching another existing Task's trimmed text on a case-insensitive basis, THE Todo_List SHALL reject the edit, keep the input field in edit mode with the invalid text visible, and display an inline message (e.g., "Task already exists") adjacent to the input field.
5. WHEN the user cancels the edit, THE Todo_List SHALL discard the changes and restore the Task to display mode without modifying Local_Storage.
6. WHEN the user confirms an edit with an empty input field or an input containing only whitespace characters, THE Todo_List SHALL reject the edit, keep the input field in edit mode, and display an inline validation message (e.g., "Task cannot be empty") adjacent to the input field.
7. WHEN the user confirms an edit where the trimmed text is identical to the original Task text, THE Todo_List SHALL treat the action as a cancel (restore to display mode without writing to Local_Storage).

---

### Requirement 8: To-Do List — Mark Task as Completed

**User Story:** As a user, I want to mark tasks as completed, so that I can visually track my progress.

#### Acceptance Criteria

1. THE Todo_List SHALL provide a checkbox control for each Task.
2. WHEN the user activates the checkbox for an incomplete Task, THE Todo_List SHALL mark the Task as completed in memory.
3. WHEN a Task is marked as completed, THE Todo_List SHALL apply strikethrough styling and reduced opacity to the Task's text, and persist the updated state to Local_Storage.
4. WHEN the user activates the checkbox for a completed Task, THE Todo_List SHALL mark the Task as incomplete in memory.
5. WHEN a Task is marked as incomplete, THE Todo_List SHALL remove the strikethrough styling and reduced opacity from the Task's text, and persist the updated state to Local_Storage.
6. IF the Local_Storage write operation fails when toggling a Task's completion state, THEN THE Todo_List SHALL retain the visual change in the UI and display a non-blocking warning message indicating the change could not be saved.

---

### Requirement 9: To-Do List — Delete Task

**User Story:** As a user, I want to delete tasks I no longer need, so that my list stays clean and relevant.

#### Acceptance Criteria

1. THE Todo_List SHALL provide a delete control for each Task.
2. WHEN the user activates the delete control for a Task, THE Todo_List SHALL remove the Task from the in-memory list and the DOM.
3. WHEN a Task is removed from the list, THE Todo_List SHALL persist the updated Task list to Local_Storage.
4. IF the Local_Storage write operation fails when deleting a Task, THEN THE Todo_List SHALL retain the deletion in the UI and display a non-blocking warning message indicating the change could not be saved.

---

### Requirement 10: Quick Links — Add Link

**User Story:** As a user, I want to save website shortcuts to my dashboard, so that I can quickly access frequently used sites.

#### Acceptance Criteria

1. THE Quick_Links SHALL provide a website name input field (max 100 characters), a URL input field (max 2048 characters), and a submit control.
2. WHEN the user submits a new Link with a valid non-empty name and a valid URL (beginning with `http://` or `https://`), THE Quick_Links SHALL add the Link to the end of the list and save all Links to Local_Storage.
3. WHEN the user submits a Link with an empty name field, THE Quick_Links SHALL not add the Link and SHALL display an inline validation message (e.g., "Name is required") adjacent to the name input field.
4. WHEN the user submits a Link with an empty URL field or a URL that does not begin with `http://` or `https://`, THE Quick_Links SHALL not add the Link and SHALL display an inline validation message (e.g., "Enter a valid URL starting with http:// or https://") adjacent to the URL input field.
5. WHEN the Dashboard is loaded and Local_Storage contains saved Links, THE Quick_Links SHALL retrieve and render all saved Links from Local_Storage.
6. IF Local_Storage is unavailable or the read operation fails on load, THEN THE Quick_Links SHALL render an empty link list and display a non-blocking warning message indicating saved links could not be loaded.

---

### Requirement 11: Quick Links — Open Link

**User Story:** As a user, I want to click a quick link and have it open in a new browser tab, so that I don't lose my dashboard when navigating away.

#### Acceptance Criteria

1. WHEN the user activates a Link in the Quick_Links list, THE Quick_Links SHALL open the associated URL in a new browser tab, keeping the Dashboard open in the current tab.
2. IF the saved URL does not begin with `http://` or `https://`, THEN THE Quick_Links SHALL prepend `https://` to the URL before opening it in a new tab.
3. THE Quick_Links SHALL render each Link with the saved website name as the visible label, truncated to 50 characters with an ellipsis ("...") if the name exceeds 50 characters.

---

### Requirement 12: Quick Links — Delete Link

**User Story:** As a user, I want to remove quick links I no longer need, so that my links panel stays organized.

#### Acceptance Criteria

1. THE Quick_Links SHALL provide a delete control for each Link in the list.
2. WHEN the user activates the delete control for a Link, THE Quick_Links SHALL remove the Link from the in-memory list and the DOM.
3. WHEN a Link is removed, THE Quick_Links SHALL persist the updated Link list to Local_Storage.
4. IF the Local_Storage write operation fails when deleting a Link, THEN THE Quick_Links SHALL retain the deletion in the UI and display a non-blocking warning message indicating the change could not be saved.

---

### Requirement 13: Light/Dark Mode Toggle

**User Story:** As a user, I want to switch between light and dark mode, so that I can use the dashboard comfortably in different lighting conditions.

#### Acceptance Criteria

1. THE Dashboard SHALL provide a Theme toggle control (button or checkbox) that is visible and reachable at all times regardless of scroll position.
2. WHEN the user activates the Theme toggle while in light mode, THE Dashboard SHALL switch to dark mode and update all styled elements accordingly within the same frame.
3. WHEN the user activates the Theme toggle while in dark mode, THE Dashboard SHALL switch to light mode and update all styled elements accordingly within the same frame.
4. WHEN the Theme is changed, THE Dashboard SHALL save the selected Theme value (either "light" or "dark") to Local_Storage.
5. WHEN the Dashboard is loaded, THE Dashboard SHALL read the saved Theme from Local_Storage and apply the corresponding CSS class or attribute to the `<html>` element before any content is rendered, preventing a flash of unstyled content.
6. IF the value read from Local_Storage for Theme is not "light" or "dark", THEN THE Dashboard SHALL discard the invalid value and fall back to the system preference.
7. IF Local_Storage is unavailable when attempting to read the saved Theme, THEN THE Dashboard SHALL apply the system's preferred color scheme (`prefers-color-scheme` media query) as the default Theme.
8. WHERE no Theme has been saved and no system preference is detectable, THE Dashboard SHALL default to light mode.

---

### Requirement 14: Local Storage Persistence

**User Story:** As a user, I want my tasks, links, name, and preferences to be saved automatically, so that my data is available the next time I open the dashboard.

#### Acceptance Criteria

1. WHEN a Task is added, edited, completed, or deleted, THE Dashboard SHALL persist the full current list of Tasks to Local_Storage.
2. WHEN a Link is added or deleted, THE Dashboard SHALL persist the full current list of Links to Local_Storage.
3. WHEN the Custom_Name is set or cleared, THE Dashboard SHALL persist the current Custom_Name value to Local_Storage.
4. WHEN the Theme selection is changed, THE Dashboard SHALL persist the current Theme value to Local_Storage.
5. WHEN the Dashboard is loaded, THE Dashboard SHALL restore all persisted Tasks, Links, Custom_Name, and Theme from Local_Storage before rendering any UI elements.
6. IF Local_Storage is unavailable or a read operation fails on load, THEN THE Dashboard SHALL initialize with empty default state for all data types and display a non-blocking warning message indicating that saved data could not be loaded.
7. IF a Local_Storage write operation fails after a data change, THEN THE Dashboard SHALL display a non-blocking warning message indicating that the change could not be saved, without rolling back the in-memory state.

---

## Non-Functional Requirements

### Requirement 15: Performance

**User Story:** As a user, I want the dashboard to load and respond quickly, so that it never feels sluggish.

#### Acceptance Criteria

1. THE Dashboard SHALL render the initial view — defined as all widgets visible and interactive — within 2 seconds of the page load event when opened via the `file://` protocol in Chrome, Firefox, or Edge on a modern desktop computer.
2. WHEN the user activates a user-initiated control (excluding automatic system updates such as clock ticks), THE Dashboard SHALL reflect the result of that interaction as a visible DOM update within 100 milliseconds.

---

### Requirement 16: Responsive Design

**User Story:** As a user, I want the dashboard to be usable on different screen sizes, so that I can access it on a desktop, tablet, or mobile device.

#### Acceptance Criteria

1. THE Dashboard SHALL adapt its layout to viewport widths from 320px to 2560px without any content being horizontally clipped, without elements overlapping each other, and without a horizontal scrollbar appearing.
2. WHEN the viewport width is below 768px, THE Dashboard SHALL stack all widget columns into a single-column layout where each widget occupies the full available width.
3. WHEN the viewport width is between 768px and 1199px (inclusive), THE Dashboard SHALL display widgets in a layout with at least 2 columns.
4. WHEN the viewport width is 1200px or above, THE Dashboard SHALL display widgets in a layout with at least 3 columns.

---

### Requirement 17: Accessibility

**User Story:** As a user relying on a keyboard or screen reader, I want all dashboard controls to be accessible, so that I can use the dashboard without a mouse.

#### Acceptance Criteria

1. THE Dashboard SHALL ensure all interactive controls (buttons, inputs, links, checkboxes) are reachable via keyboard navigation in a logical document-order sequence using the Tab key, and all controls are operable using the Enter key (for buttons and links), Space key (for buttons, checkboxes, and toggles), and Arrow keys (for custom radio/select controls, if any).
2. THE Dashboard SHALL provide visible focus indicators on all interactive controls that meet WCAG 2.1 Level AA contrast requirements (minimum 3:1 contrast ratio against adjacent colors).
3. THE Dashboard SHALL include descriptive `aria-label` attributes on icon-only controls (edit, delete, toggle) that contain the control's action and, where applicable, the target item (e.g., `aria-label="Edit task: Buy groceries"`).

---

### Requirement 18: Code Quality

**User Story:** As a developer reviewing the project, I want the codebase to be clean and organized, so that it is easy to understand and maintain.

#### Acceptance Criteria

1. THE Dashboard SHALL separate concerns into exactly three files: one HTML file (`index.html`), one CSS file (`style.css`), and one JavaScript file (`app.js`).
2. THE Dashboard SHALL use semantic HTML5 elements (`<header>`, `<main>`, `<section>`, `<footer>`) for major structural regions of the page.
3. THE Dashboard SHALL not load any external JavaScript frameworks or CSS frameworks (including via CDN `<script>` or `<link>` tags, npm/yarn packages, or `@import` statements); only native browser APIs and vanilla JavaScript are permitted.
4. THE `index.html` file SHALL contain no inline `<style>` blocks, no inline `style` attributes on elements, and no inline `<script>` blocks; all styles must reside in `style.css` and all scripts must reside in `app.js`.

---

## Folder Structure

```
todo-life-dashboard/
├── index.html          # Main HTML file — single page application entry point
├── style.css           # All styles including light/dark theme variables
├── app.js              # All JavaScript logic (clock, timer, tasks, links, theme)
└── README.md           # Project description and usage instructions
```

---

## UI Layout

```
┌─────────────────────────────────────────────────────────────────────────┐
│  HEADER                                             [☀️/🌙 Theme Toggle] │
│  [Good Morning, Reyhan!]   [Monday, 29 June 2026]   [10:45:32]          │
├────────────────────────────────┬────────────────────────────────────────┤
│  FOCUS TIMER                   │  TO-DO LIST                            │
│                                │  [Add task input field] [Add Button]   │
│       25:00                    │  ─────────────────────────────────     │
│  [Start] [Stop] [Reset]        │  ☐ Buy groceries        [✏️] [🗑️]     │
│                                │  ☑ Read 10 pages        [✏️] [🗑️]     │
│                                │  ☐ Exercise             [✏️] [🗑️]     │
├────────────────────────────────┴────────────────────────────────────────┤
│  QUICK LINKS                                                             │
│  [Website Name input]  [URL input]  [Save Button]                       │
│  [GitHub ↗]  [YouTube ↗]  [MDN ↗]  [Delete ×]                          │
├─────────────────────────────────────────────────────────────────────────┤
│  FOOTER: Custom Name Setting — [Enter your name input] [Save]           │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Component Breakdown

| Component | File | Responsibilities |
|---|---|---|
| `Clock_Widget` | `app.js` | `setInterval` every 1s, formats HH:MM:SS, writes to DOM |
| `Date_Widget` | `app.js` | Reads `Date` object on load, formats long date, updates at midnight |
| `Greeting_Widget` | `app.js` | Reads hour, determines greeting string, reads Custom_Name from storage |
| `Focus_Timer` | `app.js` | Manages countdown state, `setInterval`/`clearInterval`, DOM updates |
| `Todo_List` | `app.js` | CRUD operations on Task array, duplicate check, Local_Storage sync |
| `Quick_Links` | `app.js` | CRUD operations on Link array, opens URLs via `window.open`, Local_Storage sync |
| `Theme_Toggle` | `app.js` | Reads/writes `data-theme` attribute on `<html>`, persists to Local_Storage |
| `Custom_Name` | `app.js` | Reads/writes name string to Local_Storage, triggers Greeting_Widget re-render |

---

## Development Phases

### Phase 1 — Project Setup
- Create folder structure (`index.html`, `style.css`, `app.js`, `README.md`)
- Set up HTML boilerplate with semantic structure
- Link CSS and JS files

### Phase 2 — Clock, Date & Greeting
- Implement `Clock_Widget` with `setInterval`
- Implement `Date_Widget` with midnight detection
- Implement `Greeting_Widget` with time-range logic

### Phase 3 — Focus Timer
- Implement countdown state machine (idle → running → paused → complete)
- Wire Start, Stop, Reset controls
- Display session-complete notification

### Phase 4 — To-Do List
- Implement Task data model and Local_Storage sync
- Implement Add with empty-input and duplicate validation
- Implement Edit with inline input and duplicate validation
- Implement completion toggle with strikethrough style
- Implement Delete

### Phase 5 — Quick Links
- Implement Link data model and Local_Storage sync
- Implement Add with field validation
- Implement open-in-new-tab behavior
- Implement Delete

### Phase 6 — Challenge Features
- Implement Light/Dark Mode toggle with system-preference fallback
- Implement Custom Name input with Local_Storage persistence
- Integrate duplicate-task prevention (already covered in Phase 4)

### Phase 7 — Responsive Design & Accessibility
- Apply CSS Grid/Flexbox responsive breakpoints (320px–2560px)
- Add keyboard navigation and visible focus styles
- Add `aria-label` attributes to icon-only controls

### Phase 8 — Testing & Polish
- Test all Local_Storage read/write paths including unavailability fallback
- Test all validation messages
- Cross-browser smoke test (Chrome, Firefox, Edge)
- Write README
