// ui.ts
// Shared UI primitives: small `el` helper, top nav bar, page header, notification bell.

import { api, type User, type Notification } from "./api.ts";
import { getCurrentUser, setCurrentUser } from "./auth.ts";

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Partial<Record<string, string>> = {},
  children: (Node | string | null | undefined)[] = [],
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined) continue;
    if (key === "class") node.className = value;
    else node.setAttribute(key, value);
  }
  for (const child of children) {
    if (child === null || child === undefined) continue;
    node.appendChild(typeof child === "string" ? document.createTextNode(child) : child);
  }
  return node;
}

export function clearRoot(): HTMLElement {
  const root = document.getElementById("app");
  if (!root) throw new Error("#app root missing");
  root.innerHTML = "";
  return root;
}

interface NavLink {
  label: string;
  hash: string;
  visibleFor?: "any" | "guest" | "auth" | "teacher" | "parent";
}

const NAV_LINKS: NavLink[] = [
  { label: "Print Sheets", hash: "#/", visibleFor: "any" },
  { label: "My Class", hash: "#/class", visibleFor: "teacher" },
  { label: "My Child", hash: "#/parent", visibleFor: "parent" },
  { label: "Account", hash: "#/account", visibleFor: "auth" },
  { label: "Log in", hash: "#/login", visibleFor: "guest" },
  { label: "Sign up", hash: "#/signup", visibleFor: "guest" },
];

function shouldShow(link: NavLink, user: User | null): boolean {
  switch (link.visibleFor) {
    case undefined:
    case "any":
      return true;
    case "guest":
      return !user;
    case "auth":
      return !!user;
    case "teacher":
      return user?.role === "teacher";
    case "parent":
      return user?.role === "parent";
  }
}

function currentHash(): string {
  return location.hash || "#/";
}

/** Build and return the top nav bar element. */
export async function buildNav(): Promise<HTMLElement> {
  const user = await getCurrentUser();
  const here = currentHash();

  const links = NAV_LINKS.filter((l) => shouldShow(l, user)).map((l) => {
    const a = el(
      "a",
      {
        class:
          "topnav__link" +
          (l.hash === here || (l.hash === "#/" && here === "#/")
            ? " topnav__link--active"
            : ""),
        href: l.hash,
      },
      [l.label],
    );
    return a;
  });

  const linksWrap = el("div", { class: "topnav__links" }, links);

  const right: (Node | string)[] = [];

  if (user) {
    if (user.role === "parent") {
      right.push(buildBell(user));
    }
    right.push(
      el("div", { class: "topnav__user" }, [
        el("strong", {}, [user.name]),
        el("span", { class: "topnav__role" }, [user.role]),
      ]),
    );
    const logoutBtn = el(
      "button",
      { type: "button", class: "btn btn--small btn--outline" },
      ["Log out"],
    );
    logoutBtn.addEventListener("click", async () => {
      await api.logout();
      setCurrentUser(null);
      location.hash = "#/";
      // Trigger re-render even if hash didn't change.
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
    right.push(logoutBtn);
  }

  const rightWrap = el(
    "div",
    {
      style:
        "display:flex;align-items:center;gap:12px;flex-wrap:wrap;justify-content:flex-end;",
    },
    right,
  );

  const brand = el("a", { class: "topnav__brand", href: "#/" }, ["Behavior Tracker"]);

  const nav = el("nav", { class: "topnav", role: "navigation" }, [
    brand,
    linksWrap,
    rightWrap,
  ]);
  return nav;
}

/** Build the notification bell + dropdown panel for the current user. */
function buildBell(_user: User): HTMLElement {
  const count = el("span", { class: "topnav__bell-count", hidden: "true" }, ["0"]);
  const bell = el(
    "button",
    {
      type: "button",
      class: "topnav__bell",
      "aria-label": "Notifications",
      title: "Notifications",
    },
    ["🔔", count],
  );

  const list = el("ul", { class: "notif-panel__list" });
  const markAll = el(
    "button",
    { type: "button", class: "btn btn--small btn--outline" },
    ["Mark all read"],
  );
  const panel = el(
    "div",
    {
      class: "notif-panel",
      role: "dialog",
      "aria-label": "Notifications",
      hidden: "true",
    },
    [
      el("div", { class: "notif-panel__header" }, [
        el("h4", { class: "notif-panel__title" }, ["Notifications"]),
        markAll,
      ]),
      list,
    ],
  );

  function timeAgo(ms: number): string {
    const diff = Date.now() - ms;
    const m = Math.round(diff / 60000);
    if (m < 1) return "just now";
    if (m < 60) return `${m}m ago`;
    const h = Math.round(m / 60);
    if (h < 24) return `${h}h ago`;
    const d = Math.round(h / 24);
    return `${d}d ago`;
  }

  function render(notifs: Notification[], unread: number) {
    list.innerHTML = "";
    if (notifs.length === 0) {
      const empty = el("li", { class: "notif-panel__empty" }, [
        "No notifications yet.",
      ]);
      list.appendChild(empty);
    } else {
      for (const n of notifs) {
        const li = el(
          "li",
          {
            class: "notif-panel__item" + (n.read ? "" : " is-unread"),
          },
          [
            el("div", {}, [n.message]),
            el("span", { class: "notif-panel__time" }, [timeAgo(n.createdAt)]),
          ],
        );
        list.appendChild(li);
      }
    }
    if (unread > 0) {
      count.removeAttribute("hidden");
      count.textContent = unread > 99 ? "99+" : String(unread);
    } else {
      count.setAttribute("hidden", "true");
    }
  }

  async function refresh() {
    try {
      const { notifications, unreadCount } = await api.listNotifications();
      render(notifications, unreadCount);
    } catch {
      // ignore — user might have logged out elsewhere
    }
  }

  bell.addEventListener("click", (e) => {
    e.stopPropagation();
    const wasHidden = panel.hasAttribute("hidden");
    if (wasHidden) {
      panel.removeAttribute("hidden");
      void refresh();
    } else {
      panel.setAttribute("hidden", "true");
    }
  });

  // Close when clicking outside.
  document.addEventListener("click", (e) => {
    if (panel.hasAttribute("hidden")) return;
    if (e.target instanceof Node && (panel.contains(e.target) || bell.contains(e.target))) {
      return;
    }
    panel.setAttribute("hidden", "true");
  });

  markAll.addEventListener("click", async (e) => {
    e.stopPropagation();
    await api.markAllNotificationsRead();
    await refresh();
  });

  // Wrapper that contains the bell and the panel.
  const wrap = el(
    "div",
    { style: "position:relative;display:inline-block;" },
    [bell, panel],
  );

  // Initial fetch + periodic poll while page is open.
  void refresh();
  const interval = window.setInterval(refresh, 30_000);
  // Stop polling when this nav element is removed from the DOM.
  const observer = new MutationObserver(() => {
    if (!document.body.contains(wrap)) {
      clearInterval(interval);
      observer.disconnect();
    }
  });
  observer.observe(document.body, { childList: true, subtree: true });

  return wrap;
}

/** Build a standardized page header for non-home pages. */
export function pageHeader(eyebrow: string, title: string, sub?: string): HTMLElement {
  return el("header", { class: "page-header" }, [
    el("p", { class: "page-header__eyebrow" }, [eyebrow]),
    el("h1", { class: "page-header__title" }, [title]),
    sub ? el("p", { class: "page-header__sub" }, [sub]) : null,
  ]);
}
