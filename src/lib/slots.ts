// Slot rules for the clinic. Pure functions: safe to use on server and in the browser.
// The database enforces the same rules (see supabase/migrations/).

export const CLINIC_TIME_ZONE = "Asia/Kolkata";
export const SLOT_MINUTES = 15;
export const OPEN_HOUR = 9; // first slot 09:00
export const CLOSE_HOUR = 17; // last slot starts 16:45
export const MAX_DAYS_AHEAD = 30;
// Enforced by the database (0003_phone_limit.sql, max_upcoming). Keep the two in sync.
export const MAX_UPCOMING_PER_PHONE = 2;

/** All slot start times in a day, as "HH:MM" (09:00 ... 16:45). */
export function allSlotTimes(): string[] {
  const times: string[] = [];
  for (let m = OPEN_HOUR * 60; m < CLOSE_HOUR * 60; m += SLOT_MINUTES) {
    times.push(`${pad(Math.floor(m / 60))}:${pad(m % 60)}`);
  }
  return times;
}

/** Current date ("YYYY-MM-DD") and minutes since midnight at the clinic. */
export function nowInClinic(now: Date = new Date()): { date: string; minutes: number } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: CLINIC_TIME_ZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    date: `${get("year")}-${get("month")}-${get("day")}`,
    minutes: Number(get("hour")) * 60 + Number(get("minute")),
  };
}

/** Add whole days to a "YYYY-MM-DD" date. */
export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function isValidDateString(date: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return false;
  const d = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === date;
}

export function isSunday(date: string): boolean {
  return new Date(`${date}T00:00:00Z`).getUTCDay() === 0;
}

export type DateProblem = "invalid" | "past" | "too-far" | "sunday";

/** Why a date can't be booked, or null if it can. */
export function dateProblem(date: string, now: Date = new Date()): DateProblem | null {
  if (!isValidDateString(date)) return "invalid";
  const today = nowInClinic(now).date;
  if (date < today) return "past";
  if (date > addDays(today, MAX_DAYS_AHEAD)) return "too-far";
  if (isSunday(date)) return "sunday";
  return null;
}

export function isValidSlotTime(time: string): boolean {
  return allSlotTimes().includes(time);
}

/** True if the slot has already started (only possible for today). */
export function isPastSlot(date: string, time: string, now: Date = new Date()): boolean {
  const clinic = nowInClinic(now);
  if (date !== clinic.date) return date < clinic.date;
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m <= clinic.minutes;
}

/** "14:30" -> "2:30 PM" */
export function formatTime(time: string): string {
  const [h, m] = time.split(":").map(Number);
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${pad(m)} ${h < 12 ? "AM" : "PM"}`;
}

/** "2026-12-15" -> "Tuesday, 15 December 2026" */
export function formatDate(date: string): string {
  return new Intl.DateTimeFormat("en-IN", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

/** "2026-12-17" -> "Thu 17 Dec" */
export function formatShortDate(date: string): string {
  const d = new Date(`${date}T00:00:00Z`);
  const weekday = new Intl.DateTimeFormat("en-IN", { weekday: "short", timeZone: "UTC" }).format(d);
  const dayMonth = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", timeZone: "UTC" }).format(d);
  return `${weekday} ${dayMonth}`;
}

/** Indian mobile -> "+91XXXXXXXXXX", or null if it isn't one. */
export function normalisePhone(input: string): string | null {
  // Indian mobiles only, stored one way (+91XXXXXXXXXX) so the per-phone limit can't be dodged by retyping.
  // Accepts "98765 43210", "+91 98765-43210", "919876543210", "098765 43210".
  const cleaned = input.trim().replace(/[\s\-().]/g, "");
  const match = cleaned.match(/^(?:\+91|91|0)?([6-9][0-9]{9})$/);
  return match ? `+91${match[1]}` : null;
}

/**
 * What the mobile box keeps as the patient types or pastes: digits only, at most 10.
 * A pasted "+91 98765 43210" or "098765 43210" keeps just the 10-digit number.
 */
export function mobileDigitsFromInput(raw: string): string {
  let digits = raw.replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
}

/** Error to show under the mobile box, or null if it's a valid 10-digit Indian mobile number. */
export function mobileNumberProblem(digits: string): string | null {
  if (digits.length === 0) return "Please enter your mobile number.";
  if (digits.length < 10) {
    return `Mobile number must be 10 digits. You've entered ${digits.length}.`;
  }
  if (!/^[6-9]/.test(digits)) return "Indian mobile numbers start with 6, 7, 8 or 9.";
  return null;
}

/** "+919876543210" or "9876543210" -> "98765 43210"; anything else shown as stored. */
export function formatPhone(phone: string): string {
  const match = phone.match(/^(?:\+91)?([0-9]{5})([0-9]{5})$/);
  return match ? `${match[1]} ${match[2]}` : phone;
}

export function normaliseName(input: string): string | null {
  const cleaned = input.trim().replace(/\s+/g, " ");
  return cleaned.length >= 1 && cleaned.length <= 100 ? cleaned : null;
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}
