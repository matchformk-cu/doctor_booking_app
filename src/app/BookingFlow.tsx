"use client";

import { useRef, useState, useTransition } from "react";
import { bookSlot, getFreeSlots, type FreeSlotsResult } from "./actions";
import {
  formatDate,
  formatTime,
  MAX_DAYS_AHEAD,
  MAX_UPCOMING_PER_PHONE,
  mobileDigitsFromInput,
  mobileNumberProblem,
} from "@/lib/slots";

type Step = "pick" | "details" | "done";
type Booking = { date: string; time: string; name: string };

const PROBLEM_TEXT: Record<string, string> = {
  invalid: "Please choose a date.",
  past: "That date has passed. Please choose today or a later date.",
  "too-far": `You can book up to ${MAX_DAYS_AHEAD} days ahead. Please choose an earlier date.`,
  sunday: "The clinic is closed on Sundays. Please choose another day.",
  server: "Sorry, we couldn't load the times. Please try again.",
};

const BOOK_ERROR_TEXT: Record<string, string> = {
  "bad-name": "Please enter your name.",
  "bad-phone": "Please enter a 10-digit Indian mobile number, for example 98765 43210.",
  limit:
    `This phone number already has ${MAX_UPCOMING_PER_PHONE} upcoming appointments. ` +
    "Please contact the clinic to book another, or book again after one of them has passed.",
  "bad-slot": "That time can no longer be booked. Please pick another time.",
  server: "Sorry, something went wrong. Please try again.",
};

export default function BookingFlow({ today, maxDate }: { today: string; maxDate: string }) {
  const [step, setStep] = useState<Step>("pick");
  const [date, setDate] = useState("");
  const [slots, setSlots] = useState<FreeSlotsResult | null>(null);
  const [time, setTime] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState(""); // digits only, at most 10
  const [showPhoneError, setShowPhoneError] = useState(false); // after leaving the box or tapping Confirm
  const phoneInput = useRef<HTMLInputElement>(null);
  const phoneProblem = mobileNumberProblem(phone);
  const [notice, setNotice] = useState<string | null>(null); // shown above the time grid
  const [formError, setFormError] = useState<string | null>(null); // shown in the details form
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loadingSlots, startLoadingSlots] = useTransition();
  const [saving, startSaving] = useTransition();
  const latestDate = useRef("");

  function loadSlots(d: string) {
    latestDate.current = d;
    setSlots(null);
    if (!d) return;
    startLoadingSlots(async () => {
      let result: FreeSlotsResult;
      try {
        result = await getFreeSlots(d);
      } catch {
        result = { ok: false, date: d, problem: "server" };
      }
      // Ignore answers for a date the patient has already changed away from.
      if (latestDate.current === d) setSlots(result);
    });
  }

  function chooseDate(d: string) {
    setDate(d);
    setNotice(null);
    loadSlots(d);
  }

  function chooseTime(t: string) {
    setTime(t);
    setNotice(null);
    setFormError(null);
    setStep("details");
    window.scrollTo({ top: 0 });
  }

  function backToTimes() {
    setStep("pick");
    setFormError(null);
    loadSlots(date);
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!time || saving) return;
    setFormError(null);
    if (phoneProblem) {
      // Don't send anything until the mobile number is 10 valid digits.
      setShowPhoneError(true);
      phoneInput.current?.focus();
      return;
    }
    startSaving(async () => {
      let result;
      try {
        result = await bookSlot({ date, time, name, phone });
      } catch {
        setFormError(BOOK_ERROR_TEXT.server);
        return;
      }
      if (result.ok) {
        setBooking(result.booking);
        setStep("done");
        window.scrollTo({ top: 0 });
      } else if (result.error === "taken" || result.error === "bad-slot") {
        setNotice(
          result.error === "taken"
            ? "Sorry, that time was just booked by someone else. Please pick another time."
            : BOOK_ERROR_TEXT["bad-slot"],
        );
        setTime(null);
        setStep("pick");
        loadSlots(date);
        window.scrollTo({ top: 0 });
      } else {
        setFormError(BOOK_ERROR_TEXT[result.error]);
      }
    });
  }

  function startOver() {
    setStep("pick");
    setDate("");
    setSlots(null);
    setTime(null);
    setName("");
    setPhone("");
    setShowPhoneError(false);
    setNotice(null);
    setFormError(null);
    setBooking(null);
    latestDate.current = "";
  }

  // ---------- Step 3: confirmation ----------
  if (step === "done" && booking) {
    return (
      <section className="mt-8 rounded-2xl border-2 border-green-700 bg-green-50 p-6" aria-live="polite">
        <p className="text-2xl font-bold text-green-900">✓ You&apos;re booked</p>
        <dl className="mt-4 space-y-3 text-lg">
          <div>
            <dt className="text-slate-600">Name</dt>
            <dd className="font-semibold">{booking.name}</dd>
          </div>
          <div>
            <dt className="text-slate-600">Date</dt>
            <dd className="font-semibold">{formatDate(booking.date)}</dd>
          </div>
          <div>
            <dt className="text-slate-600">Time</dt>
            <dd className="font-semibold">{formatTime(booking.time)}</dd>
          </div>
        </dl>
        <button type="button" onClick={startOver} className={`${secondaryButton} mt-6 w-full`}>
          Book another appointment
        </button>
      </section>
    );
  }

  // ---------- Step 2: patient details ----------
  if (step === "details" && time) {
    return (
      <section className="mt-8">
        <div className="rounded-2xl border-2 border-slate-300 bg-white p-4">
          <p className="text-lg text-slate-600">Your appointment</p>
          <p className="text-xl font-bold">{formatDate(date)}</p>
          <p className="text-xl font-bold">{formatTime(time)}</p>
          <button type="button" onClick={backToTimes} className={`${secondaryButton} mt-4 w-full`}>
            Change time
          </button>
        </div>

        <form onSubmit={submit} className="mt-6 space-y-5" noValidate>
          <div>
            <label htmlFor="name" className={labelClass}>
              Your name
            </label>
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              required
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="phone" className={labelClass}>
              Mobile number
            </label>
            <p id="phone-hint" className="-mt-1 mb-2 text-base text-slate-600">
              10 digits, without +91 or 0
            </p>
            <input
              ref={phoneInput}
              id="phone"
              name="phone"
              type="tel"
              inputMode="numeric"
              autoComplete="tel-national"
              required
              placeholder="9876543210"
              value={phone}
              onChange={(e) => setPhone(mobileDigitsFromInput(e.target.value))}
              onBlur={() => {
                if (phone) setShowPhoneError(true);
              }}
              aria-invalid={showPhoneError && phoneProblem ? true : undefined}
              aria-describedby={showPhoneError && phoneProblem ? "phone-hint phone-error" : "phone-hint"}
              className={`${inputClass} ${
                showPhoneError && phoneProblem ? "border-red-700 focus:border-red-700 focus:ring-red-200" : ""
              }`}
            />
            <p className="mt-1 text-base text-slate-600" aria-hidden="true">
              {phone.length}/10 digits
            </p>
            {showPhoneError && phoneProblem && (
              <p id="phone-error" role="alert" className="mt-2 text-lg font-semibold text-red-800">
                {phoneProblem}
              </p>
            )}
          </div>

          {formError && (
            <p role="alert" className={errorClass}>
              {formError}
            </p>
          )}

          <button type="submit" disabled={saving} className={`${primaryButton} w-full`}>
            {saving ? "Booking…" : "Confirm booking"}
          </button>
        </form>
      </section>
    );
  }

  // ---------- Step 1: date and time ----------
  return (
    <section className="mt-8">
      <label htmlFor="date" className={labelClass}>
        1. Choose a date
      </label>
      <input
        id="date"
        type="date"
        min={today}
        max={maxDate}
        value={date}
        onChange={(e) => chooseDate(e.target.value)}
        className={inputClass}
      />

      {notice && (
        <p role="alert" className={`${errorClass} mt-4`}>
          {notice}
        </p>
      )}

      {date && (
        <div className="mt-8" aria-live="polite">
          <h2 className={labelClass}>2. Choose a time</h2>

          {(loadingSlots || !slots) && <p className="text-lg text-slate-600">Loading times…</p>}

          {!loadingSlots && slots && !slots.ok && (
            <p className={errorClass}>{PROBLEM_TEXT[slots.problem]}</p>
          )}

          {!loadingSlots && slots?.ok && slots.free.length === 0 && (
            <p className="text-lg text-slate-700">No free times on this day. Please choose another date.</p>
          )}

          {!loadingSlots && slots?.ok && slots.free.length > 0 && (
            <ul className="grid grid-cols-3 gap-3">
              {slots.free.map((t) => (
                <li key={t}>
                  <button
                    type="button"
                    onClick={() => chooseTime(t)}
                    className="min-h-14 w-full rounded-xl border-2 border-blue-700 bg-white px-1 text-lg font-semibold text-blue-800 active:bg-blue-50"
                  >
                    {formatTime(t)}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </section>
  );
}

const labelClass = "mb-2 block text-xl font-semibold text-slate-900";
const inputClass =
  "block min-h-14 w-full rounded-xl border-2 border-slate-400 bg-white px-4 text-lg text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-4 focus:ring-blue-200";
const primaryButton =
  "min-h-14 rounded-xl bg-blue-700 px-6 text-xl font-bold text-white active:bg-blue-800 disabled:bg-slate-400";
const secondaryButton =
  "min-h-12 rounded-xl border-2 border-slate-400 bg-white px-4 text-lg font-semibold text-slate-900 active:bg-slate-100";
const errorClass = "rounded-xl bg-red-50 p-4 text-lg font-medium text-red-800";
