"use client";

import { useRouter } from "next/navigation";

/** Date box that opens the chosen day's queue (/staff?date=YYYY-MM-DD). */
export default function DayPicker({ value, min, max }: { value: string; min: string; max: string }) {
  const router = useRouter();

  return (
    <div>
      <label htmlFor="day" className="sr-only">
        Choose a day
      </label>
      <input
        id="day"
        type="date"
        min={min}
        max={max}
        defaultValue={value}
        onChange={(e) => {
          const d = e.target.value;
          if (d) router.push(`/staff?date=${d}`);
        }}
        className="block min-h-14 w-full rounded-xl border-2 border-slate-400 bg-white px-4 text-lg text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-200"
      />
    </div>
  );
}
