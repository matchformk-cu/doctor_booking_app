import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { supabaseSession } from "@/lib/supabase-session";
import { formatDate, formatTime, nowInClinic, SLOT_MINUTES } from "@/lib/slots";
import AutoRefresh from "./AutoRefresh";
import { logOut } from "./actions";

export const metadata: Metadata = {
  title: "Today's queue",
  robots: { index: false, follow: false },
};

export default function StaffQueuePage() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6">
      <div className="flex items-center justify-between gap-4">
        <h1 className="text-3xl font-bold text-slate-900">Today&apos;s queue</h1>
        <form action={logOut}>
          <button
            type="submit"
            className="min-h-12 rounded-xl border-2 border-slate-400 bg-white px-4 text-lg font-semibold text-slate-900 active:bg-slate-100"
          >
            Log out
          </button>
        </form>
      </div>
      <Suspense fallback={<p className="mt-8 text-lg text-slate-600">Loading queue…</p>}>
        <Queue />
      </Suspense>
    </main>
  );
}

type Row = { id: string; slot_time: string; patient_name: string; patient_phone: string };

async function Queue() {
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
      <p role="alert" className="mt-8 rounded-xl bg-red-50 p-4 text-lg font-medium text-red-800">
        Not authorised. This login is not on the staff list. Ask the clinic admin to add you.
      </p>
    );
  }

  const now = nowInClinic();
  const { data, error } = await supabase
    .from("bookings")
    .select("id, slot_time, patient_name, patient_phone")
    .eq("slot_date", now.date)
    .order("slot_time", { ascending: true });

  if (error) {
    console.error("Queue load failed:", error.code, error.message);
    return (
      <p role="alert" className="mt-8 rounded-xl bg-red-50 p-4 text-lg font-medium text-red-800">
        Sorry, the queue couldn&apos;t be loaded. It will try again in a minute.
        <AutoRefresh />
      </p>
    );
  }

  const rows = (data ?? []) as Row[];
  const minutesOf = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
  const isOver = (t: string) => minutesOf(t) + SLOT_MINUTES <= now.minutes;
  const currentId = rows.find((r) => !isOver(r.slot_time))?.id;

  return (
    <section className="mt-6">
      <AutoRefresh seconds={60} />
      <p className="text-lg text-slate-700">{formatDate(now.date)}</p>
      <p className="mt-1 text-xl font-semibold text-slate-900">
        {rows.length === 0
          ? "No bookings today."
          : `${rows.length} booking${rows.length === 1 ? "" : "s"} today`}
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
      <p className="mt-6 text-base text-slate-600">Updates every minute.</p>
    </section>
  );
}

/** "9876543210" -> "98765 43210"; other formats shown as stored. */
function formatPhone(phone: string): string {
  return /^[0-9]{10}$/.test(phone) ? `${phone.slice(0, 5)} ${phone.slice(5)}` : phone;
}
