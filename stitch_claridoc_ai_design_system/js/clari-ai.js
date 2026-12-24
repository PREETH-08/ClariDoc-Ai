(function () {
  "use strict";

  if (!window.sessionStorage.getItem("claridoc_token")) {
    window.location.replace("../login.html");
    return;
  }

  var isMobile = Boolean(document.getElementById("m-chat-thread") || document.getElementById("m-chat-form"));
  var selector = document.getElementById(isMobile ? "m-doc-selector" : "doc-selector");
  var thread = document.getElementById(isMobile ? "m-chat-thread" : "chat-thread");
  var form = document.getElementById(isMobile ? "m-chat-form" : "chat-form");
  var input = document.getElementById(isMobile ? "m-chat-input" : "chat-input");

  if (!thread || !form || !input) return;

  function esc(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function currentDocId() {
    if (!selector || !selector.value) return null;
    var num = Number(selector.value);
    return isNaN(num) || num <= 0 ? null : num;
  }

  function appendUserBubble(text) {
    var wrap = document.createElement("div");
    wrap.className = "flex justify-end";
    var maxCls = isMobile ? "max-w-xs px-gutter-md py-gutter-sm" : "max-w-lg px-gutter-lg py-gutter-md";
    wrap.innerHTML =
      '<div class="' + maxCls + ' rounded-lg bg-hot-pink text-deep-plum shadow-[0_4px_14px_rgba(239,81,144,0.22)]">' +
        '<p class="font-body text-body-md text-deep-plum whitespace-pre-wrap"></p>' +
      "</div>";
    wrap.querySelector("p").textContent = text;
    thread.appendChild(wrap);
    wrap.scrollIntoView({ behavior: "smooth", block: "end" });
    return wrap;
  }

  function appendAssistantBubble(text, isError) {
    var wrap = document.createElement("div");
    wrap.className = "flex items-start gap-gutter-sm";
    var bubbleCls = isError
      ? "rounded-lg border border-error/40 bg-error/10 px-gutter-md py-gutter-sm text-error"
      : "rounded-lg border border-outline-variant bg-surface px-gutter-md py-gutter-sm text-deep-plum shadow-[0_4px_20px_-2px_rgba(68,14,66,0.06)]";
    var textCls = isError ? "font-body text-body-md text-error whitespace-pre-wrap" : "font-body text-body-md text-deep-plum whitespace-pre-wrap";
    wrap.innerHTML =
      '<span class="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-hot-pink text-deep-plum shadow-[0_2px_8px_rgba(68,14,66,0.14)]">' +
        '<span class="material-symbols-outlined text-[16px]" aria-hidden="true">auto_awesome</span>' +
      "</span>" +
      '<div class="' + bubbleCls + ' max-w-xl">' +
        '<p class="' + textCls + '"></p>' +
      "</div>";
    var p = wrap.querySelector("p");
    p.textContent = text;
    thread.appendChild(wrap);
    wrap.scrollIntoView({ behavior: "smooth", block: "end" });
    return { wrap: wrap, p: p, box: wrap.querySelector("div") };
  }

  function clearHistoryBubbles() {
    thread.querySelectorAll("[data-cd-history]").forEach(function (el) { el.remove(); });
  }

  function loadHistory(docId) {
    clearHistoryBubbles();
    if (!docId || typeof window.api !== "function") return;
    window.api("/ai/chat/history?document_id=" + encodeURIComponent(docId))
      .then(function (items) {
        if (!Array.isArray(items) || !items.length) return;
        items.forEach(function (m) {
          var node = m.role === "user"
            ? appendUserBubble(m.content || "")
            : appendAssistantBubble(m.content || "", false).wrap;
          node.setAttribute("data-cd-history", "true");
        });
      })
      .catch(function (err) {
        var node = appendAssistantBubble((err && err.message) || "Could not load chat history.", true).wrap;
        node.setAttribute("data-cd-history", "true");
      });
  }

  function loadDocuments() {
    if (!selector || typeof window.api !== "function") return;
    var params = new URLSearchParams(window.location.search);
    var requestedDoc = params.get("doc");
    window.api("/documents")
      .then(function (docs) {
        var list = Array.isArray(docs) ? docs : [];
        selector.innerHTML = "";
        var noneOpt = document.createElement("option");
        noneOpt.value = "";
        noneOpt.textContent = list.length ? "All documents / general question" : "No documents uploaded yet";
        selector.appendChild(noneOpt);
        list.forEach(function (doc) {
          var opt = document.createElement("option");
          opt.value = String(doc.id);
          opt.textContent = doc.filename || ("Document #" + doc.id);
          selector.appendChild(opt);
        });
        if (requestedDoc && list.some(function (d) { return String(d.id) === String(requestedDoc); })) {
          selector.value = String(requestedDoc);
          loadHistory(Number(requestedDoc));
        } else if (list.length === 1) {
          selector.value = String(list[0].id);
          loadHistory(Number(list[0].id));
        }
      })
      .catch(function (err) {
        selector.innerHTML = '<option value="">Could not load documents</option>';
        appendAssistantBubble((err && err.message) || "Could not load your documents. Check that the backend is running.", true);
      });
  }

  document.querySelectorAll("[data-suggestion]").forEach(function (btn) {
    btn.addEventListener("click", function () {
      input.value = btn.getAttribute("data-suggestion") || "";
      input.focus();
    });
  });

  if (selector) {
    selector.addEventListener("change", function () {
      loadHistory(currentDocId());
    });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var question = input.value.trim();
    if (!question) return;
    var docId = currentDocId();
    input.value = "";
    appendUserBubble(question);
    var pending = appendAssistantBubble("Thinking...", false);

    window.api("/ai/chat", {
      method: "POST",
      body: { question: question, document_id: docId }
    })
      .then(function (res) {
        pending.p.textContent = (res && res.answer) ? res.answer : "No answer returned.";
      })
      .catch(function (err) {
        var msg = (err && err.message) ? err.message : "Could not get an answer from Clari AI.";
        pending.p.textContent = msg;
        pending.p.className = "font-body text-body-md text-error whitespace-pre-wrap";
        pending.box.className = "rounded-lg border border-error/40 bg-error/10 px-gutter-md py-gutter-sm text-error max-w-xl";
      });
  });

  window.addEventListener("claridoc:unauthorized", function () {
    window.location.replace("../login.html");
  });

  loadDocuments();
})();
