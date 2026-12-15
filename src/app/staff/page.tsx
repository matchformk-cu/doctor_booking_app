import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { supabaseSession } from "@/lib/supabase-session";
import {
  addDays,
  formatDate,
  formatShortDate,
  formatTime,
  isSunday,
  isValidDateString,
  MAX_DAYS_AHEAD,
  nowInClinic,
  SLOT_MINUTES,
} from "@/lib/slots";
import AutoRefresh from "./AutoRefresh";
import DayPicker from "./DayPicker";
import { logOut } from "./actions";

export const metadata: Metadata = {
  title: "Clinic queue",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

export default function StaffQueuePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold text-slate-900">Clinic queue</h1>
        <form action={logOut}>
          <button type="submit" className={secondaryButton}>
            Log out
          </button>
        </form>
      </div>
      <Suspense fallback={<p className="mt-8 text-lg text-slate-600">Loading queue…</p>}>
        <Queue searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

type Row = { id: string; slot_time: string; patient_name: string; patient_phone: string };

async function Queue({ searchParams }: { searchParams: SearchParams }) {
  const supabase = await supabaseSession();

  const { data: auth } = await supabase.auth.getClaims();
  if (!auth?.claims) {
    return (
      <p className="mt-8 text-lg">
        Please{" "}
        <Link href="/staff/login" className="font-semibold text-blue-800 underline">
          sign in
        </Link>
        .
      </p>
    );
  }

  // Ask the database whether this login is on the staff list.
  const { data: isStaff } = await supabase.rpc("is_staff");
  if (isStaff !== true) {
    return (
      <p role="alert" className={`${errorClass} mt-8`}>
        Not authorised. This login is not on the staff list. Ask the clinic admin to add you.
      </p>
    );
  }

  // Which day to show: ?date=YYYY-MM-DD, limited to today .. today + 30 days. Anything else -> today.
  const now = nowInClinic();
  const today = now.date;
  const lastDay = addDays(today, MAX_DAYS_AHEAD);
  const asked = (await searchParams).date;
  const askedDate = typeof asked === "string" ? asked : "";
  const inRange = isValidDateString(askedDate) && askedDate >= today && askedDate <= lastDay;
  const day = inRange ? askedDate : today;
  const ignoredDate = askedDate !== "" && !inRange;
  const isToday = day === today;

  // The chosen day's bookings, plus every booking date in the 30-day window (for the upcoming list).
  const [dayResult, upcomingResult] = await Promise.all([
    supabase
      .from("bookings")
      .select("id, slot_time, patient_name, patient_phone")
      .eq("slot_date", day)
      .order("slot_time", { ascending: true }),
    supabase
      .from("bookings")
      .select("slot_date")
      .gte("slot_date", today)
      .lte("slot_date", lastDay)
      .order("slot_date", { ascending: true }),
  ]);

  if (dayResult.error || upcomingResult.error) {
    const e = dayResult.error ?? upcomingResult.error;
    console.error("Queue load failed:", e?.code, e?.message);
    return (
      <p role="alert" className={`${errorClass} mt-8`}>
        Sorry, the queue couldn&apos;t be loaded. It will try again in a minute.
        <AutoRefresh />
      </p>
    );
  }

  const rows = (dayResult.data ?? []) as Row[];
  const countsByDay = new Map<string, number>();
  for (const { slot_date } of upcomingResult.data ?? []) {
    countsByDay.set(slot_date, (countsByDay.get(slot_date) ?? 0) + 1);
  }

  // Previous / next open day (Sundays skipped), within the window.
  const step = (from: string, dir: 1 | -1) => {
    let d = addDays(from, dir);
    if (isSunday(d)) d = addDays(d, dir);
    return d >= today && d <= lastDay ? d : null;
  };
  const prevDay = step(day, -1);
  const nextDay = step(day, 1);

  // Now / Next / Past only make sense for today.
  const minutesOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const isOver = (t: string) => isToday && minutesOf(t) + SLOT_MINUTES <= now.minutes;
  const currentId = isToday ? rows.find((r) => !isOver(r.slot_time))?.id : undefined;

  return (
    <div className="mt-6">
      <AutoRefresh seconds={60} />

      {/* Day controls */}
      <nav aria-label="Choose day" className="space-y-3">
        <div className="grid grid-cols-3 gap-2">
          <DayLink date={prevDay} label="◀ Prev" />
          {isToday ? (
            <span className={`${dayButton} border-slate-300 bg-slate-100 text-slate-500`} aria-current="date">
              Today
            </span>
          ) : (
            <Link href="/staff" className={`${dayButton} border-blue-700 bg-white text-blue-800`}>
              Today
            </Link>
          )}
          <DayLink date={nextDay} label="Next ▶" />
        </div>
        <DayPicker key={day} value={day} min={today} max={lastDay} />
      </nav>

      {ignoredDate && (
        <p className={`${errorClass} mt-4`}>
          That date can&apos;t be shown (only today up to {MAX_DAYS_AHEAD} days ahead), so here is today.
        </p>
      )}

      {/* Chosen day */}
      <section className="mt-6" aria-live="polite">
        <h2 className="text-2xl font-bold text-slate-900">
          {isToday ? "Today" : formatShortDate(day)}
        </h2>
        <p className="text-lg text-slate-700">{formatDate(day)}</p>
        <p className="mt-2 text-xl font-semibold text-slate-900">
          {isSunday(day)
            ? "Clinic closed on Sundays."
            : rows.length === 0
              ? "No bookings on this day."
              : `${rows.length} booking${rows.length === 1 ? "" : "s"}`}
        </p>

        {rows.length > 0 && (
          <ol className="mt-4 space-y-3">
            {rows.map((r) => {
              const time = r.slot_time.slice(0, 5);
              const over = isOver(time);
              const current = r.id === currentId;
              const started = minutesOf(time) <= now.minutes;
              return (
                <li
                  key={r.id}
                  className={`rounded-2xl border-2 p-4 ${
                    current
                      ? "border-blue-700 bg-blue-50"
                      : over
                        ? "border-slate-200 bg-slate-100 text-slate-500"
                        : "border-slate-300 bg-white"
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="text-2xl font-bold">{formatTime(time)}</span>
                    {current && (
                      <span className="rounded-full bg-blue-700 px-3 py-1 text-base font-bold text-white">
                        {started ? "Now" : "Next"}
                      </span>
                    )}
                    {over && <span className="text-base font-semibold">Past</span>}
                  </div>
                  <p className="mt-1 text-xl font-semibold break-words">{r.patient_name}</p>
                  <a
                    href={`tel:${r.patient_phone}`}
                    className={`mt-3 flex min-h-12 items-center justify-center rounded-xl border-2 text-lg font-semibold ${
                      over
                        ? "border-slate-300 text-slate-500"
                        : "border-blue-700 text-blue-800 active:bg-blue-50"
                    }`}
                  >
                    Call {formatPhone(r.patient_phone)}
                  </a>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* Upcoming: only days that have bookings */}
      <section className="mt-10">
        <h2 className="text-2xl font-bold text-slate-900">Upcoming bookings</h2>
        <p className="text-lg text-slate-700">Next {MAX_DAYS_AHEAD} days</p>
        {countsByDay.size === 0 ? (
          <p className="mt-3 text-lg text-slate-700">No bookings in the next {MAX_DAYS_AHEAD} days.</p>
        ) : (
          <ul className="mt-3 space-y-2">
            {[...countsByDay].map(([d, count]) => {
              const selected = d === day;
              return (
                <li key={d}>
                  <Link
                    href={d === today ? "/staff" : `/staff?date=${d}`}
                    aria-current={selected ? "date" : undefined}
                    className={`flex min-h-14 items-center justify-between rounded-xl border-2 px-4 text-lg ${
                      selected
                        ? "border-blue-700 bg-blue-50 font-bold text-blue-900"
                        : "border-slate-300 bg-white font-semibold text-slate-900 active:bg-slate-100"
                    }`}
                  >
                    <span>{d === today ? `Today (${formatShortDate(d)})` : formatShortDate(d)}</span>
                    <span>
                      {count} booking{count === 1 ? "" : "s"}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <p className="mt-6 text-base text-slate-600">Updates every minute.</p>
    </div>
  );
}

function DayLink({ date, label }: { date: string | null; label: string }) {
  if (!date) {
    return (
      <span className={`${dayButton} border-slate-200 bg-slate-100 text-slate-400`} aria-disabled="true">
        {label}
      </span>
    );
  }
  return (
    <Link href={`/staff?date=${date}`} className={`${dayButton} border-blue-700 bg-white text-blue-800 active:bg-blue-50`}>
      {label}
    </Link>
  );
}

/** "9876543210" -> "98765 43210"; other formats shown as stored. */
function formatPhone(phone: string): string {
  return /^[0-9]{10}$/.test(phone) ? `${phone.slice(0, 5)} ${phone.slice(5)}` : phone;
}

const dayButton = "flex min-h-14 items-center justify-center rounded-xl border-2 text-lg font-semibold";
const secondaryButton =
  "min-h-12 rounded-xl border-2 border-slate-400 bg-white px-4 text-lg font-semibold text-slate-900 active:bg-slate-100";
const errorClass = "rounded-xl bg-red-50 p-4 text-lg font-medium text-red-800";
