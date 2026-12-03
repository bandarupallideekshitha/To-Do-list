
// Get saved tasks from Local Storage



/* ==========================================================
   My To-Do List
   - Tasks are saved in localStorage (they stay after refresh)
   - Task shape: { id, name, completed, priority, dueDate, createdAt }
   ========================================================== */

const STORAGE_KEY = "tasks";
const PRIORITY_ORDER = { High: 0, Medium: 1, Low: 2 };

const ICONS = {
    edit: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    trash: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/></svg>',
    save: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>',
    cancel: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>',
    moon: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/></svg>',
    sun: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>'
};

/* ---------- State ---------- */
let tasks = loadTasks();
let currentFilter = "all";
let currentSort = "newest";
let editingId = null;
let undoSnapshot = null;
let toastTimer = null;

/* ---------- Element references ---------- */
const $ = (id) => document.getElementById(id);

const taskForm = $("taskForm");
const taskInput = $("taskInput");
const taskPriority = $("taskPriority");
const taskDate = $("taskDate");
const formError = $("formError");
const taskList = $("taskList");
const emptyState = $("emptyState");
const toast = $("toast");

/* ==========================================================
   Storage
   ========================================================== */
function makeId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function loadTasks() {
    try {
        const saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
        if (!Array.isArray(saved)) return [];

        // Also upgrades tasks saved by the old version (no id / createdAt)
        return saved
            .map(function (t, i) {
                return {
                    id: t.id || makeId(),
                    name: String(t.name || "").trim(),
                    completed: Boolean(t.completed),
                    priority: PRIORITY_ORDER[t.priority] !== undefined ? t.priority : "Medium",
                    dueDate: t.dueDate || "",
                    createdAt: t.createdAt || Date.now() + i
                };
            })
            .filter(function (t) {
                return t.name !== "";
            });
    } catch (error) {
        return [];
    }
}

function saveTasks() {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    } catch (error) {
        showToast("Could not save your tasks. Check that browser storage is allowed.");
    }
}

/* ==========================================================
   Dates
   ========================================================== */
function todayISO() {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
}

function addDaysISO(iso, days) {
    const d = new Date(iso + "T00:00:00");
    d.setDate(d.getDate() + days);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
}

function formatDate(iso) {
    const d = new Date(iso + "T00:00:00");
    const sameYear = d.getFullYear() === new Date().getFullYear();
    return d.toLocaleDateString(undefined, {
        day: "numeric",
        month: "short",
        year: sameYear ? undefined : "numeric"
    });
}

// Returns the label and state for a task's due date chip
function getDueInfo(task) {
    if (!task.dueDate) return null;

    const today = todayISO();

    if (task.completed) {
        return { text: "Due " + formatDate(task.dueDate), state: "" };
    }
    if (task.dueDate < today) {
        return { text: "Overdue: " + formatDate(task.dueDate), state: "overdue" };
    }
    if (task.dueDate === today) {
        return { text: "Due today", state: "today" };
    }
    if (task.dueDate === addDaysISO(today, 1)) {
        return { text: "Due tomorrow", state: "" };
    }
    return { text: "Due " + formatDate(task.dueDate), state: "" };
}

/* ==========================================================
   Filtering and sorting (only changes what is shown)
   ========================================================== */
function getVisibleTasks() {
    const list = tasks.filter(function (task) {
        if (currentFilter === "pending") return !task.completed;
        if (currentFilter === "completed") return task.completed;
        return true;
    });

    list.sort(function (a, b) {
        if (currentSort === "due") {
            if (a.dueDate && b.dueDate) return a.dueDate.localeCompare(b.dueDate);
            if (a.dueDate) return -1;
            if (b.dueDate) return 1;
            return b.createdAt - a.createdAt;
        }

        if (currentSort === "priority") {
            const diff = PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority];
            if (diff !== 0) return diff;
            return b.createdAt - a.createdAt;
        }

        return b.createdAt - a.createdAt; // newest first
    });

    return list;
}

/* ==========================================================
   Rendering
   ========================================================== */
function createButton(action, label, iconName, extraClass) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "icon-btn" + (extraClass ? " " + extraClass : "");
    btn.dataset.action = action;
    btn.setAttribute("aria-label", label);
    btn.title = label;
    btn.innerHTML = ICONS[iconName]; // static icon markup only
    return btn;
}

function buildTaskItem(task) {
    const li = document.createElement("li");
    li.className = "task" + (task.completed ? " is-done" : "");
    li.dataset.id = task.id;
    li.dataset.priority = task.priority;

    const isEditing = task.id === editingId;

    // Checkbox
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "task-check";
    checkbox.checked = task.completed;
    checkbox.dataset.action = "toggle";
    checkbox.setAttribute(
        "aria-label",
        (task.completed ? "Mark as pending: " : "Mark as completed: ") + task.name
    );

    // Body
    const body = document.createElement("div");
    body.className = "task-body";

    // Actions
    const actions = document.createElement("div");
    actions.className = "task-actions";

    if (isEditing) {
        const input = document.createElement("input");
        input.type = "text";
        input.className = "edit-input";
        input.value = task.name;
        input.maxLength = 120;
        input.dataset.role = "edit-input";
        input.setAttribute("aria-label", "Edit task name");
        body.appendChild(input);

        actions.appendChild(createButton("save", "Save changes", "save", "confirm"));
        actions.appendChild(createButton("cancel", "Cancel editing", "cancel"));
    } else {
        const name = document.createElement("span");
        name.className = "task-name";
        name.textContent = task.name; // textContent keeps user text safe
        body.appendChild(name);

        const meta = document.createElement("div");
        meta.className = "task-meta";

        const priorityChip = document.createElement("span");
        priorityChip.className = "chip chip-priority";
        priorityChip.textContent = task.priority;
        meta.appendChild(priorityChip);

        const due = getDueInfo(task);
        if (due) {
            const dateChip = document.createElement("span");
            dateChip.className = "chip chip-date" + (due.state ? " " + due.state : "");
            dateChip.textContent = due.text;
            meta.appendChild(dateChip);
        }

        body.appendChild(meta);

        actions.appendChild(createButton("edit", "Edit task", "edit"));
        actions.appendChild(createButton("delete", "Delete task", "trash", "danger"));
    }

    li.appendChild(checkbox);
    li.appendChild(body);
    li.appendChild(actions);
    return li;
}

function render() {
    // Stats
    const total = tasks.length;
    const completed = tasks.filter(function (t) {
        return t.completed;
    }).length;
    const pending = total - completed;
    const percent = total === 0 ? 0 : Math.round((completed / total) * 100);

    $("totalTasks").textContent = total;
    $("completedTasks").textContent = completed;
    $("pendingTasks").textContent = pending;

    $("countAll").textContent = total;
    $("countPending").textContent = pending;
    $("countCompleted").textContent = completed;

    // Progress
    let progressText = "No tasks yet";
    if (total > 0 && completed === total) progressText = "All done. Nice work!";
    else if (total > 0) progressText = completed + " of " + total + " done";

    $("progressText").textContent = progressText;
    $("progressPercent").textContent = percent + "%";
    $("progressBar").style.width = percent + "%";
    document.querySelector(".progress-track").setAttribute("aria-valuenow", percent);

    // Filter buttons
    document.querySelectorAll(".filter-btn").forEach(function (btn) {
        btn.setAttribute("aria-pressed", btn.dataset.filter === currentFilter ? "true" : "false");
    });

    // List
    const visible = getVisibleTasks();
    taskList.replaceChildren.apply(taskList, visible.map(buildTaskItem));

    // Empty state
    const isEmpty = visible.length === 0;
    emptyState.hidden = !isEmpty;

    if (isEmpty) {
        if (total === 0) {
            $("emptyTitle").textContent = "No tasks yet";
            $("emptyText").textContent = "Add your first task above to get started.";
        } else if (currentFilter === "pending") {
            $("emptyTitle").textContent = "Nothing pending";
            $("emptyText").textContent = "Every task is done.";
        } else {
            $("emptyTitle").textContent = "Nothing completed yet";
            $("emptyText").textContent = "Tick a task to see it here.";
        }
    }

    // Footer buttons
    $("clearCompleted").disabled = completed === 0;
    $("clearAll").disabled = total === 0;

    // When editing, put the cursor in the edit box
    if (editingId) {
        const editInput = taskList.querySelector('[data-role="edit-input"]');
        if (editInput) {
            editInput.focus();
            editInput.setSelectionRange(editInput.value.length, editInput.value.length);
        }
    }
}

/* ==========================================================
   Message bar with Undo
   ========================================================== */
function showToast(message, canUndo) {
    clearTimeout(toastTimer);

    $("toastText").textContent = message;
    $("toastUndo").hidden = !canUndo;
    toast.hidden = false;

    // Restart the entrance animation
    toast.style.animation = "none";
    void toast.offsetWidth;
    toast.style.animation = "";

    toastTimer = setTimeout(hideToast, canUndo ? 8000 : 4000);
}

function hideToast() {
    toast.hidden = true;
    undoSnapshot = null;
}

function rememberForUndo() {
    undoSnapshot = tasks.map(function (t) {
        return Object.assign({}, t);
    });
}

$("toastUndo").addEventListener("click", function () {
    if (!undoSnapshot) return;
    tasks = undoSnapshot;
    undoSnapshot = null;
    saveTasks();
    render();
    showToast("Restored.");
});

/* ==========================================================
   Actions
   ========================================================== */
function addTask(name, priority, dueDate) {
    tasks.push({
        id: makeId(),
        name: name,
        completed: false,
        priority: priority,
        dueDate: dueDate,
        createdAt: Date.now()
    });
    saveTasks();
    render();
}

function findTask(id) {
    return tasks.find(function (t) {
        return t.id === id;
    });
}

function deleteTask(id) {
    rememberForUndo();
    tasks = tasks.filter(function (t) {
        return t.id !== id;
    });
    if (editingId === id) editingId = null;
    saveTasks();
    render();
    showToast("Task deleted.", true);
}

function saveEdit(id, value) {
    const name = value.trim();

    if (name === "") {
        showToast("A task can't be empty. Type a name or cancel.");
        return;
    }

    const task = findTask(id);
    if (task) task.name = name;

    editingId = null;
    saveTasks();
    render();
}

/* ==========================================================
   Events
   ========================================================== */

// Add task (Enter key works because this is a form)
taskForm.addEventListener("submit", function (event) {
    event.preventDefault();

    const name = taskInput.value.trim();

    if (name === "") {
        formError.hidden = false;
        taskInput.setAttribute("aria-invalid", "true");
        taskInput.focus();
        return;
    }

    formError.hidden = true;
    taskInput.removeAttribute("aria-invalid");

    addTask(name, taskPriority.value, taskDate.value);

    taskInput.value = "";
    taskDate.value = "";
    taskInput.focus();
});

taskInput.addEventListener("input", function () {
    formError.hidden = true;
    taskInput.removeAttribute("aria-invalid");
});

// Task list buttons and checkboxes
taskList.addEventListener("click", function (event) {
    const target = event.target.closest("[data-action]");
    if (!target || target.dataset.action === "toggle") return;

    const li = target.closest(".task");
    const id = li.dataset.id;

    switch (target.dataset.action) {
        case "edit":
            editingId = id;
            render();
            break;
        case "cancel":
            editingId = null;
            render();
            break;
        case "save":
            saveEdit(id, li.querySelector('[data-role="edit-input"]').value);
            break;
        case "delete":
            deleteTask(id);
            break;
    }
});

taskList.addEventListener("change", function (event) {
    if (event.target.dataset.action !== "toggle") return;

    const task = findTask(event.target.closest(".task").dataset.id);
    if (!task) return;

    task.completed = event.target.checked;
    saveTasks();
    render();
});

// Enter saves, Escape cancels while editing
taskList.addEventListener("keydown", function (event) {
    if (event.target.dataset.role !== "edit-input") return;

    const id = event.target.closest(".task").dataset.id;

    if (event.key === "Enter") {
        event.preventDefault();
        saveEdit(id, event.target.value);
    } else if (event.key === "Escape") {
        editingId = null;
        render();
    }
});

// Filters
document.querySelectorAll(".filter-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
        currentFilter = btn.dataset.filter;
        render();
    });
});

// Sorting
$("sortSelect").addEventListener("change", function (event) {
    currentSort = event.target.value;
    render();
});

// Clear completed
$("clearCompleted").addEventListener("click", function () {
    const count = tasks.filter(function (t) {
        return t.completed;
    }).length;
    if (count === 0) return;

    rememberForUndo();
    tasks = tasks.filter(function (t) {
        return !t.completed;
    });
    saveTasks();
    render();
    showToast(count === 1 ? "1 completed task cleared." : count + " completed tasks cleared.", true);
});

// Clear all
$("clearAll").addEventListener("click", function () {
    if (tasks.length === 0) return;

    rememberForUndo();
    tasks = [];
    editingId = null;
    saveTasks();
    render();
    showToast("All tasks cleared.", true);
});

/* ---------- Theme ---------- */
function applyTheme(theme) {
    document.documentElement.dataset.theme = theme;
    const toggle = $("themeToggle");
    toggle.innerHTML = theme === "dark" ? ICONS.sun : ICONS.moon;
    toggle.setAttribute("aria-label", theme === "dark" ? "Switch to light theme" : "Switch to dark theme");
}

$("themeToggle").addEventListener("click", function () {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    applyTheme(next);
    try {
        localStorage.setItem("theme", next);
    } catch (error) {
        /* theme just won't be remembered */
    }
});

/* ---------- Keep things fresh ---------- */

// If tasks change in another tab, update this one
window.addEventListener("storage", function (event) {
    if (event.key === STORAGE_KEY) {
        tasks = loadTasks();
        render();
    }
});

// Refresh "overdue" and "due today" labels when you come back to the tab
document.addEventListener("visibilitychange", function () {
    if (!document.hidden && !editingId) {
        $("todayLabel").textContent = new Date().toLocaleDateString(undefined, {
            weekday: "long",
            day: "numeric",
            month: "long"
        });
        render();
    }
});

/* ---------- Start ---------- */
$("todayLabel").textContent = new Date().toLocaleDateString(undefined, {
    weekday: "long",
    day: "numeric",
    month: "long"
});
applyTheme(document.documentElement.dataset.theme || "light");
render();
