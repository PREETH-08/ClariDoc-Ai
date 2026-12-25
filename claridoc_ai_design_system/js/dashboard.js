(function () {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const $$ = (selector, root = document) => Array.from(root.querySelectorAll(selector));
  const esc = (value) => String(value == null ? "" : value).replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const safeUrl = (value) => { try { const url = new URL(value); return ["http:", "https:"].includes(url.protocol) ? esc(url.href) : ""; } catch (_) { return ""; } };
  const dateText = (value) => value ? new Date(value).toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" }) : "No date";
  const localInput = (value) => value ? String(value).slice(0, 16) : "";
  const state = { documents: [], tasks: [], opportunities: [], bookmarks: new Set(), notifiedReminders: new Set(), me: null, reminderTimer: null };

  const style = document.createElement("style");
  style.textContent = `
    .cd-overlay{position:fixed;inset:0;z-index:1000;background:rgba(31,14,34,.52);display:flex;align-items:center;justify-content:center;padding:16px}
    .cd-panel{background:#fff;color:#351337;border:1px solid #ead8e7;border-radius:16px;width:min(760px,100%);max-height:min(88vh,900px);overflow:auto;padding:22px;box-shadow:0 24px 80px rgba(36,12,39,.28)}
    .cd-panel h2{font-size:1.35rem;font-weight:700;margin:0}.cd-panel h3{font-size:1rem;font-weight:700;margin:18px 0 8px}
    .cd-top{display:flex;align-items:center;justify-content:space-between;gap:16px;margin-bottom:16px}.cd-stack{display:grid;gap:12px}.cd-row{display:flex;align-items:center;justify-content:space-between;gap:12px}
    .cd-field{display:grid;gap:5px}.cd-field label{font-size:.9rem;font-weight:600}.cd-field input,.cd-field select,.cd-field textarea{width:100%;border:1px solid #d9cbd9;border-radius:8px;padding:10px;background:#fff;color:#351337}.cd-field textarea{min-height:100px;resize:vertical}
    .cd-button{border:1px solid #d9cbd9;border-radius:8px;background:#fff;color:#351337;padding:8px 12px;font-weight:600;cursor:pointer}.cd-primary{background:#440e42;color:#fff;border-color:#440e42}.cd-danger{color:#a12256}.cd-card{border:1px solid #ead8e7;border-radius:12px;padding:14px;background:#fff}.cd-muted{color:#716675}.cd-actions{display:flex;flex-wrap:wrap;gap:8px;margin-top:10px}.cd-status{min-height:1.3em;color:#6d416e}.cd-empty{padding:18px;border:1px dashed #cdb8ca;border-radius:10px;color:#716675;text-align:center}.cd-chat{display:grid;gap:8px;max-height:42vh;overflow:auto;margin:12px 0}.cd-message{padding:10px 12px;border-radius:10px;white-space:pre-wrap;overflow-wrap:anywhere}.cd-user{background:#f7e8f2;margin-left:10%}.cd-assistant{background:#f5f2f5;margin-right:10%}.cd-toast{position:fixed;right:16px;bottom:16px;z-index:1200;max-width:min(420px,calc(100vw - 32px));background:#351337;color:#fff;padding:12px 16px;border-radius:10px;box-shadow:0 8px 30px #0003}.cd-toast[data-error=true]{background:#922c54}.cd-progress{height:8px;background:#eee;border-radius:8px;overflow:hidden}.cd-progress>i{display:block;height:100%;width:0;background:#e067b9;transition:width .2s}.cd-check{display:flex;gap:8px;align-items:flex-start}.cd-field-error{color:#a12256;font-size:.9rem}
    @media(max-width:600px){.cd-overlay{align-items:flex-end;padding:0}.cd-panel{width:100%;max-height:92vh;border-radius:16px 16px 0 0;padding:18px}.cd-row{align-items:flex-start}}
    @media print{body>*:not(.cd-overlay){display:none!important}.cd-overlay{position:static;background:#fff;padding:0}.cd-panel{box-shadow:none;border:0;max-height:none;overflow:visible;width:100%}.cd-no-print{display:none!important}}
  `;
  document.head.appendChild(style);

  const overlay = document.createElement("div");
  overlay.className = "cd-overlay";
  overlay.hidden = true;
  overlay.innerHTML = '<section class="cd-panel" role="dialog" aria-modal="true" aria-labelledby="cd-title"><div class="cd-top"><h2 id="cd-title"></h2><button type="button" class="cd-button" data-action="close" aria-label="Close">Close</button></div><div id="cd-content"></div></section>';
  document.body.appendChild(overlay);
  const toastRoot = document.createElement("div");
  document.body.appendChild(toastRoot);

  function toast(message, error = false) {
    const node = document.createElement("div");
    node.className = "cd-toast";
    node.dataset.error = String(error);
    node.setAttribute("role", error ? "alert" : "status");
    node.textContent = message;
    toastRoot.replaceChildren(node);
    setTimeout(() => { if (node.isConnected) node.remove(); }, 5000);
  }
  function show(title, html) {
    $("#cd-title", overlay).textContent = title;
    $("#cd-content", overlay).innerHTML = html;
    overlay.hidden = false;
    $("[data-action=close]", overlay).focus();
  }
  function close() { overlay.hidden = true; $("#cd-content", overlay).replaceChildren(); }
  function busy(form, value, label) {
    const button = $("button[type=submit]", form);
    if (button) { button.disabled = value; button.dataset.originalLabel ||= button.textContent; button.textContent = value ? label || "Working…" : button.dataset.originalLabel; }
  }
  async function run(action) {
    try { return await action(); }
    catch (error) { toast(error.message || "Something went wrong.", true); throw error; }
  }
  function formField(label, name, type = "text", value = "", extra = "") {
    return `<div class="cd-field"><label for="cd-${esc(name)}">${esc(label)}</label><input id="cd-${esc(name)}" name="${esc(name)}" type="${esc(type)}" value="${esc(value)}" ${extra} /></div>`;
  }
  function selectField(label, name, options) {
    return `<div class="cd-field"><label for="cd-${esc(name)}">${esc(label)}</label><select id="cd-${esc(name)}" name="${esc(name)}">${options.map((o) => `<option value="${esc(o.value)}">${esc(o.label)}</option>`).join("")}</select></div>`;
  }
  function setStatus(form, message, error = false) {
    const status = $(".cd-status", form);
    if (status) { status.textContent = message; status.classList.toggle("cd-field-error", error); }
  }

  function findDashboardCard(title) {
    return $$('article').find((card) => $("h2", card)?.textContent.trim().toLowerCase() === title.toLowerCase());
  }
  function renderHome(errors = {}) {
    const docsCard = findDashboardCard("Recent Documents");
    if (docsCard) {
      const header = $("header", docsCard);
      Array.from(docsCard.children).forEach((child) => { if (child !== header) child.remove(); });
      const list = document.createElement("div");
      list.className = "cd-stack";
      if (errors.documents) list.innerHTML = `<div class="cd-empty cd-field-error">${esc(errors.documents)}</div>`;
      else if (!state.documents.length) list.innerHTML = '<div class="cd-empty">No documents yet. Upload a PDF, JPG or PNG to get started.</div>';
      else list.innerHTML = state.documents.slice(0, 4).map((doc) => `<button type="button" class="cd-row cd-card" data-action="document" data-id="${doc.id}" style="text-align:left;width:100%;cursor:pointer"><span><strong>${esc(doc.filename)}</strong><br><small class="cd-muted">${esc(doc.doc_type || doc.mime_type || "Document")} · ${esc(dateText(doc.created_at))}</small></span><span aria-hidden="true">›</span></button>`).join("");
      docsCard.appendChild(list);
    }
    const tasksCard = findDashboardCard("Upcoming Deadlines");
    if (tasksCard) {
      const header = $("header", tasksCard);
      Array.from(tasksCard.children).forEach((child) => { if (child !== header) child.remove(); });
      const list = document.createElement("div");
      list.className = "cd-stack";
      const active = state.tasks.filter((task) => !task.done && task.due_date).sort((a, b) => a.due_date.localeCompare(b.due_date)).slice(0, 4);
      if (errors.tasks) list.innerHTML = `<div class="cd-empty cd-field-error">${esc(errors.tasks)}</div>`;
      else if (!active.length) list.innerHTML = '<div class="cd-empty">No upcoming deadlines. Add a task to keep track of an important date.</div>';
      else list.innerHTML = active.map((task) => `<div class="cd-row cd-card"><span>${esc(task.title)}</span><small>${esc(dateText(task.due_date))}</small></div>`).join("");
      tasksCard.appendChild(list);
    }
    let stats = $("#cd-dashboard-stats");
    if (!stats) {
      const main = $("main");
      const intro = main && $("h1", main)?.closest("header");
      if (intro) { stats = document.createElement("div"); stats.id = "cd-dashboard-stats"; stats.className = "grid grid-cols-2 md:grid-cols-4 gap-3"; intro.insertAdjacentElement("afterend", stats); }
    }
    if (stats) stats.innerHTML = `<div class="cd-card"><small class="cd-muted">Documents</small><strong style="display:block;font-size:1.4rem">${state.documents.length}</strong></div><div class="cd-card"><small class="cd-muted">Open tasks</small><strong style="display:block;font-size:1.4rem">${state.tasks.filter((t) => !t.done).length}</strong></div><div class="cd-card"><small class="cd-muted">Overdue</small><strong style="display:block;font-size:1.4rem">${state.tasks.filter((t) => !t.done && t.due_date && new Date(t.due_date) < new Date()).length}</strong></div><div class="cd-card"><small class="cd-muted">Opportunities</small><strong style="display:block;font-size:1.4rem">${state.opportunities.length}</strong></div>`;
  }

  async function refresh() {
    const results = await Promise.allSettled([api("/documents"), api("/tasks?status=pending"), api("/opportunities/recommended")]);
    state.documents = results[0].status === "fulfilled" ? results[0].value : [];
    state.tasks = results[1].status === "fulfilled" ? results[1].value : [];
    state.opportunities = results[2].status === "fulfilled" ? results[2].value : [];
    const errors = {
      documents: results[0].status === "rejected" ? (results[0].reason?.message || "Could not load recent documents.") : "",
      tasks: results[1].status === "rejected" ? (results[1].reason?.message || "Could not load upcoming deadlines.") : "",
    };
    renderHome(errors);
    const failures = results.filter((result) => result.status === "rejected");
    if (failures.length) toast(failures.map((result) => result.reason?.message || "A dashboard request failed.").join(" "), true);
  }

  function documentList() {
    const rows = state.documents.map((doc) => `<article class="cd-card"><div class="cd-row"><span><strong>${esc(doc.filename)}</strong><br><small class="cd-muted">${esc(doc.doc_type || doc.mime_type || "Document")} · ${esc(dateText(doc.created_at))}</small></span></div><div class="cd-actions"><button class="cd-button" data-action="document" data-id="${doc.id}">View</button><button class="cd-button" data-action="download" data-id="${doc.id}">Download</button><button class="cd-button" data-action="edit-document" data-id="${doc.id}">Rename / folder</button><button class="cd-button cd-danger" data-action="delete-document" data-id="${doc.id}">Delete</button></div></article>`).join("");
    return `<div class="cd-stack"><div class="cd-row"><span class="cd-muted">Your uploaded documents</span><button class="cd-button cd-primary" data-action="upload-picker">Upload document</button></div>${rows || '<div class="cd-empty">No documents yet. Upload a document to begin.</div>'}</div>`;
  }
  async function openDocuments() {
    show("My documents", '<p class="cd-muted">Loading your documents…</p>');
    try { state.documents = await api("/documents"); $("#cd-content").innerHTML = documentList(); }
    catch (error) { $("#cd-content").innerHTML = `<p class="cd-field-error">${esc(error.message)}</p>`; }
  }

  async function openDocument(id) {
    show("Document details", '<p class="cd-muted">Loading document…</p>');
    try {
      const doc = await api(`/documents/${id}`);
      const analysis = doc.analysis || {};
      const points = (analysis.key_points || []).map((p) => `<li>${esc(p)}</li>`).join("");
      const reqs = (analysis.requirements || []).map((p) => `<li>${esc(p)}</li>`).join("");
      const deadlines = (analysis.deadlines || []).map((d) => `<li>${esc(d.title)}${d.date ? ` — ${esc(d.date)}` : ""}</li>`).join("");
      $("#cd-content").innerHTML = `<p class="cd-muted">${esc(doc.doc_type || "Document")} · ${esc(dateText(doc.created_at))}</p><div class="cd-actions"><button class="cd-button" data-action="download" data-id="${id}">Download original</button><button class="cd-button" data-action="chat-document" data-id="${id}">Ask Clari AI</button><button class="cd-button" data-action="translate-document" data-id="${id}">Translate</button><button class="cd-button" data-action="form-document" data-id="${id}">Suggest form values</button><button class="cd-button" data-action="checklist" data-id="${id}">Create preparation tasks</button></div><h3>Plain language summary</h3><p>${esc(analysis.summary || "No AI summary is available for this document. Check that Groq is configured, then upload again if you want automatic analysis.")}</p>${points ? `<h3>Key points</h3><ul>${points}</ul>` : ""}${reqs ? `<h3>Requirements</h3><ul>${reqs}</ul>` : ""}${deadlines ? `<h3>Detected deadlines</h3><ul>${deadlines}</ul>` : ""}<h3>Extracted text</h3><pre style="white-space:pre-wrap;max-height:32vh;overflow:auto;background:#f7f4f7;padding:12px;border-radius:8px">${esc(doc.text || "No text was extracted.")}</pre>`;
    } catch (error) { $("#cd-content").innerHTML = `<p class="cd-field-error">${esc(error.message)}</p>`; }
  }

  function openChat(documentId = null) {
    show("Clari AI assistant", `<p class="cd-muted">Answers are generated from the selected document when one is chosen. The backend will report clearly if AI is not configured.</p><div id="cd-chat-log" class="cd-chat"></div><form data-form="chat" data-document-id="${documentId || ""}" class="cd-stack"><div class="cd-field"><label for="cd-question">Your question</label><textarea id="cd-question" name="question" required maxlength="2000" placeholder="Ask a question about your document…"></textarea></div><div class="cd-row"><span class="cd-status" aria-live="polite"></span><button class="cd-button cd-primary" type="submit">Send</button></div></form>`);
    const log = $("#cd-chat-log");
    {
      const historyPath = documentId ? `/ai/chat/history?document_id=${encodeURIComponent(documentId)}` : "/ai/chat/history";
      api(historyPath).then((history) => {
        log.innerHTML = history.map((m) => `<div class="cd-message ${m.role === "user" ? "cd-user" : "cd-assistant"}">${esc(m.content)}</div>`).join("");
        log.scrollTop = log.scrollHeight;
      }).catch((error) => setStatus($("form[data-form=chat]"), error.message, true));
    }
  }

  function openTranslate(documentId = null) {
    show("Translate and simplify", `<p class="cd-muted">The current backend supports Tamil and English output. Choose a document or paste text below.</p><form data-form="translate" data-document-id="${documentId || ""}" class="cd-stack">${documentId ? `<p>Source document: <strong>${esc(state.documents.find((d) => d.id === Number(documentId))?.filename || "Selected document")}</strong></p>` : '<div class="cd-field"><label for="cd-translate-text">Text to translate</label><textarea id="cd-translate-text" name="text" required></textarea></div>'}${selectField("Translate into", "target", [{ value: "ta", label: "Tamil" }, { value: "en", label: "English" }])}<label class="cd-check"><input type="checkbox" name="simplify" /> Simplify the language</label><div class="cd-row"><span class="cd-status" aria-live="polite"></span><button class="cd-button cd-primary" type="submit">Translate</button></div><div id="cd-translation-result"></div></form>`);
  }

  async function openFormFiller(documentId) {
    show("Smart form suggestions", '<p class="cd-muted">Finding values from your profile and other uploaded documents…</p>');
    try {
      const result = await api("/ai/form-fill", { method: "POST", body: { document_id: Number(documentId) } });
      const fields = result.fields || [];
      $("#cd-content").innerHTML = `<p class="cd-muted">Review and edit each suggestion. Values are never guessed. Use Print to save a copy from your browser; the backend does not currently create a filled PDF.</p><form data-form="form-review" class="cd-stack">${fields.length ? fields.map((f, i) => `<div class="cd-field"><label for="cd-field-${i}">${esc(f.label)}</label><input id="cd-field-${i}" name="field-${i}" value="${esc(f.suggested_value || "")}" placeholder="No matching profile value" data-label="${esc(f.label)}"/><small class="cd-muted">Source: ${esc(f.source || "No source found")}</small></div>`).join("") : '<div class="cd-empty">No fields were returned for this document.</div>'}<div class="cd-actions cd-no-print"><button class="cd-button" type="button" data-action="print-form">Print / save as PDF</button><button class="cd-button cd-primary" type="button" data-action="copy-form">Copy suggestions</button></div><div id="cd-form-print"></div></form>`;
    } catch (error) { $("#cd-content").innerHTML = `<p class="cd-field-error">${esc(error.message)}</p>`; }
  }

  function openCompare() {
    const opts = state.documents.map((doc) => ({ value: doc.id, label: doc.filename }));
    if (opts.length < 2) { show("Compare documents", '<div class="cd-empty">Upload at least two documents before comparing them.</div>'); return; }
    show("Compare documents", `<p class="cd-muted">Choose two documents to compare their extracted text.</p><form data-form="compare" class="cd-stack">${selectField("First document", "doc_a_id", opts)}${selectField("Second document", "doc_b_id", opts)}<div class="cd-row"><span class="cd-status" aria-live="polite"></span><button class="cd-button cd-primary" type="submit">Compare</button></div><div id="cd-compare-result"></div></form>`);
  }

  async function openTasks() {
    show("Tasks and deadlines", '<p class="cd-muted">Loading tasks…</p>');
    try {
      const [pending, done] = await Promise.all([api("/tasks?status=pending"), api("/tasks?status=done")]);
      state.tasks = pending;
      const all = [...pending, ...done];
      const rows = all.map((task) => `<article class="cd-card"><div class="cd-row"><span><strong>${esc(task.title)}</strong><br><small class="cd-muted">${task.done ? "Completed" : task.due_date && new Date(task.due_date) < new Date() ? "Overdue" : "Open"} · ${esc(dateText(task.due_date))}${task.remind_at ? ` · Reminder ${esc(dateText(task.remind_at))}` : ""}</small></span><label class="cd-check"><input type="checkbox" data-action="toggle-task" data-id="${task.id}" ${task.done ? "checked" : ""} aria-label="Mark ${esc(task.title)} complete" /></label></div><div class="cd-actions"><button class="cd-button" data-action="edit-task" data-id="${task.id}">Edit</button><button class="cd-button cd-danger" data-action="delete-task" data-id="${task.id}">Delete</button></div></article>`).join("");
      $("#cd-content").innerHTML = `<form data-form="task" class="cd-stack cd-card"><h3 style="margin:0">Add a task</h3>${formField("Title", "title", "text", "", "required maxlength=200")}${formField("Due date", "due_date", "datetime-local")}${formField("Reminder time", "remind_at", "datetime-local")}<div class="cd-row"><span class="cd-status" aria-live="polite"></span><button class="cd-button cd-primary" type="submit">Create task</button></div></form><h3>All tasks</h3><div class="cd-stack">${rows || '<div class="cd-empty">No tasks yet. Add a deadline above or create tasks from document requirements.</div>'}</div>`;
    } catch (error) { $("#cd-content").innerHTML = `<p class="cd-field-error">${esc(error.message)}</p>`; }
  }

  async function openTaskEdit(id) {
    const [pending, done] = await Promise.all([api("/tasks?status=pending"), api("/tasks?status=done")]);
    const task = [...pending, ...done].find((item) => item.id === Number(id));
    if (!task) throw new Error("Task not found. Refresh and try again.");
    show("Edit task", `<form data-form="task-edit" data-id="${task.id}" class="cd-stack">${formField("Title", "title", "text", task.title, "required maxlength=200")}${formField("Due date", "due_date", "datetime-local", localInput(task.due_date))}${formField("Reminder time", "remind_at", "datetime-local", localInput(task.remind_at))}<label class="cd-check"><input name="done" type="checkbox" ${task.done ? "checked" : ""}/> Completed</label><div class="cd-row"><span class="cd-status" aria-live="polite"></span><button class="cd-button cd-primary" type="submit">Save task</button></div></form>`);
  }

  async function openOpportunities(mode = "recommended") {
    show("Opportunity finder", '<p class="cd-muted">Loading opportunities…</p>');
    try {
      const [items, bookmarked] = await Promise.all([api(mode === "recommended" ? "/opportunities/recommended" : mode === "bookmarks" ? "/opportunities/bookmarks" : "/opportunities"), api("/opportunities/bookmarks")]);
      state.opportunities = items;
      state.bookmarks = new Set(bookmarked.map((item) => item.id));
      const cards = items.map((item) => `<article class="cd-card"><div class="cd-row"><strong>${esc(item.title)}</strong><button class="cd-button" data-action="bookmark" data-id="${item.id}">${state.bookmarks.has(item.id) ? "Remove bookmark" : "Bookmark"}</button></div><p class="cd-muted">${esc(item.kind || "Opportunity")} · ${esc(item.organization || "Organization not listed")}${item.deadline ? ` · Deadline ${esc(dateText(item.deadline))}` : ""}</p>${/^SAMPLE\s*:/i.test(item.title) ? '<p class="cd-field-error">Example record seeded for development. This is not a verified live opportunity.</p>' : ""}<p>${esc(item.eligibility || "Eligibility details not provided.")}</p><p><strong>Documents:</strong> ${esc(item.required_documents || "Not listed")}</p>${safeUrl(item.link) ? `<a class="cd-button" href="${safeUrl(item.link)}" target="_blank" rel="noopener noreferrer">Open application link</a>` : ""}</article>`).join("");
      $("#cd-content").innerHTML = `<div class="cd-actions"><button class="cd-button ${mode === "recommended" ? "cd-primary" : ""}" data-action="opportunities-recommended">Recommended</button><button class="cd-button ${mode === "all" ? "cd-primary" : ""}" data-action="opportunities-all">All opportunities</button><button class="cd-button ${mode === "bookmarks" ? "cd-primary" : ""}" data-action="opportunities-bookmarks">My bookmarks</button></div><p class="cd-muted">Records explicitly marked SAMPLE are development examples, not verified listings.</p><div class="cd-stack">${cards || '<div class="cd-empty">No opportunities are currently available.</div>'}</div>`;
    } catch (error) { $("#cd-content").innerHTML = `<p class="cd-field-error">${esc(error.message)}</p>`; }
  }

  function openTools() {
    show("PDF and image tools", `<p class="cd-muted">Choose documents already uploaded to your account. Results are saved as new documents and can be downloaded.</p><div class="cd-actions"><button class="cd-button cd-primary" data-action="tool-mode" data-mode="merge">Merge PDFs</button><button class="cd-button" data-action="tool-mode" data-mode="split">Split PDF</button><button class="cd-button" data-action="tool-mode" data-mode="compress">Compress PDF</button><button class="cd-button" data-action="tool-mode" data-mode="image">Images to PDF</button></div><div id="cd-tool-form" class="cd-stack" style="margin-top:16px"></div>`);
    toolForm("merge");
  }
  function toolForm(mode) {
    const target = $("#cd-tool-form");
    if (!target) return;
    const pdfs = state.documents.filter((doc) => doc.mime_type === "application/pdf");
    const images = state.documents.filter((doc) => ["image/jpeg", "image/png"].includes(doc.mime_type));
    if (mode === "merge" || mode === "image") {
      const list = mode === "merge" ? pdfs : images;
      target.innerHTML = `<form data-form="tool-many" data-mode="${mode}" class="cd-stack"><p>${mode === "merge" ? "Select at least two PDFs in merge order." : "Select one or more uploaded JPG or PNG images."}</p>${list.map((d) => `<label class="cd-check"><input type="checkbox" name="document_ids" value="${d.id}"/> ${esc(d.filename)}</label>`).join("") || '<div class="cd-empty">No matching uploaded files found.</div>'}<div class="cd-row"><span class="cd-status" aria-live="polite"></span><button class="cd-button cd-primary" type="submit">${mode === "merge" ? "Merge PDFs" : "Create PDF"}</button></div></form>`;
    } else if (mode === "split") {
      target.innerHTML = `<form data-form="tool-split" class="cd-stack">${selectField("PDF document", "document_id", pdfs.map((d) => ({ value: d.id, label: d.filename })))}${formField("First page (inclusive)", "page_from", "number", "1", "min=1 required")}${formField("Last page (inclusive)", "page_to", "number", "1", "min=1 required")}<div class="cd-row"><span class="cd-status" aria-live="polite"></span><button class="cd-button cd-primary" type="submit">Split PDF</button></div></form>`;
    } else {
      target.innerHTML = `<form data-form="tool-compress" class="cd-stack">${selectField("PDF document", "document_id", pdfs.map((d) => ({ value: d.id, label: d.filename })))}<p class="cd-muted">The current backend applies lossless structure cleanup. It does not recompress embedded images.</p><div class="cd-row"><span class="cd-status" aria-live="polite"></span><button class="cd-button cd-primary" type="submit">Compress PDF</button></div></form>`;
    }
  }

  function selectedValues(form, name) { return $$(`input[name="${name}"]:checked`, form).map((input) => Number(input.value)); }
  function filePicker() { const input = $("#doc-file-input") || $("#m-doc-file-input"); if (input) input.click(); else toast("Upload picker not found on this page.", true); }
  async function uploadFile(file) {
    if (!file) return;
    const input = $("#doc-file-input") || $("#m-doc-file-input");
    if (input) input.value = "";
    const status = $("#upload-status") || $("#m-upload-status");
    const setUploadStatus = (message, error = false) => {
      if (!status) return;
      status.textContent = message;
      status.hidden = false;
      status.setAttribute("role", error ? "alert" : "status");
    };
    const mimeByExtension = { pdf: "application/pdf", jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png" };
    const inferredMime = mimeByExtension[(file.name.split(".").pop() || "").toLowerCase()];
    if (!inferredMime || (file.type && !["application/pdf", "image/jpeg", "image/png"].includes(file.type))) { setUploadStatus("Choose a PDF, JPG or PNG file.", true); toast("Choose a PDF, JPG or PNG file.", true); return; }
    if (file.size > 10 * 1024 * 1024) { setUploadStatus("The file is larger than the 10 MB upload limit.", true); toast("The file is larger than the 10 MB upload limit.", true); return; }
    const placeholder = $("#upload-placeholder") || $("#m-upload-placeholder");
    setUploadStatus(`Uploading ${file.name}...`);
    if (placeholder) placeholder.textContent = `Uploading ${file.name}… 0%`;
    try {
      const normalizedFile = file.type === inferredMime ? file : new File([file], file.name, { type: inferredMime });
      const form = new FormData(); form.append("file", normalizedFile, file.name);
      const doc = await api.upload("/documents/upload", form, (progress) => { if (placeholder) placeholder.textContent = `Uploading ${file.name}… ${progress}%`; });
      if (placeholder) placeholder.textContent = `${file.name} uploaded`;
      setUploadStatus(`${file.name} uploaded successfully.`);
      toast("Document uploaded and saved.");
      await refresh();
      await openDocument(doc.id);
    } catch (error) { if (placeholder) placeholder.textContent = error.message; setUploadStatus(error.message, true); toast(error.message, true); }
  }

  function bindUpload() {
    const input = $("#doc-file-input") || $("#m-doc-file-input");
    const dropzone = $("#upload-dropzone") || $("#m-upload-dropzone");
    const button = $("#upload-btn") || $("section[aria-label='Document upload'] button[type='button']");
    if (button) button.addEventListener("click", (event) => { event.stopPropagation(); filePicker(); });
    if (dropzone) {
      dropzone.addEventListener("click", () => filePicker());
      dropzone.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); filePicker(); } });
      dropzone.addEventListener("dragover", (event) => { event.preventDefault(); dropzone.classList.add("border-dashed", "border-2", "border-deep-plum"); });
      dropzone.addEventListener("dragleave", () => dropzone.classList.remove("border-dashed", "border-2", "border-deep-plum"));
      dropzone.addEventListener("drop", (event) => { event.preventDefault(); dropzone.classList.remove("border-dashed", "border-2", "border-deep-plum"); uploadFile(event.dataTransfer?.files?.[0]); });
    }
    if (input) input.addEventListener("change", () => uploadFile(input.files?.[0]));
    $$('[data-trigger-upload="true"]').forEach((button) => button.addEventListener("click", filePicker));
  }

  async function checkReminders() {
    try {
      const reminders = await api("/tasks/reminders/due");
      const unseen = reminders.filter((reminder) => !state.notifiedReminders.has(reminder.id));
      unseen.forEach((reminder) => state.notifiedReminders.add(reminder.id));
      if (unseen.length) toast(`Reminder: ${unseen.map((r) => r.title).join(", ")}`);
    } catch (_) { /* Dashboard remains usable if reminder polling is temporarily unavailable. */ }
  }

  function wireNavigation() {
    $$('button[aria-label^="Account profile"]').forEach((button) => button.addEventListener("click", () => show("Account", `<p>${esc(state.me?.full_name || "Signed in")}</p><p class="cd-muted">${esc(state.me?.email || "")}</p><div class="cd-actions"><button class="cd-button cd-primary" data-action="logout">Log out</button></div>`)));
    $$('button[aria-label="Toggle sidebar"]').forEach((button) => button.addEventListener("click", () => {
      const sidebar = button.closest("aside");
      if (!sidebar) return;
      const collapsed = sidebar.dataset.collapsed !== "true";
      sidebar.dataset.collapsed = String(collapsed);
      sidebar.style.width = collapsed ? "4rem" : "6rem";
      sidebar.querySelectorAll("nav span").forEach((label) => { label.hidden = collapsed; });
    }));
    $$('button[aria-label="Notifications"]').forEach((button) => {
      button.addEventListener("click", () => {
        const isMobile = /home-mobile/i.test(window.location.pathname);
        window.location.href = isMobile ? "../deadlines_mobile/code.html" : "../deadlines_desktop/code.html";
      });
    });
    const quickLabels = { "compare documents": "open-compare", "pdf converter": "open-tools", "merge pdf": "tool-merge", "compress pdf": "tool-compress", "image to pdf": "tool-image", "extract text": "open-documents" };
    $$('section[aria-label="Quick actions"] button').forEach((button) => {
      const action = quickLabels[button.textContent.trim().toLowerCase()];
      if (action) button.addEventListener("click", () => dispatchAction(action));
    });
  }

  function dispatchAction(action, id) {
    if (action === "close") close();
    else if (action === "logout") { api.setToken(null); window.location.href = "../login.html"; }
    else if (action === "open-documents") openDocuments();
    else if (action === "open-compare") openCompare();
    else if (action === "open-tools") openTools();
    else if (action === "open-opportunities") openOpportunities();
    else if (action === "tool-merge") { openTools(); setTimeout(() => toolForm("merge")); }
    else if (action === "tool-compress") { openTools(); setTimeout(() => toolForm("compress")); }
    else if (action === "tool-image") { openTools(); setTimeout(() => toolForm("image")); }
    else if (action === "upload-picker") filePicker();
    else if (action === "document") openDocument(id);
    else if (action === "download") { const doc = state.documents.find((d) => d.id === Number(id)); run(() => api.download(`/documents/${id}/file`, doc?.filename)); }
    else if (action === "edit-document") editDocument(id);
    else if (action === "delete-document") deleteDocument(id);
    else if (action === "chat-document") openChat(id);
    else if (action === "translate-document") openTranslate(id);
    else if (action === "form-document") openFormFiller(id);
    else if (action === "compare") openCompare();
    else if (action === "open-tasks") openTasks();
    else if (action === "edit-task") run(() => openTaskEdit(id));
    else if (action === "delete-task") deleteTask(id);
    else if (action === "bookmark") toggleBookmark(id);
    else if (action === "opportunities-recommended") openOpportunities("recommended");
    else if (action === "opportunities-all") openOpportunities("all");
    else if (action === "opportunities-bookmarks") openOpportunities("bookmarks");
    else if (action === "tool-mode") toolForm($("#cd-tool-form") ? arguments[1] : "merge");
    else if (action === "print-form") window.print();
    else if (action === "copy-form") copyForm();
    else if (action === "checklist") createChecklist(id);
  }

  async function editDocument(id) {
    const doc = state.documents.find((d) => d.id === Number(id));
    if (!doc) return;
    show("Update document", `<form data-form="document-edit" data-id="${doc.id}" class="cd-stack">${formField("File name", "filename", "text", doc.filename, "required maxlength=255")}${formField("Folder", "folder", "text", doc.folder || "Unsorted", "maxlength=100")}<div class="cd-row"><span class="cd-status" aria-live="polite"></span><button class="cd-button cd-primary" type="submit">Save</button></div></form>`);
  }
  async function deleteDocument(id) {
    const doc = state.documents.find((d) => d.id === Number(id));
    if (!doc || !window.confirm(`Delete “${doc.filename}” and its uploaded file? This cannot be undone.`)) return;
    await run(async () => { await api(`/documents/${id}`, { method: "DELETE" }); toast("Document deleted."); await refresh(); openDocuments(); });
  }
  async function createChecklist(id) {
    await run(async () => { const created = await api(`/tasks/checklist/${id}`, { method: "POST" }); toast(`${created.length} preparation task(s) created.`); await refresh(); openTasks(); });
  }
  async function deleteTask(id) {
    if (!window.confirm("Delete this task?")) return;
    await run(async () => { await api(`/tasks/${id}`, { method: "DELETE" }); toast("Task deleted."); await refresh(); openTasks(); });
  }
  async function toggleBookmark(id) {
    await run(async () => { const exists = state.bookmarks.has(Number(id)); await api(`/opportunities/${id}/bookmark`, { method: exists ? "DELETE" : "POST" }); toast(exists ? "Bookmark removed." : "Opportunity bookmarked."); await openOpportunities(); });
  }
  async function copyForm() {
    const values = $$('[data-label]', $("#cd-content")).map((input) => `${input.dataset.label}: ${input.value}`).join("\n");
    try { await navigator.clipboard.writeText(values); toast("Suggestions copied."); }
    catch (_) { toast("Clipboard access is unavailable in this browser.", true); }
  }

  overlay.addEventListener("click", (event) => {
    if (event.target === overlay) close();
    const button = event.target.closest("[data-action]");
    if (!button) return;
    const action = button.dataset.action;
    if (action === "tool-mode") { toolForm(button.dataset.mode); return; }
    dispatchAction(action, button.dataset.id);
  });
  overlay.addEventListener("change", async (event) => {
    const input = event.target;
    if (input.matches('[data-action="toggle-task"]')) {
      await run(async () => { await api(`/tasks/${input.dataset.id}`, { method: "PATCH", body: { done: input.checked } }); toast(input.checked ? "Task completed." : "Task reopened."); await refresh(); openTasks(); });
    }
  });
  overlay.addEventListener("submit", async (event) => {
    const form = event.target.closest("form[data-form]");
    if (!form) return;
    event.preventDefault();
    const data = new FormData(form);
    const val = (name) => String(data.get(name) || "").trim();
    busy(form, true);
    try {
      switch (form.dataset.form) {
        case "chat": {
          const log = $("#cd-chat-log");
          const question = val("question");
          if (!question) throw new Error("Enter a question first.");
          log.insertAdjacentHTML("beforeend", `<div class="cd-message cd-user">${esc(question)}</div><div class="cd-message cd-assistant">Thinking…</div>`);
          form.reset();
          const answer = await api("/ai/chat", { method: "POST", body: { question, document_id: form.dataset.documentId ? Number(form.dataset.documentId) : null } });
          const waiting = $$(".cd-message", log).at(-1); if (waiting) waiting.textContent = answer.answer;
          log.scrollTop = log.scrollHeight;
          break;
        }
        case "translate": {
          setStatus(form, "Translating…");
          const body = { target: val("target"), simplify: data.has("simplify") };
          if (form.dataset.documentId) body.document_id = Number(form.dataset.documentId); else body.text = val("text");
          const result = await api("/ai/translate", { method: "POST", body });
          $("#cd-translation-result").innerHTML = `<h3>Translation</h3><pre style="white-space:pre-wrap">${esc(result.translated)}</pre>`;
          setStatus(form, "Translation ready.");
          break;
        }
        case "compare": {
          setStatus(form, "Comparing documents…");
          if (val("doc_a_id") === val("doc_b_id")) throw new Error("Choose two different documents to compare.");
          const result = await api("/ai/compare", { method: "POST", body: { doc_a_id: Number(val("doc_a_id")), doc_b_id: Number(val("doc_b_id")) } });
          $("#cd-compare-result").innerHTML = `<h3>Comparison</h3><p><strong>${result.added_lines}</strong> added lines · <strong>${result.removed_lines}</strong> removed lines</p><pre style="white-space:pre-wrap">${esc(result.report)}</pre>`;
          setStatus(form, "Comparison ready.");
          break;
        }
        case "task": {
          const body = { title: val("title"), due_date: val("due_date") || null, remind_at: val("remind_at") || null };
          if (body.due_date && body.due_date.length === 16) body.due_date += ":00";
          if (body.remind_at && body.remind_at.length === 16) body.remind_at += ":00";
          await api("/tasks", { method: "POST", body }); toast("Task created."); await refresh(); await openTasks(); break;
        }
        case "task-edit": {
          const body = { title: val("title"), done: data.has("done") };
          if (val("due_date")) body.due_date = val("due_date").length === 16 ? `${val("due_date")}:00` : val("due_date");
          if (val("remind_at")) body.remind_at = val("remind_at").length === 16 ? `${val("remind_at")}:00` : val("remind_at");
          await api(`/tasks/${form.dataset.id}`, { method: "PATCH", body }); toast("Task updated."); await refresh(); await openTasks(); break;
        }
        case "document-edit": {
          const updated = await api(`/documents/${form.dataset.id}`, { method: "PATCH", body: { filename: val("filename"), folder: val("folder") } });
          toast("Document updated."); await refresh(); await openDocument(updated.id); break;
        }
        case "tool-many": {
          const ids = selectedValues(form, "document_ids");
          const mode = form.dataset.mode;
          if (mode === "merge" && ids.length < 2) throw new Error("Select at least two PDFs.");
          if (mode === "image" && !ids.length) throw new Error("Select at least one image.");
          setStatus(form, "Processing…");
          const path = mode === "merge" ? "/tools/merge" : "/tools/image-to-pdf";
          const result = await api(path, { method: "POST", body: { document_ids: ids } });
          toast("PDF created and saved to your documents."); await refresh();
          targetResult(result);
          break;
        }
        case "tool-split": {
          const from = Number(val("page_from")); const to = Number(val("page_to"));
          if (to < from) throw new Error("Last page must be greater than or equal to first page.");
          setStatus(form, "Splitting PDF…");
          const result = await api("/tools/split", { method: "POST", body: { document_id: Number(val("document_id")), page_from: from, page_to: to } });
          toast("Split PDF saved to your documents."); await refresh(); targetResult(result); break;
        }
        case "tool-compress": {
          setStatus(form, "Processing PDF…");
          const result = await api(`/tools/compress/${val("document_id")}`, { method: "POST" });
          toast("Compressed PDF saved to your documents."); await refresh(); targetResult(result); break;
        }
      }
    } catch (error) { setStatus(form, error.message, true); toast(error.message, true); }
    finally { busy(form, false); }
  });
  function targetResult(doc) {
    const target = $("#cd-tool-form");
    if (target) target.insertAdjacentHTML("beforeend", `<div class="cd-card"><strong>${esc(doc.filename)}</strong><p class="cd-muted">Saved to your documents.</p><button class="cd-button" data-action="download" data-id="${doc.id}">Download result</button> <button class="cd-button" data-action="document" data-id="${doc.id}">View result</button></div>`);
  }

  window.addEventListener("claridoc:unauthorized", () => {
    toast("Your session expired. Please sign in again.", true);
    setTimeout(() => { window.location.href = "../login.html"; }, 900);
  });

  document.addEventListener("DOMContentLoaded", async () => {
    if (!api.hasToken()) { window.location.replace("../login.html"); return; }
    bindUpload();
    wireNavigation();
    try {
      state.me = await api("/auth/me");
      $$('button[aria-label^="Account profile"]').forEach((button) => {
        button.setAttribute("aria-label", `Account profile for ${state.me.full_name || "user"}`);
        const initial = $("span", button);
        if (initial) initial.textContent = (state.me.full_name || "A").slice(0, 1).toUpperCase();
      });
      const greeting = $("#user-name") || $("main h1");
      if (greeting) greeting.textContent = `Welcome back, ${(state.me.full_name || "there").split(/\s+/)[0]}.`;
      await refresh();
      checkReminders();
      state.reminderTimer = setInterval(checkReminders, 60000);
    } catch (error) { toast(error.message, true); }
  });
})();
