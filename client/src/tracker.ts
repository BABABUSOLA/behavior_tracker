// tracker.ts
// Pure logic for generating behavior-tracking week tables.
// All date math is done in local time so that the dates the user picks
// match the dates that get displayed on the sheet.

export type DayMode = "weekdays" | "fullWeek";
export type ViewMode = "single" | "week";

export interface TrackerOptions {
  /** The reference date the user picked (any day of the target week). */
  date: Date;
  /** "single" shows only the picked date; "week" shows the full week. */
  viewMode: ViewMode;
  /** "weekdays" = Mon–Fri, "fullWeek" = Mon–Sat. */
  dayMode: DayMode;
  /** How many consecutive weeks to render. Only meaningful when viewMode === "week". */
  weeks: number;
  /** Optional title written above each table (e.g. student name). */
  studentName?: string;
}

const WEEKDAY_NAMES = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

/**
 * Returns the Monday of the week containing `d`.
 * Uses local time so the result reflects the user's calendar.
 */
export function getMondayOfWeek(d: Date): Date {
  const result = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const day = result.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  // Days to subtract to land on Monday. Sunday (0) -> 6, Monday (1) -> 0, etc.
  const diff = (day + 6) % 7;
  result.setDate(result.getDate() - diff);
  return result;
}

/** Adds `n` days to `d` and returns a new Date (no mutation). */
export function addDays(d: Date, n: number): Date {
  const result = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  result.setDate(result.getDate() + n);
  return result;
}

/** Format a date as MM/DD/YYYY. */
export function formatDateMDY(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  const yyyy = d.getFullYear();
  return `${mm}/${dd}/${yyyy}`;
}

/** Format a date as YYYY-MM-DD (used by <input type="date">). */
export function formatDateISO(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/** Parse YYYY-MM-DD as a local date (avoids the UTC pitfall of `new Date("2026-04-29")`). */
export function parseISODateLocal(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, (m ?? 1) - 1, d ?? 1);
}

/** Returns the dates for one week starting on `monday`, respecting day mode. */
export function buildWeekDates(monday: Date, dayMode: DayMode): Date[] {
  const count = dayMode === "weekdays" ? 5 : 6;
  const dates: Date[] = [];
  for (let i = 0; i < count; i++) {
    dates.push(addDays(monday, i));
  }
  return dates;
}

/** Build the list of all weeks (each week is an array of Dates) for the requested options. */
export function buildAllWeeks(options: TrackerOptions): Date[][] {
  if (options.viewMode === "single") {
    // A single-day "tracker" is really a one-row table.
    return [[options.date]];
  }
  const firstMonday = getMondayOfWeek(options.date);
  const weeks: Date[][] = [];
  const total = Math.max(1, options.weeks);
  for (let w = 0; w < total; w++) {
    const monday = addDays(firstMonday, w * 7);
    weeks.push(buildWeekDates(monday, options.dayMode));
  }
  return weeks;
}

/** Format a date range like "Mar 30 – Apr 3, 2026" for table captions. */
function formatRange(dates: Date[]): string {
  if (dates.length === 0) return "";
  const first = dates[0];
  const last = dates[dates.length - 1];
  const monthFmt = new Intl.DateTimeFormat("en-US", { month: "short" });
  const firstStr = `${monthFmt.format(first)} ${first.getDate()}`;
  const sameMonth =
    first.getMonth() === last.getMonth() && first.getFullYear() === last.getFullYear();
  const lastStr = sameMonth
    ? `${last.getDate()}`
    : `${monthFmt.format(last)} ${last.getDate()}`;
  return `${firstStr} – ${lastStr}, ${last.getFullYear()}`;
}

/** Build a single table element for a week (or a single date). */
function buildTable(dates: Date[], options: TrackerOptions): HTMLElement {
  const wrapper = document.createElement("section");
  wrapper.className = "week-card";

  const header = document.createElement("header");
  header.className = "week-card__header";

  const title = document.createElement("h2");
  title.className = "week-card__title";
  title.textContent =
    options.viewMode === "single"
      ? `Daily Sheet — ${formatDateMDY(dates[0])}`
      : `Week of ${formatRange(dates)}`;
  header.appendChild(title);

  if (options.studentName && options.studentName.trim().length > 0) {
    const sub = document.createElement("p");
    sub.className = "week-card__subtitle";
    sub.textContent = options.studentName.trim();
    header.appendChild(sub);
  }

  wrapper.appendChild(header);

  const table = document.createElement("table");
  table.className = "tracker-table";

  const thead = document.createElement("thead");
  const headRow = document.createElement("tr");
  for (const colName of [
    "Date",
    "Listened the First Time?",
    "Stayed in My Seat?",
    "Teacher Initials",
  ]) {
    const th = document.createElement("th");
    th.scope = "col";
    if (colName === "Listened the First Time?") {
      // Match the original styling where "Listened" is underlined.
      const u = document.createElement("u");
      u.textContent = "Listened";
      th.appendChild(u);
      th.appendChild(document.createTextNode(" the First Time?"));
    } else {
      th.textContent = colName;
    }
    headRow.appendChild(th);
  }
  thead.appendChild(headRow);
  table.appendChild(thead);

  const tbody = document.createElement("tbody");
  for (const date of dates) {
    const tr = document.createElement("tr");

    const dateCell = document.createElement("td");
    dateCell.className = "date-cell";
    const weekday = document.createElement("strong");
    weekday.textContent = WEEKDAY_NAMES[date.getDay()];
    const br = document.createElement("br");
    const dateText = document.createTextNode(formatDateMDY(date));
    dateCell.appendChild(weekday);
    dateCell.appendChild(br);
    dateCell.appendChild(dateText);
    tr.appendChild(dateCell);

    // Three blank fillable cells.
    for (let i = 0; i < 3; i++) {
      const td = document.createElement("td");
      td.className = "blank-cell";
      tr.appendChild(td);
    }

    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  wrapper.appendChild(table);

  return wrapper;
}

/** Render all the week tables into a container, replacing previous output. */
export function renderTracker(container: HTMLElement, options: TrackerOptions): void {
  container.innerHTML = "";
  const weeks = buildAllWeeks(options);
  for (const week of weeks) {
    container.appendChild(buildTable(week, options));
  }
}
