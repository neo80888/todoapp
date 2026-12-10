const STORAGE_KEY = "todo-tasks";
const THEME_KEY = "todo-theme";
const UNDO_MILLISECONDS = 10000;
const STATUSES = {
  "todo": "To do",
  "in-progress": "In progress",
  "done": "Done",
};

const PRIORITIES = {
  "low": "Low",
  "medium": "Medium",
  "high": "High",
};

// Lower numbers are listed first.
const PRIORITY_ORDER = { "high": 0, "medium": 1, "low": 2 };

const form = document.getElementById("add-form");
const input = document.getElementById("new-task");
const dueInput = document.getElementById("new-due");
const priorityInput = document.getElementById("new-priority");
const searchInput = document.getElementById("search");
const statusFilter = document.getElementById("status-filter");
const list = document.getElementById("task-list");
const completedSection = document.getElementById("completed");
const completedList = document.getElementById("completed-list");
const emptyMessage = document.getElementById("empty");
const errorMessage = document.getElementById("error");
const exportButton = document.getElementById("export");
const importButton = document.getElementById("import");
const importFile = document.getElementById("import-file");
const undoBar = document.getElementById("undo");
const undoButton = document.getElementById("undo-button");

let tasks = loadTasks();
// The last deleted task, while it can still be restored.
let deleted = null;
let undoTimer;
let mouseIsDown = false;
// Capture phase, so this is set before the mousedown moves focus.
document.addEventListener("mousedown", () => { mouseIsDown = true; }, true);
document.addEventListener("mouseup", () => { mouseIsDown = false; }, true);

function showError(message) {
  errorMessage.textContent = message;
  errorMessage.hidden = false;
}

function loadTasks() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
    if (!Array.isArray(saved)) return [];
    // Defaults for tasks saved before these fields existed.
    return saved.map((task) => ({ priority: "medium", due: "", ...task }));
  } catch {
    showError("Your saved tasks could not be read.");
    return [];
  }
}

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    errorMessage.hidden = true;
  } catch {
    showError("Your changes could not be saved in this browser.");
  }
}

// "" or a real calendar date as YYYY-MM-DD.
function isValidDue(value) {
  if (value === "") return true;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  // An impossible date such as 02-30 rolls over and no longer matches.
  return date.toISOString().startsWith(value);
}

// Today as YYYY-MM-DD in local time.
function todayString() {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return now.getFullYear() + "-" + month + "-" + day;
}

function createSelect(options, value, onChange) {
  const select = document.createElement("select");
  for (const [optionValue, text] of Object.entries(options)) {
    select.add(new Option(text, optionValue));
  }
  select.value = value;
  select.addEventListener("change", () => onChange(select.value));
  return select;
}

function setTaskLabels(item, task) {
  const labels = {
    ".title": "Edit ",
    ".due input": "Due date of ",
    "select.priority": "Priority of ",
    "select.status": "Status of ",
    ".delete": "Delete ",
  };
  for (const [selector, prefix] of Object.entries(labels)) {
    item.querySelector(selector).setAttribute("aria-label", prefix + task.title);
  }
}

function updateOverdue(item, task) {
  // Years below 1000 are a date still being typed.
  const overdue = task.due >= "1000" && task.status !== "done" && task.due < todayString();
  item.classList.toggle("overdue", overdue);
  item.querySelector(".overdue-label").hidden = !overdue;
}

// Swaps the title button for a text field until the edit is saved or cancelled.
function editTitle(item, task, titleButton) {
  const field = document.createElement("input");
  field.type = "text";
  field.className = "title-input";
  field.setAttribute("aria-label", "New title");
  field.value = task.title;
  let finished = false;

  function showButton() {
    // Put the button back first, because setTaskLabels() looks for it.
    field.replaceWith(titleButton);
    titleButton.textContent = task.title;
    setTaskLabels(item, task);
  }

  // The title is saved at once. waitForClick leaves the field in place until a
  // mouse click has finished, so that nothing moves from under the pointer.
  function finish(save, waitForClick) {
    if (finished) return;
    finished = true;
    const title = field.value.trim();
    if (save && title && title !== task.title) {
      task.title = title;
      saveTasks();
    }
    if (waitForClick) {
      // The timeout runs after the click event that follows mouseup.
      document.addEventListener("mouseup", () => setTimeout(showButton), { capture: true, once: true });
    } else {
      showButton();
    }
  }

  field.addEventListener("input", () => field.setCustomValidity(""));
  field.addEventListener("keydown", (event) => {
    if (event.isComposing) return;
    if (event.key === "Enter") {
      event.preventDefault();
      if (!field.value.trim()) {
        field.setCustomValidity("A task title cannot be empty.");
        field.reportValidity();
        return;
      }
      finish(true);
      render();
      focusTask(task, "button.title");
    } else if (event.key === "Escape") {
      event.preventDefault();
      finish(false);
      titleButton.focus();
    }
  });
  field.addEventListener("blur", () => {
    // Still the active element means only the window lost focus.
    if (document.activeElement === field) return;
    // No render() here: it would swallow the click that caused the blur.
    finish(true, mouseIsDown);
  });

  titleButton.replaceWith(field);
  field.focus();
  field.select();
}

function createTaskItem(task) {
  const item = document.createElement("li");
  item.className = task.status + " " + task.priority;

  const title = document.createElement("button");
  title.type = "button";
  title.className = "title";
  title.textContent = task.title;
  title.addEventListener("click", () => editTitle(item, task, title));

  const due = document.createElement("label");
  due.className = "due";
  const dueField = document.createElement("input");
  dueField.type = "date";
  dueField.max = "9999-12-31";
  dueField.value = task.due;
  // This fires while a year is being typed, so update in place without render().
  dueField.addEventListener("change", () => {
    if (!isValidDue(dueField.value)) return;
    task.due = dueField.value;
    saveTasks();
    updateOverdue(item, task);
  });
  due.append("Due ", dueField);

  const overdueLabel = document.createElement("span");
  overdueLabel.className = "overdue-label";
  overdueLabel.textContent = "Overdue";

  const priority = createSelect(PRIORITIES, task.priority, (value) => {
    task.priority = value;
    saveTasks();
    render();
    // The item may have moved, so put focus back on it.
    focusTask(task, "select.priority");
  });
  priority.className = "priority " + task.priority;

  const status = createSelect(STATUSES, task.status, (value) => {
    task.status = value;
    saveTasks();
    render();
    // The item may have moved to the other list, so put focus back on it.
    focusTask(task, "select.status");
  });
  status.className = "status";

  const remove = document.createElement("button");
  remove.type = "button";
  remove.className = "delete";
  remove.textContent = "Delete";
  remove.addEventListener("click", () => {
    const index = tasks.indexOf(task);
    tasks.splice(index, 1);
    saveTasks();
    render();
    showUndo(task, index);
  });

  // The Overdue badge shares the title's line.
  item.append(title, overdueLabel, due, priority, status, remove);
  setTaskLabels(item, task);
  updateOverdue(item, task);
  return item;
}

function showUndo(task, index) {
  deleted = { task, index };
  clearTimeout(undoTimer);
  undoBar.hidden = false;
  undoButton.focus();
  undoTimer = setTimeout(hideUndo, UNDO_MILLISECONDS);
}

function hideUndo() {
  clearTimeout(undoTimer);
  deleted = null;
  undoBar.hidden = true;
}

function matchesFilter(task) {
  const query = searchInput.value.trim().toLowerCase();
  return task.title.toLowerCase().includes(query)
    && (statusFilter.value === "all" || task.status === statusFilter.value);
}

function clearFilters() {
  searchInput.value = "";
  statusFilter.value = "all";
}

// If the filters would hide this task, clear them.
function revealTask(task) {
  if (!matchesFilter(task)) clearFilters();
}

// Call after render(). A task the filters now hide sends focus to the status filter.
function focusTask(task, selector) {
  const index = displayOrder().indexOf(task);
  (index === -1 ? statusFilter : document.querySelectorAll(selector)[index]).focus();
}

// High priority first. Tasks of equal priority stay in the order they were added.
function sortByPriority(items) {
  return [...items].sort((a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]);
}

function activeTasks() {
  return sortByPriority(tasks.filter((task) => task.status !== "done" && matchesFilter(task)));
}

function completedTasks() {
  return sortByPriority(tasks.filter((task) => task.status === "done" && matchesFilter(task)));
}

// Unfinished tasks first, then completed ones, matching the page.
function displayOrder() {
  return [...activeTasks(), ...completedTasks()];
}

function emptyText(active, completed) {
  if (tasks.length === 0) return "No tasks yet.";
  if (active.length + completed.length === 0) return "No tasks match your search or filter.";
  if (tasks.every((task) => task.status === "done")) return "Nothing left to do.";
  return "";
}

function render() {
  const active = activeTasks();
  const completed = completedTasks();

  list.replaceChildren(...active.map(createTaskItem));
  completedList.replaceChildren(...completed.map(createTaskItem));
  completedSection.hidden = completed.length === 0;
  emptyMessage.textContent = emptyText(active, completed);
  emptyMessage.hidden = emptyMessage.textContent === "";
}

// Returns a clean task from a backup entry, or null if the entry is not valid.
function parseTask(raw) {
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) return null;
  const { title, status, priority = "medium", due = "" } = raw;
  if (typeof title !== "string" || !title.trim()) return null;
  if (typeof status !== "string" || !Object.hasOwn(STATUSES, status)) return null;
  if (typeof priority !== "string" || !Object.hasOwn(PRIORITIES, priority)) return null;
  if (!isValidDue(due)) return null;
  return { title: title.trim(), status, priority, due };
}

exportButton.addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(tasks, null, 2)], { type: "application/json" });
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = "todo-backup-" + todayString() + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
});

importButton.addEventListener("click", () => importFile.click());

importFile.addEventListener("change", async () => {
  const file = importFile.files[0];
  // Reset so that the same file can be picked again.
  importFile.value = "";
  if (!file) return;

  let imported;
  try {
    const data = JSON.parse(await file.text());
    if (Array.isArray(data)) imported = data.map(parseTask);
  } catch {
    // Handled below with every other invalid file.
  }
  if (!imported || imported.includes(null)) {
    showError("That file is not a valid to-do backup. Nothing was changed.");
    return;
  }
  // Clear an error left by an earlier file.
  errorMessage.hidden = true;
  if (tasks.length > 0 && !confirm(
    "Replace your current tasks (" + tasks.length + ") with the tasks in this file (" + imported.length + ")?"
  )) return;

  tasks = imported;
  hideUndo();
  clearFilters();
  saveTasks();
  render();
});

undoButton.addEventListener("click", () => {
  if (!deleted) return;
  const { task, index } = deleted;
  hideUndo();
  tasks.splice(index, 0, task);
  saveTasks();
  revealTask(task);
  render();
  focusTask(task, "button.title");
});

searchInput.addEventListener("input", render);
statusFilter.addEventListener("change", render);

const themeToggle = document.getElementById("theme-toggle");

// "day" or "night". Until one is chosen, follow the computer's setting.
function loadTheme() {
  try {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === "day" || saved === "night") return saved;
  } catch {
    // loadTasks() already reports unreadable storage.
  }
  return matchMedia("(prefers-color-scheme: dark)").matches ? "night" : "day";
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  // The button names the mode it switches to.
  themeToggle.textContent = theme === "night" ? "☀️ Day" : "🌙 Night";
}

themeToggle.addEventListener("click", () => {
  const theme = document.documentElement.dataset.theme === "night" ? "day" : "night";
  applyTheme(theme);
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    showError("Your changes could not be saved in this browser.");
  }
});

applyTheme(loadTheme());

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const title = input.value.trim();
  if (!title) return;

  const task = {
    title,
    status: "todo",
    priority: priorityInput.value,
    due: isValidDue(dueInput.value) ? dueInput.value : "",
  };
  tasks.push(task);
  saveTasks();
  revealTask(task);
  form.reset();
  render();
  input.focus();
});

render();
