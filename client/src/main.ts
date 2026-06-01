// main.ts
// Hash-based router. Each page module renders the entire DOM under #app
// (including the shared top nav). The home route renders the original
// tracker UI exactly as before.

import "./style.css";

import { renderHome } from "./pages/home.ts";
import { renderLogin } from "./pages/login.ts";
import { renderSignup } from "./pages/signup.ts";
import { renderClass } from "./pages/class.ts";
import { renderParent } from "./pages/parent.ts";
import { renderAccount } from "./pages/account.ts";

type Route = () => void | Promise<void>;

const routes: Record<string, Route> = {
  "#/": renderHome,
  "#/login": renderLogin,
  "#/signup": renderSignup,
  "#/class": renderClass,
  "#/parent": renderParent,
  "#/account": renderAccount,
};

async function navigate(): Promise<void> {
  const hash = location.hash || "#/";
  const route = routes[hash] ?? renderHome;
  try {
    await route();
  } catch (err) {
    // eslint-disable-next-line no-console
    console.error("[router] failed to render", hash, err);
    const root = document.getElementById("app");
    if (root) {
      root.innerHTML =
        '<div style="padding:32px;text-align:center;color:#7c2c1a">Something went wrong loading this page.</div>';
    }
  }
}

window.addEventListener("hashchange", navigate);
window.addEventListener("DOMContentLoaded", navigate);
