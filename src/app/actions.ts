"use server";

// Server Actions are reachable by direct POST, so every input is re-checked here.
// They never return patient names or phone numbers of other people.

import { supabaseServer } from "@/lib/supabase-server";
import {
  allSlotTimes,
  dateProblem,
  isPastSlot,
  isValidSlotTime,
  normaliseName,
  normalisePhone,
  type DateProblem,
} from "@/lib/slots";

export type FreeSlotsResult =
  | { ok: true; date: string; free: string[] }
  | { ok: false; date: string; problem: DateProblem | "server" };

export async function getFreeSlots(date: string): Promise<FreeSlotsResult> {
  const problem = dateProblem(String(date));
  if (problem) return { ok: false, date, problem };

  const { data, error } = await supabaseServer()
    .from("bookings")
    .select("slot_time")
    .eq("slot_date", date);

  if (error) {
    console.error("getFreeSlots failed:", error.message);
    return { ok: false, date, problem: "server" };
  }

  // Postgres returns time as "HH:MM:SS"; compare on "HH:MM".
  const taken = new Set((data ?? []).map((row) => String(row.slot_time).slice(0, 5)));
  const free = allSlotTimes().filter((t) => !taken.has(t) && !isPastSlot(date, t));
  return { ok: true, date, free };
}

export type BookingInput = { date: string; time: string; name: string; phone: string };

export type BookSlotResult =
  | { ok: true; booking: { date: string; time: string; name: string } }
  | { ok: false; error: "taken" | "limit" | "bad-name" | "bad-phone" | "bad-slot" | "server" };

export async function bookSlot(input: BookingInput): Promise<BookSlotResult> {
  const date = String(input?.date ?? "");
  const time = String(input?.time ?? "");
  const name = normaliseName(String(input?.name ?? ""));
  const phone = normalisePhone(String(input?.phone ?? ""));

  if (dateProblem(date) || !isValidSlotTime(time) || isPastSlot(date, time)) {
    return { ok: false, error: "bad-slot" };
  }
  if (!name) return { ok: false, error: "bad-name" };
  if (!phone) return { ok: false, error: "bad-phone" };

  const { error } = await supabaseServer().from("bookings").insert({
    slot_date: date,
    slot_time: time,
    patient_name: name,
    patient_phone: phone,
  });

  if (error) {
    // 23505 = unique_violation: someone else holds this slot. The database decided, not us.
    if (error.code === "23505") return { ok: false, error: "taken" };
    // Raised by the database trigger in 0003_phone_limit.sql: this phone already has the maximum upcoming bookings.
    if (error.code === "P0001" && error.message === "phone_limit_reached") return { ok: false, error: "limit" };
    // 23514 = check_violation: the database refused an invalid slot or detail.
    if (error.code === "23514") return { ok: false, error: "bad-slot" };
    console.error("bookSlot failed:", error.code, error.message);
    return { ok: false, error: "server" };
  }

  return { ok: true, booking: { date, time, name } };
}
