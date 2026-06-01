// pages/login.ts

import { ApiError, api } from "../api.ts";
import { setCurrentUser, getCurrentUser } from "../auth.ts";
import { buildNav, clearRoot, el } from "../ui.ts";

export async function renderLogin(): Promise<void> {
  const existing = await getCurrentUser();
  if (existing) {
    location.hash = existing.role === "teacher" ? "#/class" : "#/parent";
    return;
  }

  const root = clearRoot();
  root.appendChild(await buildNav());

  const errorBox = el("div", { class: "alert alert--error", hidden: "true" });

  const emailInput = el("input", {
    type: "email",
    class: "field__input",
    autocomplete: "email",
    required: "true",
  }) as HTMLInputElement;
  const passwordInput = el("input", {
    type: "password",
    class: "field__input",
    autocomplete: "current-password",
    required: "true",
  }) as HTMLInputElement;
  const submit = el(
    "button",
    { type: "submit", class: "btn btn--primary btn--block" },
    ["Log in"],
  ) as HTMLButtonElement;

  const form = el("form", { class: "form", novalidate: "true" }, [
    errorBox,
    el("div", { class: "field" }, [
      el("label", { class: "field__label" }, ["Email"]),
      emailInput,
    ]),
    el("div", { class: "field" }, [
      el("label", { class: "field__label" }, ["Password"]),
      passwordInput,
    ]),
    submit,
  ]) as HTMLFormElement;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorBox.setAttribute("hidden", "true");
    submit.disabled = true;
    submit.textContent = "Logging in…";
    try {
      const { user } = await api.login({
        email: emailInput.value.trim(),
        password: passwordInput.value,
      });
      setCurrentUser(user);
      location.hash = user.role === "teacher" ? "#/class" : "#/parent";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    } catch (err) {
      errorBox.textContent =
        err instanceof ApiError ? err.message : "Could not log in. Please try again.";
      errorBox.removeAttribute("hidden");
    } finally {
      submit.disabled = false;
      submit.textContent = "Log in";
    }
  });

  const card = el("div", { class: "auth-card" }, [
    el("h2", {}, ["Welcome back"]),
    el("p", { class: "lede" }, [
      "Log in to view or edit behavior entries for your students.",
    ]),
    form,
    el("p", { class: "auth-foot" }, [
      "No account yet? ",
      el("a", { href: "#/signup" }, ["Sign up"]),
    ]),
  ]);

  root.appendChild(card);
}
