# AI prompt log — TableTap

**Tool used:** Claude Code (VS Code / Cursor extension), model **Claude Opus 5.5** (`claude-opus-5-5`), as one agent session.
No other AI tools were used. Fable was not used.

This log has two parts:
- **A. Prompts I (the participant) actually typed**, copied as they were sent.
- **B. Steps where the AI planned, reviewed or debugged its own work.** These are not separate prompts. They are the AI's real working steps in the same session, recorded so judges can see how it was used and which outputs were changed.

---

## A. Prompts sent by the participant

### Prompt 1 — Problem statement, constraints and stack
**Objective:** Give the AI the competition brief, the judging criteria and my own stack and audience choices, and have it build the full app.

**Prompt used (abridged):** a long brief titled *"ROLE: ELITE PRODUCT ENGINEER, FULL-STACK DEVELOPER, UI/UX DESIGNER & HACKATHON WINNER"*. It set out the STARK VIBE-A-THON 2026 rules, the six judging criteria (problem understanding 8, thinking & approach 12, AI use 8, working solution 12, creativity & usability 6, presentation 4), a 60-minute plan, UI/UX rules, and the needs for this PROMPTS.md file and the README. The problem statement given was:

> Topic : Design a solution to improve restaurant table reservations and seating management.

My own instruction, added under the brief (verbatim):

> use next.js node js and posgreSQL tech stack and i want to create this app for non graduate person

**What was generated:**
- Product analysis: the users are hosts, waiters and owners without degrees, who need little typing, colours with icons and words, plain language and Hindi.
- MVP scope and the standout feature (Smart Seat, learned wait times, double booking blocked by the database).
- The architecture: Next.js 14 App Router, `pg` route handlers, PostgreSQL schema with an exclusion constraint, and pure seating rules in `lib/seating.ts`.
- All the source code, seed data, README and this file.

**Accepted / modified:** Accepted as the direction. The code was then changed through the steps in part B.

### Prompt 2 — Database credentials
**Objective:** Let the AI use my existing PostgreSQL server.

**Prompt used (verbatim):**
> password for postgreSQL is 'paswword'

**What happened:** The AI tested both spellings on the local server. `password` worked for user `postgres`, while the typed spelling failed. Before this, the AI had started a temporary private PostgreSQL instance on port 5433 because the password was unknown and Docker/sudo were unavailable. It stopped and deleted that instance and switched to the system server on port 5432. The real password lives only in `.env.local`, which git ignores; `.env.example` holds a placeholder.

**Accepted / modified:** Modified. The spelling that works was used.

### Prompt 3 — Run the project
**Prompt used (verbatim):**
> you can run this project

**What happened:** The AI confirmed the production server (`npm start`) was already answering on http://localhost:3000 and reloaded the demo data so the times matched the current time. **Accepted.**

### Prompt 4 — Clear demo data
**Prompt used (verbatim):**
> you can clear the data just keep recently added data in that

**What happened:** The AI listed the rows by creation time. Only one booking had been added by hand after the demo reset (4 people, 8:30 PM). It deleted the 24 demo bookings and 2 waiting-list entries in one transaction, kept the 12 tables (the floor plan) and the hand-made booking, and cleared the cleaning flags. **Accepted.**

### Prompt 5 — Push to the repository
**Prompt used (verbatim):**
> you can push all the code on this repo Stark-Vibe-a-thon

**What happened:** The AI found the GitHub account set up on this machine, checked that `Kundan-409/Stark-Vibe-a-thon` already had an initial commit (a one-line README), merged that history without force-pushing, checked that no secrets were tracked (only `.env.example`), and pushed `main`. **Accepted.**

---

## B. AI working steps in the same session (planning, review and debugging)

| # | Objective | What the AI did | Result |
|---|-----------|-----------------|--------|
| B1 | Check the environment | Looked at Node (18.20), PostgreSQL (12 running, 17 client), Docker (no permission) and sudo (password needed). | Chose Next.js **14** and Tailwind **3** because they run on Node 18 (newer versions want Node 20). |
| B2 | Data model | Designed a single `bookings` table for phone bookings, walk-ins and waiting-list seatings, plus `dining_tables` and `waitlist`. | Added the `EXCLUDE USING gist` constraint so the **database** rejects double bookings. |
| B3 | Seating rules | Wrote pure functions: table status, Smart Seat ranking, wait estimate, slot availability. | Kept them separate from DB and UI code so they are easy to explain and test. |
| B4 | Self-review of the wait estimate | Found a sign error: *meal time + minutes already eaten* should be *meal time − minutes already eaten*. | **Fixed** before the first run. |
| B5 | API end-to-end test (curl) | Ran walk-in, too-small table, validation, booking, guests leaving, cleaning, waiting list, late guest arriving, moving a booked guest when the table is still busy, and demo reset. | Found a **real bug**: seating a walk-in at a table 49 min before its next booking was refused. Minutes were rounded up, so the walk-in's end time ran a few seconds into the next booking. **Fixed**: the walk-in now ends exactly at the next booking's start, and free minutes are rounded down. Retested: OK. |
| B6 | Concurrency test | Sent 6 booking requests **at the same time** for the only 8-seat table. | Exactly **1** stored and 5 got "no table free". The constraint and transaction work. |
| B7 | Lint / type check | `tsc` and `next lint` reported an unused prop, an unused destructured variable and a Map spread that needed a newer TS target. | **Fixed**; both checks are clean. |
| B8 | Visual QA | Took headless Chrome screenshots at desktop (1366 px) and mobile (390 px), in English and Hindi, on the Tables, Bookings and Today screens. | Layouts checked. Found that the deep link `/#today` did not open the tab, because React Strict Mode runs effects twice and the second run read a hash the app had overwritten. **Fixed** by writing the hash only when the user taps a tab. |
| B9 | Docs | Wrote the README (problem, solution, architecture, setup, demo script, honest limitations) and this log. | — |
| B10 | Browser test of the real UI | Ran a Playwright script against the **production build** (`npm run build && npm start`) in headless Chrome: walk-in → 4 people → Smart Seat → seat; Waiting tab → *Seat now*; New booking → 2 people → Tomorrow → 8:00 PM → submit empty (checks validation) → fill → Birthday chip → confirm. | Everything passed with **0 console errors**. Validation showed "Please write the guest's name" and "Phone number should have 10 digits", and the booking was confirmed with a table chosen automatically. The first test runs failed because of the test's own selectors (text matched inside the help card); the selectors were fixed, not the app. |
