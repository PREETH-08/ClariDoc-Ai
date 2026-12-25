(function () {
  "use strict";

  if (!window.sessionStorage.getItem("claridoc_token")) {
    window.location.replace("../login.html");
    return;
  }

  var tablist = document.querySelector('[role="tablist"][aria-label="Task filters"]') || document.querySelector('[role="tablist"]');
  var taskList = tablist ? tablist.parentElement.querySelector("ul") : document.querySelector("main ul");
  if (!taskList) return;

  var activeTab = "upcoming";
  var pendingTasks = [];
  var doneTasks = [];
  var statusEl = document.getElementById("tasks-status");

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function showStatus(msg, isError) {
    if (!statusEl) {
      statusEl = document.createElement("p");
      statusEl.id = "tasks-status";
      statusEl.setAttribute("role", isError ? "alert" : "status");
      statusEl.className = "font-body text-body-sm";
      taskList.parentElement.insertBefore(statusEl, taskList);
    }
    statusEl.textContent = msg;
    statusEl.classList.toggle("text-error", Boolean(isError));
    statusEl.classList.toggle("text-on-surface-variant", !isError);
    statusEl.hidden = !msg;
  }

  function parseDate(iso) {
    if (!iso) return null;
    var d = new Date(String(iso));
    return isNaN(d.getTime()) ? null : d;
  }

  function formatDue(iso) {
    var d = parseDate(iso);
    if (!d) return "No due date";
    return "Due " + d.toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  }

  function daysLeftInfo(iso, done) {
    if (done) return { text: "Done", cls: "bg-light-pink/70 text-deep-plum" };
    var d = parseDate(iso);
    if (!d) return { text: "No date", cls: "bg-surface-variant text-on-surface-variant" };
    var now = new Date();
    var diff = Math.ceil((d.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (diff < 0) return { text: Math.abs(diff) + " day" + (Math.abs(diff) === 1 ? "" : "s") + " overdue", cls: "bg-error/15 text-error" };
    if (diff === 0) return { text: "Due today", cls: "bg-hot-pink text-deep-plum" };
    if (diff <= 3) return { text: diff + " day" + (diff === 1 ? "" : "s") + " left", cls: "bg-hot-pink text-deep-plum" };
    if (diff <= 7) return { text: diff + " days left", cls: "bg-orchid-pink text-deep-plum" };
    return { text: diff + " days left", cls: "bg-surface-variant text-on-surface-variant" };
  }

  function updateSummary() {
    var now = new Date();
    var weekFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
    var upcomingCount = pendingTasks.filter(function (t) {
      var d = parseDate(t.due_date);
      return d && d <= weekFromNow;
    }).length;
    var summary = document.querySelector('section[aria-label="Deadline summary"]');
    if (!summary) return;
    var nums = summary.querySelectorAll(".tabular-nums");
    if (nums[0]) nums[0].textContent = String(upcomingCount);
    if (nums[1]) nums[1].textContent = String(pendingTasks.length);
    if (nums[2]) nums[2].textContent = String(doneTasks.length);
  }

  function taskCardHtml(task) {
    var id = esc(task.id);
    var title = esc(task.title || "Untitled task");
    var dueLabel = esc(formatDue(task.due_date));
    var badge = daysLeftInfo(task.due_date, task.done);
    var checked = task.done ? " checked" : "";
    var titleCls = task.done ? "font-title text-title-md text-on-surface-variant line-through" : "font-title text-title-md text-deep-plum";

    return (
      '<li data-task-card data-task-id="' + id + '" class="flex items-center justify-between gap-gutter-md rounded-lg border border-outline-variant bg-surface p-gutter-md shadow-[0_2px_10px_rgba(68,14,66,0.04)]">' +
        '<div class="flex items-start gap-gutter-sm min-w-0">' +
          '<input id="task-chk-' + id + '" type="checkbox" data-task-checkbox data-id="' + id + '" aria-label="' + title + '" class="mt-1 h-5 w-5 rounded-sm border-outline text-hot-pink focus:ring-hot-pink"' + checked + '>' +
          '<div class="flex flex-col gap-gutter-xs min-w-0">' +
            '<label for="task-chk-' + id + '" class="' + titleCls + ' cursor-pointer">' + title + "</label>" +
            '<div class="flex flex-wrap items-center gap-gutter-sm">' +
              '<span class="font-body text-body-sm text-on-surface-variant">' + dueLabel + "</span>" +
              (task.remind_at ? '<span class="inline-flex items-center rounded-full bg-light-pink/70 px-gutter-sm py-gutter-xs font-label text-label-sm text-deep-plum">Reminder set</span>' : "") +
            "</div>" +
          "</div>" +
        "</div>" +
        '<div class="flex items-center gap-gutter-sm shrink-0">' +
          '<span class="rounded-full ' + badge.cls + ' px-gutter-md py-gutter-xs font-label text-label-sm tabular-nums whitespace-nowrap">' + esc(badge.text) + "</span>" +
          (!task.done ? (
            '<div class="relative">' +
              '<button type="button" data-reminder-btn aria-expanded="false" aria-label="Set reminder for ' + title + '" class="inline-flex h-8 w-8 items-center justify-center rounded-md text-deep-plum transition-colors duration-state-change hover:bg-light-pink/40">' +
                '<span class="material-symbols-outlined text-[18px]" aria-hidden="true">notifications</span>' +
              "</button>" +
              '<div data-reminder-menu hidden class="absolute right-0 mt-1 z-20 w-40 rounded-md border border-outline-variant bg-surface py-gutter-xs shadow-[0_8px_24px_rgba(68,14,66,0.12)]">' +
                '<button type="button" data-remind-days="1" data-id="' + id + '" class="w-full px-gutter-md py-gutter-xs text-left font-body text-body-sm text-deep-plum hover:bg-light-pink/35">1 day before</button>' +
                '<button type="button" data-remind-days="3" data-id="' + id + '" class="w-full px-gutter-md py-gutter-xs text-left font-body text-body-sm text-deep-plum hover:bg-light-pink/35">3 days before</button>' +
                '<button type="button" data-remind-days="7" data-id="' + id + '" class="w-full px-gutter-md py-gutter-xs text-left font-body text-body-sm text-deep-plum hover:bg-light-pink/35">1 week before</button>' +
              "</div>" +
            "</div>"
          ) : "") +
        "</div>" +
      "</li>"
    );
  }

  function renderList() {
    var items = activeTab === "done"
      ? doneTasks
      : activeTab === "upcoming"
        ? pendingTasks.slice().sort(function (a, b) {
            return String(a.due_date || "9999").localeCompare(String(b.due_date || "9999"));
          })
        : pendingTasks;

    if (!items.length) {
      var emptyMsg = activeTab === "done"
        ? "No completed tasks yet."
        : "No pending tasks yet. Add a task to track an upcoming deadline.";
      taskList.innerHTML =
        '<li class="rounded-lg border border-outline-variant bg-surface p-gutter-lg text-center font-body text-body-md text-on-surface-variant">' +
        esc(emptyMsg) + "</li>";
      return;
    }
    taskList.innerHTML = items.map(taskCardHtml).join("");
  }

  function updateTabStyles() {
    if (!tablist) return;
    tablist.querySelectorAll('[role="tab"]').forEach(function (tab) {
      var key = (tab.getAttribute("data-task-tab") || tab.textContent || "").trim().toLowerCase();
      var selected = key === activeTab;
      tab.setAttribute("aria-selected", String(selected));
      tab.classList.toggle("border-hot-pink", selected);
      tab.classList.toggle("text-deep-plum", selected);
      tab.classList.toggle("border-transparent", !selected);
      tab.classList.toggle("text-on-surface-variant", !selected);
    });
  }

  function loadTasks() {
    if (typeof window.api !== "function") {
      taskList.innerHTML = '<li class="rounded-lg border border-outline-variant bg-surface p-gutter-lg text-center font-body text-body-md text-error">Could not load tasks. Check that the backend is running.</li>';
      return;
    }
    Promise.all([
      window.api("/tasks?status=pending"),
      window.api("/tasks?status=done")
    ])
      .then(function (results) {
        pendingTasks = Array.isArray(results[0]) ? results[0] : [];
        doneTasks = Array.isArray(results[1]) ? results[1] : [];
        updateSummary();
        renderList();
      })
      .catch(function (err) {
        var msg = (err && err.message) || "Could not load tasks. Check that the backend is running.";
        taskList.innerHTML = '<li class="rounded-lg border border-outline-variant bg-surface p-gutter-lg text-center font-body text-body-md text-error">' + esc(msg) + "</li>";
        showStatus(msg, true);
      });
  }

  // Tab switching
  if (tablist) {
    tablist.addEventListener("click", function (e) {
      var tab = e.target.closest('[role="tab"]');
      if (!tab) return;
      var key = (tab.getAttribute("data-task-tab") || tab.textContent || "").trim().toLowerCase();
      if (key.indexOf("done") !== -1) activeTab = "done";
      else if (key.indexOf("pending") !== -1) activeTab = "pending";
      else activeTab = "upcoming";
      updateTabStyles();
      renderList();
    });
  }

  // Checkbox toggle (PATCH /api/tasks/{id} { done })
  taskList.addEventListener("change", function (e) {
    var cb = e.target.closest("[data-task-checkbox]");
    if (!cb) return;
    var id = cb.getAttribute("data-id");
    var done = Boolean(cb.checked);
    cb.disabled = true;
    window.api("/tasks/" + encodeURIComponent(id), {
      method: "PATCH",
      body: { done: done }
    })
      .then(function () {
        showStatus(done ? "Task marked as done." : "Task moved back to pending.", false);
        loadTasks();
      })
      .catch(function (err) {
        cb.checked = !done;
        cb.disabled = false;
        showStatus((err && err.message) || "Could not update task.", true);
      });
  });

  // Reminder menu open/close + selection (PATCH /api/tasks/{id} { remind_at })
  taskList.addEventListener("click", function (e) {
    var btn = e.target.closest("[data-reminder-btn]");
    if (btn) {
      e.stopPropagation();
      var menu = btn.parentElement.querySelector("[data-reminder-menu]");
      var isOpen = menu && !menu.hasAttribute("hidden");
      document.querySelectorAll("[data-reminder-menu]").forEach(function (m) { m.setAttribute("hidden", ""); });
      document.querySelectorAll("[data-reminder-btn]").forEach(function (b) { b.setAttribute("aria-expanded", "false"); });
      if (menu && !isOpen) {
        menu.removeAttribute("hidden");
        btn.setAttribute("aria-expanded", "true");
      }
      return;
    }

    var choice = e.target.closest("[data-remind-days]");
    if (choice) {
      e.stopPropagation();
      var taskId = choice.getAttribute("data-id");
      var daysBefore = Number(choice.getAttribute("data-remind-days"));
      var task = pendingTasks.find(function (t) { return String(t.id) === String(taskId); });
      var base = (task && parseDate(task.due_date)) || new Date(Date.now() + (daysBefore + 1) * 86400000);
      var remind = new Date(base.getTime() - daysBefore * 86400000);
      var remindIso = remind.toISOString().slice(0, 19);
      document.querySelectorAll("[data-reminder-menu]").forEach(function (m) { m.setAttribute("hidden", ""); });
      window.api("/tasks/" + encodeURIComponent(taskId), {
        method: "PATCH",
        body: { remind_at: remindIso }
      })
        .then(function () {
          showStatus("Reminder updated.", false);
          loadTasks();
        })
        .catch(function (err) {
          showStatus((err && err.message) || "Could not set reminder.", true);
        });
    }
  });

  document.addEventListener("click", function () {
    document.querySelectorAll("[data-reminder-menu]").forEach(function (m) { m.setAttribute("hidden", ""); });
    document.querySelectorAll("[data-reminder-btn]").forEach(function (b) { b.setAttribute("aria-expanded", "false"); });
  });

  // Add task button (if present)
  var addButtons = Array.from(document.querySelectorAll("button")).filter(function (b) {
    return /add\s*task/i.test(b.textContent.trim());
  });
  addButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var title = window.prompt("Task title:");
      if (!title || !title.trim()) return;
      var dueInput = window.prompt("Due date (YYYY-MM-DD, optional):", "");
      var dueDate = null;
      if (dueInput && /^\d{4}-\d{2}-\d{2}$/.test(dueInput.trim())) {
        dueDate = dueInput.trim() + "T09:00:00";
      }
      window.api("/tasks", {
        method: "POST",
        body: { title: title.trim(), due_date: dueDate }
      })
        .then(function () {
          showStatus("Task added.", false);
          loadTasks();
        })
        .catch(function (err) {
          showStatus((err && err.message) || "Could not add task.", true);
        });
    });
  });

  window.addEventListener("claridoc:unauthorized", function () {
    window.location.replace("../login.html");
  });

  updateTabStyles();
  loadTasks();
})();
