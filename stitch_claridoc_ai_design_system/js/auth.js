(function () {
  "use strict";
  const $ = (id) => document.getElementById(id);
  const setMessage = (form, message) => {
    let node = form.querySelector("#error") || $("claridoc-auth-message");
    if (!node) {
      node = document.createElement("p");
      node.id = "claridoc-auth-message";
      node.setAttribute("role", "alert");
      node.className = "font-label text-label-sm";
      form.prepend(node);
    }
    node.textContent = message;
    node.hidden = false;
    node.classList.remove("hidden");
  };

  const signup = $("signup-form") || $("signup-form-mobile");
  if (signup) {
    const mobile = signup.id === "signup-form-mobile";
    const id = (name) => $(mobile ? `m-${name}` : name);
    const googleButton = Array.from(signup.querySelectorAll("button")).find((button) => /continue with google/i.test(button.textContent));
    if (googleButton) googleButton.addEventListener("click", () => setMessage(signup, "Google sign-in is coming soon. Please use the form for now."));
    signup.addEventListener("submit", async (event) => {
      event.preventDefault();
      const password = id("password")?.value || "";
      if (password.length < 8) { setMessage(signup, "Use a password with at least 8 characters."); return; }
      if (password !== id("confirm-password")?.value) { setMessage(signup, "Passwords do not match."); return; }
      if (!id("terms")?.checked) { setMessage(signup, "Please accept the Terms of Service and Privacy Policy."); return; }
      const button = signup.querySelector('button[type="submit"]');
      const original = button?.textContent;
      if (button) { button.disabled = true; button.textContent = "Creating account…"; }
      try {
        const country = id("country-code")?.value || "";
        const phoneNumber = id("phone")?.value.trim() || "";
        const response = await window.api("/auth/signup", {
          method: "POST",
          body: {
            full_name: id("full-name")?.value.trim(),
            email: id("email")?.value.trim(),
            phone: phoneNumber ? `${country} ${phoneNumber}`.trim() : "",
            password,
          },
        });
        window.api.setToken(response.access_token);
        window.location.href = mobile ? "../home-mobile.html/code.html" : "../home.html/code.html";
      } catch (error) { setMessage(signup, error.message); }
      finally { if (button) { button.disabled = false; button.textContent = original; } }
    });
  }

  const login = $("login-form");
  if (login) {
    login.addEventListener("submit", async (event) => {
      event.preventDefault();
      const email = $("email")?.value.trim();
      const password = $("password")?.value || "";
      const button = login.querySelector('button[type="submit"]');
      const original = button?.textContent;
      if (button) { button.disabled = true; button.textContent = "Signing in…"; }
      try {
        const response = await window.api("/auth/login", { method: "POST", body: { email, password } });
        window.api.setToken(response.access_token);
        window.location.href = "home.html/code.html";
      } catch (error) { setMessage(login, error.message); }
      finally { if (button) { button.disabled = false; button.textContent = original; } }
    });
  }
})();
