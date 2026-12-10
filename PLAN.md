# To-Do List App: Plan

## Goal

A simple personal app that tracks tasks and their status.

## Technology

Plain HTML, CSS and JavaScript, with tasks saved in the browser's `localStorage`. Open `index.html` to use it; there is nothing to install.

**Limitation:** the list lives in one browser on this computer. Clearing that browser's site data erases it. Export a backup file to keep a copy or move the list.

## Files

```
TODO/
├── index.html   # page layout
├── style.css    # appearance
├── app.js       # task logic, saving, backup and theme
├── README.md    # user guide
├── PLAN.md      # this spec
└── CLAUDE.md    # notes for Claude Code
```

## Task data

| Field | Meaning |
|---|---|
| `title` | What needs doing (required) |
| `status` | `todo` (default), `in-progress` or `done` |
| `priority` | `low`, `medium` (default) or `high` |
| `due` | Due date as `YYYY-MM-DD`, or empty for none (default) |

A backup file is a JSON array of these objects.

## Features

- Add a task (it starts as To do), with an optional due date.
- Change a task's status, priority or due date.
- Edit a task's title by selecting it. Enter or leaving the field saves; Escape cancels; an empty title is not saved.
- Show tasks marked Done in a separate Completed section below the others.
- Delete a task, with Undo for 10 seconds. Only the most recent deletion can be undone.
- Mark unfinished tasks Overdue when the due date is before today.
- Search titles (ignoring case) and filter by status. Both apply to both lists and are not remembered.
- Export all tasks to a backup file, and import one. Import replaces all tasks after a confirmation, and rejects the whole file if any entry is invalid.
- List High priority tasks first and Low last, in both lists.
- Color To do tasks by priority: red for High, orange for Medium, green for Low.
- Switch between day (light) and night (dark) mode. The choice is remembered; until one is made, the computer's setting is used.
- Keep the list after the browser is closed.

## Done when

- Adding, changing status and priority, and deleting all work.
- Empty tasks are rejected, both when adding and when editing a title.
- Tasks, statuses, priorities and due dates are still there after reloading the page.
- Undo restores a deleted task within 10 seconds and is no longer offered afterwards.
- An edited title is saved by Enter or by leaving the field, and Escape restores the old one. A click that ends the edit still does what it was aimed at.
- An unfinished task dated before today shows Overdue; one dated today or marked Done does not.
- Search and the status filter show only matching tasks, and say so when none match.
- Exporting then importing gives back the same tasks. An invalid file changes nothing.
- Tasks saved or exported without `priority` or `due` still load.

## Not included

Accounts, syncing, reminders and categories.
