// pages/parent.ts
// Parent dashboard: read-only view of teacher entries, plus student management.

import { ApiError, api, type Entry, type Student } from "../api.ts";
import { ensureAuth } from "../auth.ts";
import {
  type DayMode,
  buildWeekDates,
  formatDateISO,
  formatDateMDY,
  getMondayOfWeek,
  parseISODateLocal,
  addDays,
} from "../tracker.ts";
import { buildNav, clearRoot, el, pageHeader } from "../ui.ts";

const WEEKDAY = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

export async function renderParent(): Promise<void> {
  const me = await ensureAuth("parent");
  if (!me) return;

  const root = clearRoot();
  root.appendChild(await buildNav());
  root.appendChild(
    pageHeader(
      "Parent Dashboard",
      "My Child",
      "View weekly updates from teachers. The bell icon shows new notifications.",
    ),
  );

  const sidebar = el("aside");
  const main = el("section");
  root.appendChild(el("div", { class: "dashboard-grid" }, [sidebar, main]));

  let students: Student[] = [];
  let selected: Student | null = null;
  let mondayISO = formatDateISO(getMondayOfWeek(new Date()));
  let dayMode: DayMode = "weekdays";

  // ---- Sidebar: students + create form ----
  const studentList = el("ul", { class: "student-list" });
  const newNameInput = el("input", {
    type: "text",
    placeholder: "Student name",
    maxlength: "80",
  }) as HTMLInputElement;
  const newBtn = el(
    "button",
    { type: "button", class: "btn btn--primary btn--small" },
    ["Add"],
  ) as HTMLButtonElement;
  const newAlert = el("div", { class: "alert alert--error", hidden: "true" });

  const sidebarPanel = el("div", { class: "panel" }, [
    el("h3", {}, ["My students"]),
    studentList,
    el("p", { class: "field__hint", style: "margin-top:14px;" }, [
      "Add your child here, then share the code with their teacher.",
    ]),
    newAlert,
    el("div", { class: "inline-form" }, [newNameInput, newBtn]),
  ]);
  sidebar.appendChild(sidebarPanel);

  newBtn.addEventListener("click", async () => {
    const name = newNameInput.value.trim();
    if (!name) return;
    newAlert.setAttribute("hidden", "true");
    newBtn.disabled = true;
    try {
      const { student } = await api.createStudent({ name });
      students = [student, ...students];
      selected = student;
      newNameInput.value = "";
      renderSidebar();
      await renderMain();
    } catch (err) {
      newAlert.textContent =
        err instanceof ApiError ? err.message : "Could not add student.";
      newAlert.removeAttribute("hidden");
    } finally {
      newBtn.disabled = false;
    }
  });

  function renderSidebar() {
    studentList.innerHTML = "";
    if (students.length === 0) {
      studentList.appendChild(
        el("p", { class: "field__hint" }, ["No students yet."]),
      );
      return;
    }
    for (const s of students) {
      const openBtn = el(
        "button",
        {
          type: "button",
          class: selected && selected.id === s.id ? "is-active" : "",
        },
        ["Open"],
      );
      openBtn.addEventListener("click", () => {
        selected = s;
        renderSidebar();
        void renderMain();
      });
      const item = el("li", { class: "student-list__item" }, [
        el("div", { class: "student-list__row" }, [
          el("strong", {}, [s.name]),
          openBtn,
        ]),
        el(
          "div",
          { class: "student-list__meta" },
          [
            "Share code: ",
            el("span", { class: "share-code" }, [s.shareCode]),
          ],
        ),
      ]);
      studentList.appendChild(item);
    }
  }

  // ---- Main panel: read-only behavior table ----
  const mainPanel = el("div", { class: "panel" });
  main.appendChild(mainPanel);

  async function renderMain() {
    mainPanel.innerHTML = "";

    if (!selected) {
      mainPanel.appendChild(
        el("div", { class: "empty-state" }, [
          el("strong", {}, ["Add a student to begin"]),
          "Create a student record on the left, then share the code with their teacher.",
        ]),
      );
      return;
    }

    const dateInput = el("input", {
      type: "date",
      value: mondayISO,
      class: "field__input",
    }) as HTMLInputElement;
    const dayModeSelect = el(
      "select",
      { class: "field__select" },
      [
        el(
          "option",
          dayMode === "weekdays" ? { value: "weekdays", selected: "true" } : { value: "weekdays" },
          ["Mon–Fri"],
        ),
        el(
          "option",
          dayMode === "fullWeek" ? { value: "fullWeek", selected: "true" } : { value: "fullWeek" },
          ["Mon–Sat"],
        ),
      ],
    ) as HTMLSelectElement;
    const prevBtn = el(
      "button",
      { type: "button", class: "btn btn--small btn--outline" },
      ["← Prev"],
    );
    const nextBtn = el(
      "button",
      { type: "button", class: "btn btn--small btn--outline" },
      ["Next →"],
    );

    dateInput.addEventListener("change", () => {
      const d = parseISODateLocal(dateInput.value);
      mondayISO = formatDateISO(getMondayOfWeek(d));
      void renderMain();
    });
    dayModeSelect.addEventListener("change", () => {
      dayMode = dayModeSelect.value as DayMode;
      void renderMain();
    });
    prevBtn.addEventListener("click", () => {
      const m = parseISODateLocal(mondayISO);
      mondayISO = formatDateISO(addDays(m, -7));
      void renderMain();
    });
    nextBtn.addEventListener("click", () => {
      const m = parseISODateLocal(mondayISO);
      mondayISO = formatDateISO(addDays(m, 7));
      void renderMain();
    });

    const navBar = el(
      "div",
      {
        style:
          "display:flex;flex-wrap:wrap;align-items:end;gap:12px;margin-bottom:18px;",
      },
      [
        el("div", { class: "field", style: "flex:0 0 auto;" }, [
          el("label", { class: "field__label" }, ["Week of (any date)"]),
          dateInput,
        ]),
        el("div", { class: "field", style: "flex:0 0 auto;" }, [
          el("label", { class: "field__label" }, ["Days"]),
          dayModeSelect,
        ]),
        el(
          "div",
          { style: "display:flex;gap:8px;margin-left:auto;" },
          [prevBtn, nextBtn],
        ),
      ],
    );

    mainPanel.appendChild(navBar);

    const headerEl = el("div", { class: "week-card__header" }, [
      el("h2", { class: "week-card__title" }, [
        `${selected.name} — Week of ${formatDateMDY(parseISODateLocal(mondayISO))}`,
      ]),
    ]);
    mainPanel.appendChild(headerEl);

    const monday = parseISODateLocal(mondayISO);
    const dates = buildWeekDates(monday, dayMode);
    const fromISO = formatDateISO(dates[0]);
    const toISO = formatDateISO(dates[dates.length - 1]);

    let entries: Entry[] = [];
    try {
      const result = await api.listEntries(selected.id, fromISO, toISO);
      entries = result.entries;
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : "Could not load entries.";
      mainPanel.appendChild(el("div", { class: "alert alert--error" }, [msg]));
      return;
    }
    const byDate = new Map<string, Entry>();
    for (const e of entries) byDate.set(e.date, e);

    const table = el("table", { class: "tracker-table" });
    const thead = el("thead", {}, [
      el("tr", {}, [
        el("th", {}, ["Date"]),
        el("th", {}, [el("u", {}, ["Listened"]), " the First Time?"]),
        el("th", {}, ["Stayed in Seat?"]),
        el("th", {}, ["Initials"]),
        el("th", {}, ["Notes"]),
      ]),
    ]);
    table.appendChild(thead);
    const tbody = el("tbody");
    for (const date of dates) {
      const iso = formatDateISO(date);
      const e = byDate.get(iso);
      const tr = el("tr", {}, [
        el("td", { class: "date-cell" }, [
          el("strong", {}, [WEEKDAY[date.getDay()]]),
          el("br"),
          formatDateMDY(date),
        ]),
        el("td", {}, [pill(e?.listened ?? null)]),
        el("td", {}, [pill(e?.stayedInSeat ?? null)]),
        el(
          "td",
          { style: "font-family:ui-monospace,Menlo,Consolas,monospace" },
          [e?.teacherInitials ?? "—"],
        ),
        el(
          "td",
          { style: "font-size:13px" },
          [e?.notes ?? ""],
        ),
      ]);
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    mainPanel.appendChild(table);

    if (entries.length === 0) {
      mainPanel.appendChild(
        el(
          "p",
          { class: "field__hint", style: "margin-top:14px;text-align:center;" },
          ["No entries for this week yet."],
        ),
      );
    }
  }

  function pill(v: "yes" | "no" | null): HTMLElement {
    if (v === "yes") return el("span", { class: "value-pill value-pill--yes" }, ["Yes"]);
    if (v === "no") return el("span", { class: "value-pill value-pill--no" }, ["No"]);
    return el("span", { class: "value-pill value-pill--blank" }, ["—"]);
  }

  // ---- Initial load ----
  try {
    const { students: list } = await api.listStudents();
    students = list;
    if (students.length > 0) selected = students[0];
  } catch {
    // ignore
  }
  renderSidebar();
  await renderMain();
}
