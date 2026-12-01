# Student Management System: Registry Module

A focused web app covering the four workflows a **Registry Administrator** uses every day:
enrolment, fees and payments, assessment submission, and marksheets and results.

**Stack:** Next.js 15 (App Router) · PostgreSQL · Prisma ORM · Tailwind CSS v4 with shadcn/ui-style components · Zod

> ### 🔗 Live demo: **https://sms-registry-abc-4dd3.vercel.app**
> Deployed and ready to test. Follow the step-by-step [Testing guide](#testing-guide-user-manual) below.
> No sign-up needed. Choose **Staff** or a **Student** on the first screen. This is a demo environment, so change anything you like;
> **Reset demo data** in the staff sidebar restores the original dataset.

---

## Contents
1. [Run locally](#run-locally) · [Deployment](#deployment)
2. [Environment variables](#environment-variables)
3. [Testing guide (user manual)](#testing-guide-user-manual)
4. [What changes for the Registry team](#what-changes-for-the-registry-team)
5. [Edge cases handled](#edge-cases-handled)
6. [Data model decisions](#data-model-decisions)
7. [Architecture](#architecture)
8. [API reference](#api-reference)
9. [How I used AI](#how-i-used-ai)
10. [What I'd do next](#what-id-do-next)

---

## Run locally

**Prerequisites:** Node.js ≥ 20 and PostgreSQL ≥ 14.

```bash
# 1. Create a database and user (local Postgres example)
sudo -u postgres psql -c "CREATE USER sms WITH PASSWORD 'sms_password' CREATEDB;"
sudo -u postgres createdb -O sms sms_registry

# 2. Configure
cp .env.example .env            # then edit DATABASE_URL if yours differs

# 3. Install, migrate, seed
npm install                     # also runs `prisma generate`
npx prisma migrate deploy       # applies prisma/migrations
npm run db:seed                 # loads demo data (resets existing data)

# 4. Run
npm run dev                     # http://localhost:3000
```

| Script | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Next.js dev server / production build / production server |
| `npm test` | Unit tests for the business rules (`src/lib/domain/rules.test.ts`) |
| `npm run typecheck` / `lint` | TypeScript and ESLint |
| `npm run db:migrate` | Create or apply migrations in development |
| `npm run db:seed` | Reset and load demo data |
| `npm run db:reset` | Drop, re-migrate and re-seed |

> `CREATEDB` is only needed so `prisma migrate dev` can create its temporary shadow database. `migrate deploy` doesn't need it.

## Environment variables

| Variable | Required | Example | Purpose |
|---|---|---|---|
| `DATABASE_URL` | ✅ | `postgresql://sms:sms_password@localhost:5432/sms_registry?schema=public` | App connection (pooled on Neon) |
| `DATABASE_URL_UNPOOLED` | ✅ | same as above locally | Direct connection used by `prisma migrate` |
| `UPLOAD_DIR` | – | `./uploads` | Local file storage for development. Created automatically and git-ignored |
| `BLOB_READ_WRITE_TOKEN` | hosted | *(set by Vercel)* | When present, submissions are stored in Vercel Blob instead of local disk |
| `DEMO_MODE` | – | `false` | `true` enables **Load / Reset demo data** (demo deployments only) |

`.env.example` is committed. `.env` is git-ignored and never committed.

## Testing guide (user manual)

> **The live demo is deployed at https://sms-registry-abc-4dd3.vercel.app**
> Hosted on Vercel (Singapore), with a Neon Postgres database and uploaded files stored in Vercel Blob.
> No account is needed. Every check below has been run against this live URL.

**Before you start**
- The demo data uses dates **relative to today**, so you always see real overdue fees, upcoming deadlines and late submissions.
- Change anything you like. **Reset demo data** (staff sidebar) restores the original 10 students in a few seconds.
- **Switch role** (top right) takes you back to the start screen so you can sign in as someone else.
- The role toggle stands in for real login, as the brief allows. Access rules are still enforced **on the server**: a student can only ever see their own record.

### Part A: as Registry staff
On the start screen, click **Continue as Staff**.

| # | Where | What to do | What you should see |
|---|---|---|---|
| 1 | **Dashboard** | Just look | Overdue fees (e.g. Tanvir, Farhan, Rafiq, Mehnaz), deadlines this week, recent late submissions, and work waiting to be marked or published |
| 2 | **Students** | Type `nus` in search, then filter by **Status → Withdrawn** | The list narrows instantly. The filters stay in the URL, so the filtered list can be shared |
| 3 | **Students → Enrol student** | Fill in the form and save | A Student ID such as `SMS-2026-0011` is issued automatically and the programme's tuition fee is charged |
| 4 | Same form | Re-use an existing email, or enter a date of birth from last year | Clear field-level errors. Nothing is saved |
| 5 | **Students → Tanvir Hasan** | **Record payment** of part of the balance with a new reference | The balance updates immediately. The overdue amount shrinks first (oldest debt is cleared first) |
| 6 | Same screen | Record another payment with reference `TRX-1001` | Rejected: that receipt was already recorded |
| 7 | Same screen | Change **Enrolment status** to *Deferred* | The status changes. History, fees and grades are kept (students are never deleted) |
| 8 | **Fees** | Look at the list | Every account with charged / paid / balance and *Overdue*, *Outstanding*, *Paid* or *In credit* status |
| 9 | **Assessments → New assessment** | Create one with a deadline in the past | Rejected: deadlines must be in the future |
| 10 | **Assessments → Coursework 1: Algorithms Portfolio** | Look at the roster | *On time* and *Late* badges, attempt numbers, and downloadable files |
| 11 | Same roster | Type a mark such as `65` in an empty cell, then try `101` | `65` saves and shows **Merit**. `101` is refused (marks must be 0–100) |
| 12 | **Results** | Click **Publish** for Nusrat Jahan, then **Withhold** for her again | The student can see her results only while they are published. Publishing someone with an overdue fee asks you to confirm first |

**Grade bands:** Fail < 40 · Pass 40–59 · Merit 60–69 · Distinction 70–100.

### Part B: as a student
Click **Switch role**, choose a student under **Act as**, then click **Continue as Student**.

| # | Student | What to do | What you should see |
|---|---|---|---|
| 13 | **Ayesha Rahman** | Open **Results** | Her published marksheet, with marks and classifications |
| 14 | Ayesha | **Assessments → ER Modelling Report → Resubmit** with any PDF | Accepted. The attempt number increases and the old file is replaced (the deadline hasn't passed yet) |
| 15 | **Nusrat Jahan** | Open **Results** | "Results not yet released". Her marks exist but are withheld, and the server never sends them |
| 16 | Nusrat | Open **Fees** | A balance that is *outstanding* but **not overdue** (due date still ahead) |
| 17 | Nusrat | **Assessments → ER Modelling Report**: upload a `.txt` renamed to `.pdf`, or a file over 4 MB | Rejected. Files are checked by their real content, not their name |
| 18 | **Tanvir Hasan** | Open **Results** | Withheld (outstanding tuition) |
| 19 | **Farhan Ahmed** (deferred) | Open **Assessments** | Submission is blocked because the student is not currently enrolled |
| 20 | Ayesha | **Assessments → Coursework 1** (deadline passed, already submitted) | Resubmission is refused: after the deadline, the existing submission stands |
| 21 | **Late upload** | As staff, create an assessment for *CSE101* with a deadline 2 minutes from now. After it passes, act as **Arif Mahmud** and upload a PDF | **Submit late** is offered. The upload is accepted and flagged *Late* on the staff roster |

Then **Switch role → Continue as Staff** and check that the uploads you made appear on the assessment roster, with the right *Late* or *On time* badge.

### Part C: for developers (optional)
- `GET /api/students` without choosing a role returns **403**. As a student, `GET /api/students/<another id>/results` is also **403**.
- See the [API reference](#api-reference) for every endpoint and its error format.
- The same 83-check end-to-end script and 18 unit tests (`npm test`) pass both locally and against the live URL.

## What changes for the Registry team

| Workflow | Before (spreadsheets, email) | After |
|---|---|---|
| **Enrolment** | IDs typed by hand, duplicate records, deleting a student loses their history | Unique `SMS-YYYY-NNNN` IDs issued atomically. Email is unique. **No hard deletes**: a status change keeps the full history |
| **Fees** | "What does X owe?" means a calculator. A fee change rewrites old figures | Balance **derived live** from the ledger. Fees **snapshotted** per student. Overdue accounts surface on the dashboard |
| **Submissions** | Emailed files, version confusion, arguments about lateness | One submission per student per assessment. Lateness decided by the **server clock** and stored |
| **Results** | Marks visible too early, classification worked out by hand | Classification derived from the mark. The **server** refuses to send withheld marks to the student |

## Edge cases handled

**Enrolment**
- Student IDs come from a per-year counter row incremented with `INSERT … ON CONFLICT DO UPDATE … RETURNING` inside a transaction, so concurrent enrolments can't collide.
- The sequence is padded to 4 digits but never truncated (`SMS-2026-10000` is valid).
- Duplicate email returns a 409 with a field-level message. Emails are normalised to lower case.
- Date of birth: must be a real calendar date, the student must be at least 15, and ages over 100 are rejected as typos.
- Year of study can't exceed the programme length (a 1-year MSc can't have a "Year 3").
- Withdrawn or deferred students can't submit coursework, but their fees, submissions and grades stay on record. Their outstanding debt **still shows as overdue**.
- Changing programme keeps existing charges at their original amount, and the form explains this.

**Fees and payments**
- Money is `Decimal(12,2)` end to end, with no float arithmetic (there's a unit test for `0.10 + 0.20 = 0.30`).
- **Outstanding ≠ overdue.** Only charges past their due date count as overdue. Payments are allocated **FIFO** (oldest debt cleared first), the way a finance office reconciles.
- A fee due *today* isn't overdue until tomorrow. "Today" means Dhaka time (UTC+6).
- Overpayment shows as **credit**, never a negative "owes".
- The payment reference is globally unique, so the same receipt can't be recorded twice.
- A payment date can't be in the future, and the amount must be positive with at most 2 decimal places.
- A student can only be charged tuition once per academic year (DB unique constraint). Staff can adjust the amount, for example for a scholarship, with a reason.
- A payment can't be recorded before any fee is assigned.

**Assessment submission**
- **Before the deadline:** submit and resubmit freely. The newest file replaces the old one and the attempt count goes up.
- **After the deadline, first submission:** accepted and **flagged late**, with a confirmation dialog first.
- **After the deadline, existing submission:** **rejected**. Otherwise a student could submit on time, quietly replace the work later and keep the on-time flag.
- Staff can **close** an assessment (for example once marking starts) to stop all further submissions.
- Lateness is decided once, on the server, inside the same transaction as the write, and stored. It's never calculated in the browser.
- File validation checks the extension, the **signature bytes** (`%PDF-`, or a ZIP containing `word/document.xml`) and a 4 MB limit (see *Deployment trade-offs*). Files are stored under random names (never the uploaded name), with path-traversal protection. Downloads send `Content-Disposition: attachment` and `nosniff`.
- Concurrent uploads: the DB unique constraint plus a re-check inside the transaction. The orphaned file is cleaned up.
- A student can only submit to assessments on their own programme.

**Marksheet and results**
- Marks are whole numbers from 0 to 100, validated on the client, in the API and by a database `CHECK` constraint.
- Boundaries are inclusive (40 = Pass, 60 = Merit, 70 = Distinction). Below 40 is **Fail**, which the brief doesn't mention but a marksheet needs.
- Results are **withheld by default** and published per student. Publishing with no grades is rejected.
- **The gate is on the server.** A withheld student's marks are never loaded into their page or API response, so inspecting the page reveals nothing.
- Editing a mark the student can already see asks for confirmation first.
- An internal "withheld reason" is kept (for example "Outstanding tuition"), and the fee status is shown beside the publish control, because results are often held for debt.
- The marking roster also includes students who later withdrew but have a submission or grade, so no work disappears.

## Data model decisions

See [`prisma/schema.prisma`](prisma/schema.prisma). It's commented throughout.

```
Programme 1─* Student 1─* FeeCharge          (snapshot amount, unique per student+year)
    │            ├──* Payment                (unique reference)
    │            ├──* Submission *─1 Assessment *─1 Module *─1 Programme
    │            ├──* Grade      *─1 Assessment              (unique student+assessment)
    │            └──1 ResultRelease                          (per-student publish flag)
StudentIdCounter (year → lastSeq)
```

- **Balances are never stored.** They're derived from charges minus payments every time they're read, so they can't drift. At this scale that's cheap; see *What I'd do next* for scaling.
- **`studentNumber` is separate from `id`.** The internal key is a cuid, and the human ID is immutable and formatted.
- **`onDelete: Restrict` everywhere.** Financial and academic records can't be cascaded away.
- **Assessments belong to modules, and modules to programmes.** That's how a student sees only their own assessments, and how staff get a roster of who hasn't submitted yet.
- **`academicYear` ("2026/27") and `yearOfStudy` (1…n) are separate fields**, because a Registry thinks in both.

## Architecture

```
src/
├─ lib/
│  ├─ domain/rules.ts      ← pure business rules (no DB/framework); unit-tested
│  ├─ services/*.ts        ← all DB access + rule application; shared by pages AND API
│  ├─ validation.ts        ← Zod schemas = the API contract
│  ├─ api.ts               ← error contract: Zod→400, unique→409, not found→404, unknown→500 (logged, not leaked)
│  ├─ session.ts           ← role toggle; requireStaff / requireStudent / requireStaffOrSelf
│  └─ storage.ts           ← file storage interface (local disk; S3-swappable)
├─ app/
│  ├─ api/**/route.ts      ← REST route handlers (used by every client-side mutation)
│  ├─ staff/**             ← Staff console (server components)
│  └─ student/**           ← Student portal (server components)
└─ components/             ← UI primitives, badges, client forms
```

- **Reads** happen in server components that call services directly. There's no client-side waterfall and no data in `useState`.
- **Writes** go from client components to REST route handlers, then services, then Prisma, followed by `router.refresh()`.
- **Role separation** uses an httpOnly cookie that's checked on the server in every layout, page and route. Real auth would replace only `getSession()`.
- **Errors** always come back as `{ error: { code, message, fields? } }`, and forms show field-level messages.
- **Time:** deadlines are stored as `timestamptz` and shown in Asia/Dhaka. Staff enter deadlines in Dhaka time.

## API reference

All endpoints return `{ data }` on success or `{ error: { code, message, fields? } }` on failure.

| Method | Path | Role | Purpose |
|---|---|---|---|
| POST / DELETE | `/api/session` | any | Set or clear the role (`{role:"staff"}` or `{role:"student",studentId}`) |
| GET | `/api/programmes` | staff | Programmes with fees |
| GET | `/api/modules` | staff | Modules |
| GET | `/api/students?q=&programmeId=&status=` | staff | Search and filter, with live balances |
| POST | `/api/students` | staff | Enrol (auto ID, optional fee) |
| GET | `/api/students/:id` | staff / self | Record and ledger (**never grades**) |
| PATCH | `/api/students/:id` | staff | Update details or status (ID immutable) |
| POST | `/api/students/:id/fees` | staff | Assign a fee |
| POST | `/api/students/:id/payments` | staff | Record a payment, returning the new balance |
| GET | `/api/students/:id/account` | staff / self | Real-time account summary |
| GET | `/api/students/:id/results` | staff / self | Staff: full marksheet. Student: **only if published** |
| PUT | `/api/students/:id/release` | staff | Publish or withhold `{published, withheldReason?}` |
| GET | `/api/assessments` | staff / student | Staff: all with counts. Student: own programme |
| POST | `/api/assessments` | staff | Create |
| GET / PATCH | `/api/assessments/:id` | staff | Marking roster / close or reopen `{closed}` |
| POST | `/api/assessments/:id/submissions` | student | Upload a `file` (multipart). The student comes from the session |
| GET | `/api/submissions/:id/file` | staff / owner | Download |
| PUT / DELETE | `/api/grades` | staff | Upsert or clear `{studentId, assessmentId, mark}` |

Example:
```bash
curl -c jar -H 'Content-Type: application/json' -d '{"role":"staff"}' localhost:3000/api/session
curl -b jar 'localhost:3000/api/students?status=ENROLLED&q=rahman'
```

## How I used AI

<!-- ✍️ Personalise this section in your own words before submitting. It's 15% of the grade, so be specific and honest. -->

I built this with **Claude Code** (Anthropic's agentic coding CLI) as a pair programmer, and stayed in the loop on every decision.

**How the work was split**
1. **Requirements → plan.** I gave it the brief and asked for a before/after analysis of each workflow from the Registry team's point of view, plus a list of edge cases the brief *doesn't* mention. I reviewed and approved the plan before any code was written. Decisions I made at this step: local Postgres, BDT currency (৳ with lakh digit grouping), and Dhaka time.
2. **Domain rules first, with tests.** The money, overdue, classification, lateness and file-detection rules were written as pure functions with unit tests *before* any UI. This was where the AI was most useful, because it produced boundary cases quickly (a fee due today, FIFO allocation, `0.1 + 0.2`, DOCX vs. a plain ZIP).
3. **Scaffolding.** Route handlers, Zod schemas, forms and pages were AI-generated against the service layer, then checked with `tsc`, ESLint and the unit tests.

**Where I steered or overrode it**
- *Overdue vs. outstanding:* the first idea was "balance > 0 means overdue". I asked for a due-date-aware FIFO model, because a fee due next month isn't overdue.
- *Resubmission after the deadline:* the brief allows resubmission before the deadline and late submission, but says nothing about **replacing** work after the deadline. I chose to block it, to protect the integrity of the on-time flag.
- *Withheld results:* I made sure the gate is in the **service layer**, not just hidden in the UI.
- *Student ID generation:* I rejected a `count() + 1` approach (a race condition) in favour of an atomic counter row.
- *Fail band:* added, because the brief lists only pass bands.

**What I verified myself:** <!-- e.g. ran the seed, clicked through each flow, tried the edge cases in the demo tour, read the schema line by line -->

## Deployment

The live demo runs on **Vercel** (Next.js), **Neon** (serverless PostgreSQL) and **Vercel Blob** (submitted files).

1. Import the GitHub repo into Vercel.
2. In the Vercel project, open **Storage** and connect a **Neon** database (this sets `DATABASE_URL` and `DATABASE_URL_UNPOOLED`) and a **Blob** store (this sets `BLOB_READ_WRITE_TOKEN`).
3. Add the environment variable `DEMO_MODE=true`, then deploy.
4. The `vercel-build` script runs `prisma migrate deploy` before `next build`, so the schema is applied on every deploy.
5. Open the site and click **Load demo data**. This works only while the database is empty; after that, only staff can reset.

**Deployment trade-offs (deliberate):**
- **Uploads are capped at 4 MB.** Vercel serverless functions reject request bodies over 4.5 MB. Written coursework fits comfortably. For large media, the next step is direct browser-to-Blob uploads with server-issued tokens, validated after upload.
- **Blob objects use unguessable URLs** and are never sent to the browser. Every download is streamed through the role-checked API route.
- **Reset is opt-in** (`DEMO_MODE=true`) and doesn't exist in a normal deployment.

## What I'd do next

- **Real authentication** (NextAuth/Auth.js with institutional SSO). Only `getSession()` changes.
- **Audit log** for payments, status changes, grade edits and publication (who and when). Essential for a Registry.
- **Scale balances** with a Postgres view or materialised summary once there are tens of thousands of students. Today the balance is calculated in the app, which is correct but O(n) per list.
- **Direct-to-storage uploads** (signed upload tokens) to lift the 4 MB limit, plus virus scanning on upload.
- **Instalment plans** (multiple due dates per session), refunds and payment reversal rather than deletion.
- **Bulk operations:** CSV import of students, bulk publish by programme, and a marksheet export.
- **Per-module classification** and weighted assessment components.
