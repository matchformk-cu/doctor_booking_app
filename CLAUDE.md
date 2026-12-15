# Clinic Booking App — Project Rules

## What we're building
- Patients book appointment slots from their phone.
- Staff see today's queue.

## Stack
- Next.js (frontend + server code)
- Supabase (Postgres database + auth)
- Deployed on Vercel

## Rule 1 — No double bookings, enforced in the database
- Two people must never get the same slot.
- This is enforced by the database itself (e.g. a unique constraint), not by
  screen logic, button disabling, or a "check then insert" in app code.
- If two bookings race, the database rejects the second one; the app just
  shows a friendly "that slot was just taken" message.

## Rule 2 — Mobile first
- Design for a phone screen first; larger screens are the enhancement.
- Buttons and tap targets at least 48px tall, easy to hit with a thumb.
- Body text at least 16px, high contrast, readable without zooming.

## Rule 3 — No secrets in code
- No passwords, keys, tokens or API secrets in code, ever — not in source,
  comments, commits, or examples.
- All secrets live in `.env` (locally) and in Vercel's environment variables
  (in production). `.env` is never committed; commit `.env.example` with
  placeholder names only.
- Only variables prefixed `NEXT_PUBLIC_` reach the browser. The Supabase
  service-role key must never have that prefix and must only be used in
  server code.

## Rule 4 — Plan first, wait for "yes"
- Before building any feature, show a short plan and wait for an explicit
  "yes" before writing code.

## Rule 5 — State the trade-off for every technical choice
- When making a technical choice (library, data model, approach), give the
  trade-off in one line before committing to it.
  Example: "Using X — simpler setup, but less flexible than Y."

## Rule 6 — Every finished change goes live
- Once a change is built and its checks pass (lint, build, tests), commit it and
  push to `main` without asking. Vercel redeploys the live site from `main`.
- Never push code that failed its checks.
- After pushing, confirm the new version is live and re-run the live checks.
- If a change also needs SQL run in Supabase, push in the order that keeps live
  bookings working, and tell the user exactly when to run the SQL.