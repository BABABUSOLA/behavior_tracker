// pages/class.ts
// Teacher dashboard: pick a student, view a week, edit each row.

import { ApiError, api, type Entry, type Student, type YesNo } from "../api.ts";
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

export async function renderClass(): Promise<void> {
  const me = await ensureAuth("teacher");
  if (!me) return;

  const root = clearRoot();
  root.appendChild(await buildNav());
  root.appendChild(
    pageHeader(
      "Teacher Dashboard",
      "My Class",
      "Fill in each row and save. Parents will be notified about every change.",
    ),
  );

  // Layout: sidebar + main content
  const sidebar = el("aside", {});
  const main = el("section", {});
  const grid = el("div", { class: "dashboard-grid" }, [sidebar, main]);
  root.appendChild(grid);

  // ---- State ----
  let students: Student[] = [];
  let selected: Student | null = null;
  let mondayISO: string = formatDateISO(getMondayOfWeek(new Date()));
  let dayMode: DayMode = "weekdays";

  // ---- Sidebar elements ----
  const studentListWrap = el("ul", { class: "student-list" });
  const linkInput = el("input", {
    type: "text",
    placeholder: "Share code (e.g. AB23CD9)",
    maxlength: "16",
  }) as HTMLInputElement;
  const linkBtn = el(
    "button",
    { type: "button", class: "btn btn--primary btn--small" },
    ["Link"],
  ) as HTMLButtonElement;
  const linkAlert = el("div", { class: "alert alert--error", hidden: "true" });

  const sidebarPanel = el("div", { class: "panel" }, [
    el("h3", {}, ["My students"]),
    studentListWrap,
    el("p", { class: "field__hint", style: "margin-top:14px" }, [
      "Link to a student using a share code from their parent.",
    ]),
    linkAlert,
    el("div", { class: "inline-form" }, [linkInput, linkBtn]),
  ]);
  sidebar.appendChild(sidebarPanel);

  // ---- Main panel ----
  const mainPanel = el("div", { class: "panel" });
  main.appendChild(mainPanel);

  // ---- Sidebar logic ----
  function renderStudentList() {
    studentListWrap.innerHTML = "";
    if (students.length === 0) {
      studentListWrap.appendChild(
        el("p", { class: "field__hint" }, [
          "No students yet — link one with a share code below.",
        ]),
      );
      return;
    }
    for (const s of students) {
      const btn = el(
        "button",
        {
          type: "button",
          class: selected && selected.id === s.id ? "is-active" : "",
        },
        ["Open"],
      ) as HTMLButtonElement;
      btn.addEventListener("click", () => {
        selected = s;
        renderStudentList();
        renderMain();
      });
      const item = el("li", { class: "student-list__item" }, [
        el("div", { class: "student-list__row" }, [
          el("strong", {}, [s.name]),
          btn,
        ]),
        el("div", { class: "student-list__meta" }, [
          `Parent: ${s.parent.name}`,
        ]),
      ]);
      studentListWrap.appendChild(item);
    }
  }

  linkBtn.addEventListener("click", async () => {
    const code = linkInput.value.trim();
    if (!code) return;
    linkAlert.setAttribute("hidden", "true");
    linkBtn.disabled = true;
    try {
      const { student } = await api.linkStudent({ shareCode: code });
      students = [student, ...students.filter((s) => s.id !== student.id)];
      selected = student;
      linkInput.value = "";
      renderStudentList();
      renderMain();
    } catch (err) {
      linkAlert.textContent =
        err instanceof ApiError ? err.message : "Could not link student.";
      linkAlert.removeAttribute("hidden");
    } finally {
      linkBtn.disabled = false;
    }
  });

  // ---- Main panel logic ----
  async function renderMain() {
    mainPanel.innerHTML = "";

    if (!selected) {
      mainPanel.appendChild(
        el("div", { class: "empty-state" }, [
          el("strong", {}, ["Pick a student to begin"]),
          "Once you've linked at least one student you'll see their weekly sheet here.",
        ]),
      );
      return;
    }

    // Week navigator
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
          {
            style: "display:flex;gap:8px;margin-left:auto;",
          },
          [prevBtn, nextBtn],
        ),
      ],
    );

    const headerEl = el("div", { class: "week-card__header" }, [
      el("h2", { class: "week-card__title" }, [
        `${selected.name} — Week of ${formatDateMDY(parseISODateLocal(mondayISO))}`,
      ]),
      el("p", { class: "week-card__subtitle" }, [
        `Parent: ${selected.parent.name}`,
      ]),
    ]);

    mainPanel.appendChild(navBar);
    mainPanel.appendChild(headerEl);

    // Build dates
    const monday = parseISODateLocal(mondayISO);
    const dates = buildWeekDates(monday, dayMode);
    const fromISO = formatDateISO(dates[0]);
    const toISO = formatDateISO(dates[dates.length - 1]);

    let entries: Entry[] = [];
    try {
      const result = await api.listEntries(selected.id, fromISO, toISO);
      entries = result.entries;
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : "Could not load entries.";
      mainPanel.appendChild(
        el("div", { class: "alert alert--error" }, [msg]),
      );
      return;
    }
    const byDate = new Map<string, Entry>();
    for (const e of entries) byDate.set(e.date, e);

    const table = el("table", { class: "tracker-table editable-table" });
    const thead = el("thead", {}, [
      el("tr", {}, [
        el("th", {}, ["Date"]),
        el("th", {}, [
          el("u", {}, ["Listened"]),
          " the First Time?",
        ]),
        el("th", {}, ["Stayed in Seat?"]),
        el("th", {}, ["Initials"]),
        el("th", {}, ["Notes"]),
        el("th", {}, [""]),
      ]),
    ]);
    table.appendChild(thead);
    const tbody = el("tbody");
    table.appendChild(tbody);

    for (const date of dates) {
      const iso = formatDateISO(date);
      const existing = byDate.get(iso);

      const listenedSel = makeYesNoSelect(existing?.listened ?? null);
      const stayedSel = makeYesNoSelect(existing?.stayedInSeat ?? null);
      const initialsInput = el("input", {
        type: "text",
        class: "cell-input",
        maxlength: "8",
        placeholder: "—",
        value: existing?.teacherInitials ?? "",
      }) as HTMLInputElement;
      const notesInput = el("input", {
        type: "text",
        class: "cell-input",
        maxlength: "200",
        placeholder: "Optional",
        value: existing?.notes ?? "",
      }) as HTMLInputElement;
      const status = el("span", { class: "row-status" });
      const saveBtn = el(
        "button",
        {
          type: "button",
          class: "btn btn--small btn--primary",
          disabled: "true",
        },
        ["Save"],
      ) as HTMLButtonElement;

      function markDirty() {
        status.textContent = "Unsaved";
        status.className = "row-status is-dirty";
        saveBtn.disabled = false;
      }
      [listenedSel, stayedSel, initialsInput, notesInput].forEach((i) =>
        i.addEventListener("input", markDirty),
      );
      [listenedSel, stayedSel].forEach((i) =>
        i.addEventListener("change", markDirty),
      );

      saveBtn.addEventListener("click", async () => {
        saveBtn.disabled = true;
        status.textContent = "Saving…";
        status.className = "row-status";
        try {
          const result = await api.upsertEntry({
            studentId: selected!.id,
            date: iso,
            listened: (listenedSel.value || null) as YesNo | null,
            stayedInSeat: (stayedSel.value || null) as YesNo | null,
            teacherInitials: initialsInput.value.trim() || null,
            notes: notesInput.value.trim() || null,
          });
          byDate.set(iso, result.entry);
          status.textContent = "Saved";
          status.className = "row-status is-saved";
        } catch (err) {
          status.textContent =
            err instanceof ApiError ? err.message : "Failed";
          status.className = "row-status is-dirty";
          saveBtn.disabled = false;
        }
      });

      const tr = el("tr", {}, [
        el("td", { class: "date-cell" }, [
          el("strong", {}, [WEEKDAY[date.getDay()]]),
          el("br"),
          formatDateMDY(date),
        ]),
        el("td", {}, [listenedSel]),
        el("td", {}, [stayedSel]),
        el("td", {}, [initialsInput]),
        el("td", {}, [notesInput]),
        el(
          "td",
          { style: "white-space:nowrap" },
          [
            el(
              "div",
              { class: "row-actions" },
              [saveBtn, status],
            ),
          ],
        ),
      ]);
      tbody.appendChild(tr);
    }

    mainPanel.appendChild(table);
  }

  function makeYesNoSelect(value: YesNo | null): HTMLSelectElement {
    const sel = el(
      "select",
      { class: "cell-input" },
      [
        el("option", { value: "" }, ["—"]),
        el("option", { value: "yes" }, ["Yes"]),
        el("option", { value: "no" }, ["No"]),
      ],
    ) as HTMLSelectElement;
    sel.value = value ?? "";
    return sel;
  }

  // ---- Initial load ----
  try {
    const { students: list } = await api.listStudents();
    students = list;
    if (students.length > 0) selected = students[0];
  } catch {
    // tolerated; renderMain will display the empty state
  }
  renderStudentList();
  await renderMain();
}
