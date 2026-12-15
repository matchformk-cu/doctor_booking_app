# Clinic booking app

Patients book 15-minute appointments from their phone (Mon–Sat, 9 AM–5 PM, India time, up to 30 days ahead).
Project rules are in [CLAUDE.md](CLAUDE.md).

## Setup

1. Install Node.js LTS.
2. Create a Supabase project, open **SQL Editor**, and run [supabase/migrations/0001_create_bookings.sql](supabase/migrations/0001_create_bookings.sql).
3. Copy `.env.example` to `.env.local` and fill in `SUPABASE_URL` and `SUPABASE_SECRET_KEY`.
4. `npm install`, then `npm run dev`, and open http://localhost:3000.

On Vercel, add the same two variables under **Project Settings → Environment Variables**.

## How double booking is prevented

The `bookings` table has `unique (slot_date, slot_time)`. If two people confirm the same slot at once,
Postgres accepts one and rejects the other; the app shows the second person a "just booked" message.
Check constraints also reject times outside 09:00–16:45, off the 15-minute grid, or on Sundays.
