// pages/signup.ts

import { ApiError, api, type Role } from "../api.ts";
import { setCurrentUser, getCurrentUser } from "../auth.ts";
import { buildNav, clearRoot, el } from "../ui.ts";

export async function renderSignup(): Promise<void> {
  const existing = await getCurrentUser();
  if (existing) {
    location.hash = existing.role === "teacher" ? "#/class" : "#/parent";
    return;
  }

  const root = clearRoot();
  root.appendChild(await buildNav());

  let role: Role = "parent";

  const errorBox = el("div", { class: "alert alert--error", hidden: "true" });

  const nameInput = el("input", {
    type: "text",
    class: "field__input",
    autocomplete: "name",
    required: "true",
    maxlength: "80",
  }) as HTMLInputElement;
  const emailInput = el("input", {
    type: "email",
    class: "field__input",
    autocomplete: "email",
    required: "true",
  }) as HTMLInputElement;
  const passwordInput = el("input", {
    type: "password",
    class: "field__input",
    autocomplete: "new-password",
    required: "true",
    minlength: "8",
  }) as HTMLInputElement;

  const teacherOpt = el(
    "button",
    { type: "button", class: "role-toggle__option", "data-role": "teacher" },
    [
      el("strong", {}, ["I'm a teacher"]),
      el("span", {}, ["Fill in weekly behavior entries for linked students."]),
    ],
  );
  const parentOpt = el(
    "button",
    { type: "button", class: "role-toggle__option is-active", "data-role": "parent" },
    [
      el("strong", {}, ["I'm a parent"]),
      el("span", {}, ["Track your child's progress and get teacher updates."]),
    ],
  );

  function setRole(r: Role) {
    role = r;
    teacherOpt.classList.toggle("is-active", r === "teacher");
    parentOpt.classList.toggle("is-active", r === "parent");
  }
  teacherOpt.addEventListener("click", () => setRole("teacher"));
  parentOpt.addEventListener("click", () => setRole("parent"));

  const submit = el(
    "button",
    { type: "submit", class: "btn btn--primary btn--block" },
    ["Create account"],
  ) as HTMLButtonElement;

  const form = el("form", { class: "form", novalidate: "true" }, [
    errorBox,
    el("div", { class: "field" }, [
      el("label", { class: "field__label" }, ["I am a"]),
      el("div", { class: "role-toggle" }, [parentOpt, teacherOpt]),
    ]),
    el("div", { class: "field" }, [
      el("label", { class: "field__label" }, ["Full name"]),
      nameInput,
    ]),
    el("div", { class: "field" }, [
      el("label", { class: "field__label" }, ["Email"]),
      emailInput,
    ]),
    el("div", { class: "field" }, [
      el("label", { class: "field__label" }, ["Password"]),
      passwordInput,
      el("span", { class: "field__hint" }, ["At least 8 characters."]),
    ]),
    submit,
  ]) as HTMLFormElement;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorBox.setAttribute("hidden", "true");
    submit.disabled = true;
    submit.textContent = "Creating…";
    try {
      const { user } = await api.signup({
        name: nameInput.value.trim(),
        email: emailInput.value.trim(),
        password: passwordInput.value,
        role,
      });
      setCurrentUser(user);
      location.hash = user.role === "teacher" ? "#/class" : "#/parent";
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    } catch (err) {
      errorBox.textContent =
        err instanceof ApiError ? err.message : "Could not sign up. Please try again.";
      errorBox.removeAttribute("hidden");
    } finally {
      submit.disabled = false;
      submit.textContent = "Create account";
    }
  });

  const card = el("div", { class: "auth-card" }, [
    el("h2", {}, ["Create your account"]),
    el("p", { class: "lede" }, [
      "Pick your role and get started — it takes about 30 seconds.",
    ]),
    form,
    el("p", { class: "auth-foot" }, [
      "Already have an account? ",
      el("a", { href: "#/login" }, ["Log in"]),
    ]),
  ]);

  root.appendChild(card);
}
