// pages/home.ts
// The existing tracker page, preserved verbatim. The only addition is the
// shared top-nav above the original site-header. Everything below the nav
// is the original UI.

import {
  type DayMode,
  type ViewMode,
  type TrackerOptions,
  formatDateISO,
  parseISODateLocal,
  renderTracker,
} from "../tracker.ts";
import { buildNav, clearRoot, el } from "../ui.ts";

export async function renderHome(): Promise<void> {
  const root = clearRoot();
  root.appendChild(await buildNav());

  const today = new Date();
  const todayISO = formatDateISO(today);

  // ---- HEADER (unchanged) ----
  const header = el("header", { class: "site-header" }, [
    el("div", { class: "site-header__inner" }, [
      el("p", { class: "site-header__eyebrow" }, ["Classroom Tools"]),
      el("h1", { class: "site-header__title" }, ["Behavior Tracker"]),
      el("p", { class: "site-header__lede" }, [
        "Generate clean, printable weekly behavior sheets. Pick a date, choose a view, and print.",
      ]),
    ]),
  ]);

  // ---- CONTROLS (unchanged) ----
  const dateInput = el("input", {
    type: "date",
    id: "date-input",
    value: todayISO,
    class: "control__input",
  }) as HTMLInputElement;

  const studentInput = el("input", {
    type: "text",
    id: "student-input",
    placeholder: "Optional",
    class: "control__input",
    maxlength: "60",
  }) as HTMLInputElement;

  const viewModeSelect = el("select", { id: "view-mode", class: "control__input" }, [
    el("option", { value: "week" }, ["Full week"]),
    el("option", { value: "single" }, ["Single day"]),
  ]) as HTMLSelectElement;

  const dayModeSelect = el("select", { id: "day-mode", class: "control__input" }, [
    el("option", { value: "weekdays" }, ["Working days (Mon–Fri)"]),
    el("option", { value: "fullWeek" }, ["Full week (Mon–Sat)"]),
  ]) as HTMLSelectElement;

  const weeksInput = el("input", {
    type: "number",
    id: "weeks-input",
    min: "1",
    max: "12",
    value: "1",
    class: "control__input",
  }) as HTMLInputElement;

  const printButton = el(
    "button",
    { type: "button", id: "print-btn", class: "btn btn--ghost" },
    ["Print"],
  ) as HTMLButtonElement;

  const weeksField = el("label", { class: "control", id: "weeks-field" }, [
    el("span", { class: "control__label" }, ["Number of weeks"]),
    weeksInput,
  ]);

  const controls = el("section", { class: "controls", "aria-label": "Sheet options" }, [
    el("div", { class: "controls__grid" }, [
      el("label", { class: "control" }, [
        el("span", { class: "control__label" }, ["Date"]),
        dateInput,
      ]),
      el("label", { class: "control" }, [
        el("span", { class: "control__label" }, ["View"]),
        viewModeSelect,
      ]),
      el("label", { class: "control" }, [
        el("span", { class: "control__label" }, ["Days shown"]),
        dayModeSelect,
      ]),
      weeksField,
      el("label", { class: "control" }, [
        el("span", { class: "control__label" }, ["Student name"]),
        studentInput,
      ]),
    ]),
    el("div", { class: "controls__actions" }, [printButton]),
  ]);

  // ---- OUTPUT ----
  const output = el("main", { class: "tracker-output", id: "tracker-output" });

  root.append(header, controls, output);

  // ---- WIRING (unchanged) ----
  function readOptions(): TrackerOptions {
    const isoVal = dateInput.value || todayISO;
    const date = parseISODateLocal(isoVal);
    const viewMode = viewModeSelect.value as ViewMode;
    const dayMode = dayModeSelect.value as DayMode;
    const weeks = Math.max(1, Math.min(12, Number(weeksInput.value) || 1));
    return {
      date,
      viewMode,
      dayMode,
      weeks,
      studentName: studentInput.value,
    };
  }

  function update(): void {
    const isWeek = viewModeSelect.value === "week";
    weeksField.classList.toggle("control--hidden", !isWeek);
    renderTracker(output, readOptions());
  }

  for (const input of [dateInput, viewModeSelect, dayModeSelect, weeksInput, studentInput]) {
    input.addEventListener("change", update);
    input.addEventListener("input", update);
  }

  printButton.addEventListener("click", () => window.print());

  update();
}
