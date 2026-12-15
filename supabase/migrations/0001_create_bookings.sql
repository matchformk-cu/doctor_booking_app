-- Version one: patient bookings.
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
--
-- Times are clinic-local (India, Asia/Kolkata). Slots are 15 minutes, 09:00 to 16:45 start times.
-- The database itself refuses double bookings and invalid slots, whatever the app does.

create table public.bookings (
  id            uuid primary key default gen_random_uuid(),
  slot_date     date not null,
  slot_time     time not null,
  patient_name  text not null,
  patient_phone text not null,
  created_at    timestamptz not null default now(),

  -- Two people can never hold the same slot.
  constraint one_booking_per_slot unique (slot_date, slot_time),

  -- Only real slots: 09:00 .. 16:45, on the quarter hour, never on Sunday.
  constraint slot_within_hours  check (slot_time between time '09:00' and time '16:45'),
  constraint slot_on_15_minutes check (
    extract(minute from slot_time)::int % 15 = 0
    and extract(second from slot_time) = 0
  ),
  constraint closed_on_sunday   check (extract(isodow from slot_date) <> 7),

  -- Basic sanity on patient details (the app trims and normalises before saving).
  constraint name_length  check (char_length(btrim(patient_name)) between 1 and 100),
  constraint phone_format check (patient_phone ~ '^\+?[0-9]{10,13}$')
);

-- Row Level Security on, with NO policies: the public (browser) keys can neither read nor write.
-- Only the app's server, using the secret key, can touch this table.
alter table public.bookings enable row level security;
