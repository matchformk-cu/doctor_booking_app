-- Limit: one phone number may hold at most 2 UPCOMING bookings. Indian mobiles only.
-- Run this once in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
--
-- To change the limit later, change max_upcoming below AND MAX_UPCOMING_PER_PHONE in src/lib/slots.ts.

-- 1. Store every number one way: +91 followed by 10 digits starting 6-9.
--    Convert existing bookings that can be converted (98765 43210, 098765..., 91..., +91 ...).
update public.bookings
set patient_phone = '+91' || right(regexp_replace(patient_phone, '\D', '', 'g'), 10)
where patient_phone !~ '^\+91[6-9][0-9]{9}$'
  and regexp_replace(patient_phone, '\D', '', 'g') ~ '^(91|0)?[6-9][0-9]{9}$';

-- 2. New phone rule. NOT VALID = applies to every new or changed booking; any old booking whose
--    number can't be converted is left as it was instead of making this script fail.
alter table public.bookings drop constraint phone_format;
alter table public.bookings
  add constraint phone_format_india check (patient_phone ~ '^\+91[6-9][0-9]{9}$') not valid;

-- 3. Keeps the per-phone count fast.
create index bookings_phone_slot_idx on public.bookings (patient_phone, slot_date, slot_time);

-- 4. The limit itself, checked by the database before every booking is saved.
create or replace function public.enforce_phone_booking_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  max_upcoming constant int := 2;  -- keep in sync with MAX_UPCOMING_PER_PHONE in src/lib/slots.ts
  clinic_now timestamp := now() at time zone 'Asia/Kolkata';
  upcoming int;
begin
  -- Bookings for the same phone wait for each other here, so several sent at the same
  -- instant are counted one after another and can't all slip under the limit.
  perform pg_advisory_xact_lock(hashtextextended(new.patient_phone, 0));

  select count(*) into upcoming
  from public.bookings b
  where b.patient_phone = new.patient_phone
    and b.slot_date + b.slot_time > clinic_now   -- only appointments that haven't started yet
    and b.id <> new.id;

  if upcoming >= max_upcoming then
    raise exception 'phone_limit_reached'
      using errcode = 'P0001', hint = format('At most %s upcoming bookings per phone number.', max_upcoming);
  end if;

  return new;
end;
$$;

revoke execute on function public.enforce_phone_booking_limit() from public, anon, authenticated;

create trigger bookings_phone_limit
  before insert or update of patient_phone, slot_date, slot_time
  on public.bookings
  for each row
  execute function public.enforce_phone_booking_limit();
