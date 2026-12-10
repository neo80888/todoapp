# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Running

Verify changes by hand in the browser against the "Done when" list in `PLAN.md`.

Keep it dependency-free and runnable straight from the file (so `app.js` stays a classic script, as ES modules do not load over `file://`).

## Architecture

`PLAN.md` is the spec: the feature list, the completion criteria, and a "Not included" list (accounts, syncing, reminders, categories). Don't add anything on that list unless asked, and update `PLAN.md` when scope or task data changes. `README.md` is the user guide; update it when behavior changes.

All logic is in `app.js`, built around one in-memory `tasks` array of `{ title, status, priority, due }` (`due` is `""` or `YYYY-MM-DD`):

- A change mutates `tasks`, calls `saveTasks()` (writes the whole array to `localStorage` under `todo-tasks`), then usually `render()`, which rebuilds both lists from scratch. Due date changes and title saves on blur update the item in place instead (see below).
- A new task field needs a default in `loadTasks()` (users already have data saved) and handling in `parseTask()`. `parseTask()` returns only the fields it names, so a field it misses is silently lost on import. It must keep accepting older backups without the field, and one invalid entry rejects the whole file.
- Storage failures are shown in the `#error` element instead of being thrown.

Things that are easy to break:

- **Due date:** its `change` event fires while a year is still being typed, so the handler must not `render()` (the field would be replaced mid-typing). It calls `updateOverdue()`, which ignores years below 1000. Compare dates as `YYYY-MM-DD` strings in local time (`todayString()`); `toISOString()` of the current time would give the UTC day.
- **Title editing:** blur must not `render()`, or the click that caused the blur is lost. If the mouse is down, putting the title button back is also deferred until after `mouseup` and the click, so nothing moves under the pointer. The `finished` flag stops Enter or Escape from being handled again by the blur that follows.
- **Filtering and focus:** `displayOrder()` returns only the tasks that pass search and the status filter, in on-page order (unfinished, then Completed, each High to Low). It is not an index into `tasks` (undo uses that separately). `focusTask()` relies on it to pick the matching element, so call it only after `render()`; a hidden task sends focus to the status filter. Adding or undoing clears the filters if they would hide the task (`revealTask()`).
- `setTaskLabels()` puts the title in each control's `aria-label`, so it must be re-run after a rename, with the title button back in the item.

Status and priority values are repeated across files: the `STATUSES` / `PRIORITIES` maps in `app.js`, `PRIORITY_ORDER` in `app.js`, the class names in `style.css` (`li.<status>`, `li.todo.<priority>`, `.priority.<value>`), and the hardcoded options in `index.html` (priority in the add form, status in `#status-filter`). `"done"` is also special-cased in `app.js` to split the two lists and to suppress Overdue.

Colors that differ between day and night mode are CSS variables at the top of `style.css`; define each new one in both `:root` and `:root[data-theme="night"]`.

Task titles are user input: insert them with `textContent` or attributes, as the code does now, not `innerHTML`.
