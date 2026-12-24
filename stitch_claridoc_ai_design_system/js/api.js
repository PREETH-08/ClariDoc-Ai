(function () {
  const configured = window.CLARIDOC_API_BASE;
  const BASE = (configured !== undefined ? configured : "http://localhost:8000/api").replace(/\/$/, "");

  function token() {
    return sessionStorage.getItem("claridoc_token");
  }

  function setToken(value) {
    if (value) sessionStorage.setItem("claridoc_token", value);
    else sessionStorage.removeItem("claridoc_token");
  }

  async function responseError(response) {
    let data = {};
    try { data = await response.json(); } catch (_) { /* Empty or non-JSON response. */ }
    if (response.status === 401) {
      setToken(null);
      window.dispatchEvent(new CustomEvent("claridoc:unauthorized"));
    }
    const detail = data.detail || data.message || data.error;
    const message = Array.isArray(detail)
      ? detail.map((item) => item.msg || item.message || JSON.stringify(item)).join("; ")
      : detail;
    return new Error(message || `Request failed (${response.status})`);
  }

  async function api(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    const accessToken = token();
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;

    let body = options.body;
    if (body && !(body instanceof FormData) && !(body instanceof Blob)) {
      headers["Content-Type"] = "application/json";
      body = JSON.stringify(body);
    }

    let response;
    try {
      response = await fetch(`${BASE}${path}`, { ...options, headers, body });
    } catch (_) {
      throw new Error("Cannot reach ClariDoc AI. Check that the backend is running and the API address is correct.");
    }
    if (response.status === 204) return null;
    if (!response.ok) throw await responseError(response);
    if (response.status === 202 || response.headers.get("content-length") === "0") return null;
    const type = response.headers.get("content-type") || "";
    return type.includes("application/json") ? response.json() : response.text();
  }

  api.upload = function (path, formData, onProgress) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      xhr.open("POST", `${BASE}${path}`);
      const accessToken = token();
      if (accessToken) xhr.setRequestHeader("Authorization", `Bearer ${accessToken}`);
      xhr.upload.addEventListener("progress", (event) => {
        if (event.lengthComputable && onProgress) onProgress(Math.round((event.loaded / event.total) * 100));
      });
      xhr.addEventListener("load", async () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try { resolve(xhr.responseText ? JSON.parse(xhr.responseText) : null); }
          catch (_) { resolve(xhr.responseText); }
          return;
        }
        let error;
        try {
          const data = JSON.parse(xhr.responseText || "{}");
          const detail = data.detail || data.message;
          error = new Error(Array.isArray(detail) ? detail.map((x) => x.msg || JSON.stringify(x)).join("; ") : detail || `Upload failed (${xhr.status})`);
        } catch (_) { error = new Error(`Upload failed (${xhr.status})`); }
        if (xhr.status === 401) {
          setToken(null);
          window.dispatchEvent(new CustomEvent("claridoc:unauthorized"));
        }
        reject(error);
      });
      xhr.addEventListener("error", () => reject(new Error("Upload failed. Check your connection and try again.")));
      xhr.send(formData);
    });
  };

  api.download = async function (path, filename) {
    const headers = {};
    const accessToken = token();
    if (accessToken) headers.Authorization = `Bearer ${accessToken}`;
    let response;
    try { response = await fetch(`${BASE}${path}`, { headers }); }
    catch (_) { throw new Error("Cannot reach the backend. Check that it is running."); }
    if (!response.ok) throw await responseError(response);
    const blob = await response.blob();
    const disposition = response.headers.get("content-disposition") || "";
    const match = disposition.match(/filename\*?=(?:UTF-8''|\")?([^\";]+)/i);
    const safeName = filename || (match && decodeURIComponent(match[1])) || "claridoc-download.pdf";
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = safeName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  api.setToken = setToken;
  api.hasToken = () => Boolean(token());
  api.baseUrl = BASE;
  window.api = api;
})();
