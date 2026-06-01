// pages/account.ts
// Account management: view profile, update name, change password.

import { ApiError, api } from "../api.ts";
import { ensureAuth, setCurrentUser } from "../auth.ts";
import { buildNav, clearRoot, el, pageHeader } from "../ui.ts";

export async function renderAccount(): Promise<void> {
  const me = await ensureAuth();
  if (!me) return;

  const root = clearRoot();
  root.appendChild(await buildNav());
  root.appendChild(
    pageHeader("Settings", "Account", "Update your profile or change your password."),
  );

  // ---- Profile panel: read-only summary ----
  const summary = el("div", { class: "panel" }, [
    el("h3", {}, ["Profile"]),
    el(
      "dl",
      {
        style: "display:grid;grid-template-columns:auto 1fr;gap:8px 18px;margin:0;",
      },
      [
        el("dt", { style: "color:var(--ink-soft);font-size:12px;letter-spacing:0.1em;text-transform:uppercase;" }, ["Name"]),
        el("dd", { id: "profile-name", style: "margin:0;" }, [me.name]),
        el("dt", { style: "color:var(--ink-soft);font-size:12px;letter-spacing:0.1em;text-transform:uppercase;" }, ["Email"]),
        el("dd", { style: "margin:0;" }, [me.email]),
        el("dt", { style: "color:var(--ink-soft);font-size:12px;letter-spacing:0.1em;text-transform:uppercase;" }, ["Role"]),
        el("dd", { style: "margin:0;" }, [me.role]),
      ],
    ),
  ]);

  // ---- Update name panel ----
  const nameAlert = el("div", { class: "alert alert--success", hidden: "true" });
  const nameError = el("div", { class: "alert alert--error", hidden: "true" });
  const nameInput = el("input", {
    type: "text",
    class: "field__input",
    value: me.name,
    maxlength: "80",
  }) as HTMLInputElement;
  const nameBtn = el(
    "button",
    { type: "submit", class: "btn btn--primary" },
    ["Save changes"],
  ) as HTMLButtonElement;

  const nameForm = el("form", { class: "form" }, [
    nameAlert,
    nameError,
    el("div", { class: "field" }, [
      el("label", { class: "field__label" }, ["Display name"]),
      nameInput,
    ]),
    el("div", {}, [nameBtn]),
  ]) as HTMLFormElement;

  nameForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const newName = nameInput.value.trim();
    if (!newName || newName === me.name) return;
    nameAlert.setAttribute("hidden", "true");
    nameError.setAttribute("hidden", "true");
    nameBtn.disabled = true;
    try {
      const { user } = await api.updateMe({ name: newName });
      setCurrentUser(user);
      const profileName = document.getElementById("profile-name");
      if (profileName) profileName.textContent = user.name;
      nameAlert.textContent = "Name updated.";
      nameAlert.removeAttribute("hidden");
    } catch (err) {
      nameError.textContent =
        err instanceof ApiError ? err.message : "Could not update name.";
      nameError.removeAttribute("hidden");
    } finally {
      nameBtn.disabled = false;
    }
  });

  const updateNamePanel = el("div", { class: "panel" }, [
    el("h3", {}, ["Update name"]),
    nameForm,
  ]);

  // ---- Change password panel ----
  const pwAlert = el("div", { class: "alert alert--success", hidden: "true" });
  const pwError = el("div", { class: "alert alert--error", hidden: "true" });
  const currentInput = el("input", {
    type: "password",
    class: "field__input",
    autocomplete: "current-password",
  }) as HTMLInputElement;
  const newInput = el("input", {
    type: "password",
    class: "field__input",
    autocomplete: "new-password",
    minlength: "8",
  }) as HTMLInputElement;
  const confirmInput = el("input", {
    type: "password",
    class: "field__input",
    autocomplete: "new-password",
    minlength: "8",
  }) as HTMLInputElement;
  const pwBtn = el(
    "button",
    { type: "submit", class: "btn btn--primary" },
    ["Change password"],
  ) as HTMLButtonElement;

  const pwForm = el("form", { class: "form" }, [
    pwAlert,
    pwError,
    el("div", { class: "field" }, [
      el("label", { class: "field__label" }, ["Current password"]),
      currentInput,
    ]),
    el("div", { class: "field" }, [
      el("label", { class: "field__label" }, ["New password"]),
      newInput,
      el("span", { class: "field__hint" }, ["At least 8 characters."]),
    ]),
    el("div", { class: "field" }, [
      el("label", { class: "field__label" }, ["Confirm new password"]),
      confirmInput,
    ]),
    el("div", {}, [pwBtn]),
  ]) as HTMLFormElement;

  pwForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    pwAlert.setAttribute("hidden", "true");
    pwError.setAttribute("hidden", "true");
    if (newInput.value.length < 8) {
      pwError.textContent = "New password must be at least 8 characters.";
      pwError.removeAttribute("hidden");
      return;
    }
    if (newInput.value !== confirmInput.value) {
      pwError.textContent = "New passwords don't match.";
      pwError.removeAttribute("hidden");
      return;
    }
    if (!currentInput.value) {
      pwError.textContent = "Please enter your current password.";
      pwError.removeAttribute("hidden");
      return;
    }
    pwBtn.disabled = true;
    try {
      await api.updateMe({
        currentPassword: currentInput.value,
        newPassword: newInput.value,
      });
      currentInput.value = "";
      newInput.value = "";
      confirmInput.value = "";
      pwAlert.textContent = "Password updated.";
      pwAlert.removeAttribute("hidden");
    } catch (err) {
      pwError.textContent =
        err instanceof ApiError ? err.message : "Could not change password.";
      pwError.removeAttribute("hidden");
    } finally {
      pwBtn.disabled = false;
    }
  });

  const passwordPanel = el("div", { class: "panel" }, [
    el("h3", {}, ["Change password"]),
    pwForm,
  ]);

  // ---- Logout panel ----
  const logoutBtn = el(
    "button",
    { type: "button", class: "btn btn--danger-outline" },
    ["Log out"],
  ) as HTMLButtonElement;
  logoutBtn.addEventListener("click", async () => {
    await api.logout();
    setCurrentUser(null);
    location.hash = "#/";
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  });
  const logoutPanel = el("div", { class: "panel" }, [
    el("h3", {}, ["Sign out"]),
    el("p", { class: "field__hint", style: "margin:0 0 12px;" }, [
      "Sign out of this device.",
    ]),
    logoutBtn,
  ]);

  // Two-column layout
  const layout = el(
    "div",
    {
      style:
        "display:grid;grid-template-columns:repeat(auto-fit,minmax(320px,1fr));gap:24px;align-items:start;",
    },
    [summary, updateNamePanel, passwordPanel, logoutPanel],
  );
  root.appendChild(layout);
}
