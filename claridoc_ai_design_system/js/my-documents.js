(function () {
  "use strict";

  if (!window.sessionStorage.getItem("claridoc_token")) {
    window.location.replace("../login.html");
    return;
  }

  var isMobile = Boolean(document.getElementById("m-doc-sheet") || document.getElementById("m-doc-search"));
  var tbody = document.querySelector("table tbody");
  var mobileList = !tbody ? document.querySelector("#m-doc-list") || document.querySelector("main section ul") : null;
  if (!tbody && !mobileList) return;

  var panel = document.getElementById(isMobile ? "m-doc-sheet" : "doc-detail-panel");
  var panelName = document.getElementById(isMobile ? "m-sheet-name" : "panel-doc-name");
  var panelMeta = document.getElementById(isMobile ? "m-sheet-meta" : "panel-doc-meta");
  var closeBtn = document.getElementById(isMobile ? "m-sheet-close" : "close-panel-btn");
  var searchInput = document.getElementById(isMobile ? "m-doc-search" : "doc-search");
  var moveSelect = document.getElementById("move-folder");
  var statusEl = document.getElementById(isMobile ? "m-doc-status" : "doc-status");

  var allDocs = [];
  var selectedDoc = null;
  var activeFolder = "All";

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
      statusEl.id = isMobile ? "m-doc-status" : "doc-status";
      statusEl.setAttribute("role", isError ? "alert" : "status");
      statusEl.className = "font-body text-body-sm text-on-surface-variant";
      var main = document.querySelector("main");
      if (main) main.prepend(statusEl);
    }
    statusEl.textContent = msg;
    statusEl.classList.toggle("text-error", Boolean(isError));
    statusEl.classList.toggle("text-on-surface-variant", !isError);
    statusEl.hidden = !msg;
  }

  function typeOf(doc) {
    var m = (doc && doc.mime_type ? String(doc.mime_type) : "").toLowerCase();
    if (m.indexOf("pdf") !== -1) return "PDF";
    if (m.indexOf("png") !== -1) return "PNG";
    if (m.indexOf("jpeg") !== -1 || m.indexOf("jpg") !== -1) return "JPG";
    var name = (doc && doc.filename ? String(doc.filename) : "").toLowerCase();
    if (name.endsWith(".pdf")) return "PDF";
    if (name.endsWith(".png")) return "PNG";
    if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "JPG";
    return "FILE";
  }

  function dateText(iso) {
    if (!iso) return "";
    var p = String(iso).slice(0, 10).split("-");
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    if (isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  }

  function setMessage(text, isError) {
    var cls = isError ? "text-error" : "text-on-surface-variant";
    if (tbody) {
      tbody.innerHTML =
        '<tr><td colspan="5" class="px-gutter-lg py-gutter-lg text-center font-body text-body-md ' +
        cls + '">' + esc(text) + "</td></tr>";
    } else if (mobileList) {
      mobileList.innerHTML =
        '<li class="p-gutter-lg text-center font-body text-body-md ' +
        cls + '">' + esc(text) + "</li>";
    }
  }

  function desktopRowHtml(doc) {
    var type = typeOf(doc);
    var name = doc.filename || "document";
    var folder = doc.folder || "Unsorted";
    var date = dateText(doc.created_at);
    var isPdf = type === "PDF";
    var iconWrap = isPdf ? "bg-error/10 text-error" : "bg-secondary-container text-secondary";
    var icon = isPdf ? "picture_as_pdf" : "image";
    var activeBg = selectedDoc && String(selectedDoc.id) === String(doc.id) ? " bg-light-pink/35" : "";

    return (
      '<tr data-doc-row data-id="' + esc(doc.id) + '" class="cursor-pointer transition-colors duration-state-change hover:bg-light-pink/35' + activeBg + '">' +
        '<td class="px-gutter-lg py-gutter-md">' +
          '<div class="flex items-center gap-gutter-sm">' +
            '<span class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-sm ' + iconWrap + '">' +
              '<span class="material-symbols-outlined text-[18px]" aria-hidden="true">' + icon + "</span>" +
            "</span>" +
            '<span class="font-title text-title-md text-deep-plum">' + esc(name) + "</span>" +
          "</div>" +
        "</td>" +
        '<td class="px-gutter-md py-gutter-md">' +
          '<span class="inline-flex items-center rounded-full bg-light-pink/70 px-gutter-sm py-gutter-xs font-mono text-mono-sm text-deep-plum">' + esc(type) + "</span>" +
        "</td>" +
        '<td class="px-gutter-md py-gutter-md font-body text-body-md text-on-surface-variant">' + esc(folder) + "</td>" +
        '<td class="px-gutter-md py-gutter-md font-body text-body-md text-on-surface-variant tabular-nums">' + esc(date) + "</td>" +
        '<td class="px-gutter-md py-gutter-md text-right">' +
          '<button type="button" aria-label="More actions for ' + esc(name) + '" class="inline-flex h-8 w-8 items-center justify-center rounded-md text-deep-plum hover:bg-surface">' +
            '<span class="material-symbols-outlined text-[18px]" aria-hidden="true">more_vert</span>' +
          "</button>" +
        "</td>" +
      "</tr>"
    );
  }

  function mobileRowHtml(doc) {
    var type = typeOf(doc);
    var name = doc.filename || "document";
    var folder = doc.folder || "Unsorted";
    var date = dateText(doc.created_at);
    var isPdf = type === "PDF";
    var iconWrap = isPdf ? "bg-error/10 text-error" : "bg-secondary-container text-secondary";
    var icon = isPdf ? "picture_as_pdf" : "image";

    return (
      '<li data-m-doc-row data-doc-row data-id="' + esc(doc.id) + '" class="flex items-center justify-between gap-gutter-sm p-gutter-md cursor-pointer hover:bg-light-pink/35">' +
        '<div class="flex items-center gap-gutter-sm min-w-0">' +
          '<span class="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-sm ' + iconWrap + '">' +
            '<span class="material-symbols-outlined text-[20px]" aria-hidden="true">' + icon + "</span>" +
          "</span>" +
          '<div class="min-w-0">' +
            '<p class="truncate font-title text-title-md text-deep-plum">' + esc(name) + "</p>" +
            '<p class="font-body text-body-sm text-on-surface-variant">' + esc(folder) + (date ? " · " + esc(date) : "") + "</p>" +
          "</div>" +
        "</div>" +
        '<div class="flex items-center gap-gutter-xs shrink-0">' +
          '<span class="rounded-full bg-light-pink/70 px-gutter-sm py-gutter-xs font-mono text-mono-sm text-deep-plum">' + esc(type) + "</span>" +
          '<span class="material-symbols-outlined text-[18px] text-on-surface" aria-hidden="true">more_vert</span>' +
        "</div>" +
      "</li>"
    );
  }

  function filteredDocs() {
    var q = (searchInput ? searchInput.value : "").trim().toLowerCase();
    return allDocs.filter(function (doc) {
      var folder = doc.folder || "Unsorted";
      if (activeFolder !== "All" && folder.toLowerCase() !== activeFolder.toLowerCase()) return false;
      if (q && String(doc.filename || "").toLowerCase().indexOf(q) === -1) return false;
      return true;
    });
  }

  function render() {
    if (!allDocs.length) {
      setMessage("No documents yet. Upload a PDF to see it here.", false);
      return;
    }
    var list = filteredDocs();
    if (!list.length) {
      setMessage("No matching documents found.", false);
      return;
    }
    if (tbody) tbody.innerHTML = list.map(desktopRowHtml).join("");
    else if (mobileList) mobileList.innerHTML = list.map(mobileRowHtml).join("");
  }

  function selectDoc(doc) {
    selectedDoc = doc;
    var rows = (tbody || mobileList).querySelectorAll("[data-doc-row]");
    rows.forEach(function (r) {
      r.classList.toggle("bg-light-pink/35", String(r.getAttribute("data-id")) === String(doc.id));
    });
    if (panel) panel.removeAttribute("hidden");
    if (panelName) panelName.textContent = doc.filename || "document";
    if (panelMeta) {
      var type = typeOf(doc);
      var folder = doc.folder || "Unsorted";
      var date = dateText(doc.created_at);
      panelMeta.textContent = type + " Document · " + folder + (date ? " · " + date : "");
    }
    if (moveSelect) {
      var folderVal = doc.folder || "Unsorted";
      var exists = Array.from(moveSelect.options).some(function (o) { return o.value === folderVal; });
      if (!exists) {
        var opt = document.createElement("option");
        opt.value = folderVal;
        opt.textContent = folderVal;
        moveSelect.appendChild(opt);
      }
      moveSelect.value = folderVal;
    }
  }

  function loadDocuments() {
    if (typeof window.api !== "function") {
      setMessage("Could not load your documents. Check that the backend is running.", true);
      return;
    }
    setMessage("Loading your documents...", false);
    window.api("/documents")
      .then(function (docs) {
        allDocs = Array.isArray(docs) ? docs : [];
        if (selectedDoc) {
          var refreshed = allDocs.find(function (d) { return String(d.id) === String(selectedDoc.id); });
          selectedDoc = refreshed || null;
          if (!selectedDoc && panel) panel.setAttribute("hidden", "");
        }
        render();
      })
      .catch(function (err) {
        setMessage((err && err.message) || "Could not load your documents. Check that the backend is running.", true);
      });
  }

  if (panel) panel.setAttribute("hidden", "");

  (tbody || mobileList).addEventListener("click", function (e) {
    var row = e.target.closest("[data-doc-row]");
    if (!row) return;
    var id = row.getAttribute("data-id");
    var doc = allDocs.find(function (d) { return String(d.id) === String(id); });
    if (doc) selectDoc(doc);
  });

  if (closeBtn && panel) {
    closeBtn.addEventListener("click", function () {
      panel.setAttribute("hidden", "");
    });
  }

  if (searchInput) {
    searchInput.addEventListener("input", render);
  }

  // Folder filter chips
  document.querySelectorAll("section button").forEach(function (btn) {
    var label = btn.getAttribute("data-folder-chip") || btn.textContent.trim();
    if (["All", "Scholarships", "Jobs", "Certificates", "Unsorted"].indexOf(label) === -1) return;
    btn.addEventListener("click", function () {
      activeFolder = label;
      render();
    });
  });

  // Panel action buttons (Ask Clari AI, Download, Rename, Delete)
  if (panel) {
    panel.addEventListener("click", function (e) {
      var btn = e.target.closest("button");
      if (!btn || !selectedDoc) return;
      var text = btn.textContent.trim().toLowerCase();

      if (text.indexOf("ask clari ai") !== -1) {
        var target = isMobile ? "../clari_ai_mobile/code.html" : "../clari_ai_desktop/code.html";
        window.location.href = target + "?doc=" + encodeURIComponent(selectedDoc.id);
      } else if (text.indexOf("download") !== -1) {
        window.api.download("/documents/" + encodeURIComponent(selectedDoc.id) + "/file", selectedDoc.filename)
          .catch(function (err) { showStatus(err.message || "Download failed.", true); });
      } else if (text.indexOf("rename") !== -1) {
        var nextName = window.prompt("New file name:", selectedDoc.filename || "");
        if (!nextName || !nextName.trim()) return;
        window.api("/documents/" + encodeURIComponent(selectedDoc.id), {
          method: "PATCH",
          body: { filename: nextName.trim() }
        })
          .then(function (updated) {
            showStatus("Renamed document.", false);
            selectedDoc = updated || selectedDoc;
            loadDocuments();
          })
          .catch(function (err) { showStatus(err.message || "Could not rename document.", true); });
      } else if (text.indexOf("delete") !== -1) {
        if (!window.confirm('Delete "' + (selectedDoc.filename || "this document") + '"? This cannot be undone.')) return;
        window.api("/documents/" + encodeURIComponent(selectedDoc.id), { method: "DELETE" })
          .then(function () {
            showStatus("Document deleted.", false);
            selectedDoc = null;
            if (panel) panel.setAttribute("hidden", "");
            loadDocuments();
          })
          .catch(function (err) { showStatus(err.message || "Could not delete document.", true); });
      }
    });
  }

  if (moveSelect) {
    moveSelect.addEventListener("change", function () {
      if (!selectedDoc) return;
      var folder = moveSelect.value;
      window.api("/documents/" + encodeURIComponent(selectedDoc.id), {
        method: "PATCH",
        body: { folder: folder }
      })
        .then(function (updated) {
          selectedDoc = updated || selectedDoc;
          showStatus("Moved to " + folder + ".", false);
          loadDocuments();
        })
        .catch(function (err) { showStatus(err.message || "Could not move document.", true); });
    });
  }

  // Upload button + hidden file input
  var fileInput = document.getElementById(isMobile ? "m-doc-file-input" : "doc-file-input");
  if (!fileInput) {
    fileInput = document.createElement("input");
    fileInput.type = "file";
    fileInput.accept = ".pdf,.jpg,.jpeg,.png";
    fileInput.id = isMobile ? "m-doc-file-input" : "doc-file-input";
    fileInput.className = "hidden";
    document.body.appendChild(fileInput);
  }

  var uploadButtons = Array.from(document.querySelectorAll("button")).filter(function (b) {
    return /^upload(\s+document)?$/i.test(b.textContent.trim().replace(/\bupload_file\b/gi, "").trim());
  });
  uploadButtons.forEach(function (b) {
    b.addEventListener("click", function () { fileInput.click(); });
  });

  fileInput.addEventListener("change", function () {
    var file = fileInput.files && fileInput.files[0];
    fileInput.value = "";
    if (!file) return;
    var formData = new FormData();
    formData.append("file", file, file.name);
    showStatus("Uploading " + file.name + "...", false);
    var uploadPromise = typeof window.api.upload === "function"
      ? window.api.upload("/documents/upload", formData)
      : window.api("/documents/upload", { method: "POST", body: formData });
    uploadPromise
      .then(function () {
        showStatus(file.name + " uploaded.", false);
        loadDocuments();
      })
      .catch(function (err) {
        showStatus((err && err.message) || "Upload failed.", true);
      });
  });

  window.addEventListener("claridoc:unauthorized", function () {
    window.location.replace("../login.html");
  });

  loadDocuments();
})();