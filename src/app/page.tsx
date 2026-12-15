import { Suspense } from "react";
import { connection } from "next/server";
import BookingFlow from "./BookingFlow";
import { addDays, MAX_DAYS_AHEAD, nowInClinic } from "@/lib/slots";

export default function Home() {
  return (
    <main className="mx-auto w-full max-w-md flex-1 px-4 py-6">
      <h1 className="text-3xl font-bold text-slate-900">Book an appointment</h1>
      <p className="mt-2 text-lg text-slate-700">
        Monday to Saturday, 9 AM to 5 PM. Each appointment is 15 minutes.
      </p>
      <Suspense fallback={<p className="mt-8 text-lg text-slate-600">Loading…</p>}>
        <BookingWindow />
      </Suspense>
    </main>
  );
}

// "Today" must be worked out per request (clinic time), not baked in at build time.
async function BookingWindow() {
  await connection();
  const today = nowInClinic().date;
  return <BookingFlow today={today} maxDate={addDays(today, MAX_DAYS_AHEAD)} />;
}
