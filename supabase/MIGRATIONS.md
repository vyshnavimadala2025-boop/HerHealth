# Supabase migrations: order, status and rules

The migrations in `supabase/migrations/` are **applied manually** in the
Supabase SQL Editor, one file at a time, in the order below. This repo has no
automated migration runner: there's no Supabase CLI project (`config.toml`),
no CI workflow and no npm script. The SQL Editor keeps no migration-history
table, so this file is the record of order and status.

## Restoration order

| Step | Migrations | Status |
|---|---|---|
| 1 | `0001` – `0027` (core: profiles, wellness modules, admin, feedback) | Verified on a disposable local database. **Not yet applied to hosted.** |
| 2 | `0027a_core_hardening.sql` | Verified locally (622/622 checks). **Not yet applied to hosted.** |
| 3 | `0027b_user_data_deletion.sql` | Verified locally (838/838 database checks, 14/14 prerequisite-guard checks, 10/10 concurrency checks; 55/55 + 61/61 local Supabase Auth/Storage checks, re-run after the IR-01 entry-point fix). **Not yet applied to hosted.** |
| 3a | `0027c_activity_and_hydration.sql` | Added 30 Dec 2026 on owner approval. Verified the same day on a throwaway local database, then applied to the local development stack only (127.0.0.1:54322). **Not applied to staging or production (no hosted project).** |
| 4 | `0028` onward | **Held.** Each block needs its own separate approval (AI and clinical safety, Visual Insight, Interaction Intelligence, subscriptions, payments). |

Apply step 2 **only after 0027**, step 3 **only after 0027a**, step 3a **only after 0027b**, and all of them before anything from 0028 onward. 0027b checks the 0027a security state itself and refuses to run without it.

## `0027a_core_hardening.sql`

### Purpose

Security and data-integrity hardening for the core tables, found during local
verification of 0001–0027. It touches only `profiles`, `feedback_submissions`
and `goal_progress_entries`. It is not destructive and changes no data.

### Defects fixed

| # | Defect | Fix |
|---|---|---|
| D1 | Users could change their own `profiles.email` (shown on admin screens) and `created_at`. | Column-level UPDATE grant limited to the fields the apps edit: `full_name`, `age_range`, `tracking_preferences`, `onboarding_completed`, `onboarding_completed_at`, `pcos_tracking_enabled`. |
| D2 | Users could preset `status`/`priority`/`admin_notes` on their own feedback, and read `admin_notes`/`priority` through the API. | Column-level INSERT (`user_id`, `type`, `description`, `category`) and SELECT (everything except `admin_notes` and `priority`). Admin RPCs are unaffected. |
| D3 | Users could attach goal progress to another user's goal, and the error revealed whether a goal ID existed. | The INSERT policy also requires the goal to belong to the caller. Foreign and missing goals now return the same error. |
| D4 | Sign-ups without an email (phone, anonymous, some social logins) failed, because `profiles.email` was NOT NULL. | `profiles.email` is nullable. No placeholder email is ever written. |

### Local verification

- **Setup:** a fresh disposable PostgreSQL 17 database (loopback only), running 0001–0027 and then this file.
- **Result:** 622/622 checks passed, compared with 592/622 before the fix. The 30 earlier failures were exactly D1–D4.
- **Regressions:** none, across two-account isolation, admin authorization, signup and account deletion.
- **Re-run:** running this file a second time is clean.
- **Ordering safety:** applying it before 0027 fails and rolls back completely, so nothing is half-applied.

### Ordering caveats

- **Correct order.** These sorts list `0027_…`, then `0027a_…`, then `0028_…`:
  - `ls`
  - macOS Finder
  - byte/ASCII and locale sorts
  - numeric-aware sorts, such as VS Code's explorer
- **Wrong order.** These put `0027a` before `0027`:
  - version sort (`sort -V`)
  - collations that ignore punctuation

  Don't use them to decide the order.
- **Supabase CLI.** Its migration filename pattern (`<digits>_name.sql`) **does not match `0027a_…`**. If this project ever moves to `supabase db push`, this file would be skipped. Before adopting the CLI, this file needs a CLI-compatible name, which is a separate, approved decision.

## `0027b_user_data_deletion.sql`

### Purpose

Server-side support for the two deletion actions on the Profile page:

| Action | How it runs | What it removes | What it keeps |
|---|---|---|---|
| **Delete all wellness data** | RPC `delete_my_wellness_data()`, called with the user's own session. It takes no arguments and uses `auth.uid()`. | All 19 wellness tables, in one transaction. Also resets `age_range`, `tracking_preferences` and `pcos_tracking_enabled`. | The login, profile identity (name, email, creation date), onboarding status and feedback. It returns counts only. |
| **Delete account** | Edge Function `supabase/functions/delete-account`, which uses the service-role key **server-side only**. | All of the user's app data, including feedback and admin notes on it, their Storage objects and their Auth user. | Only an anonymous deletion-request record (see below). |

### What the migration adds

- **Prerequisite guard (runs first).** The file checks the system catalog and refuses to run, creating nothing, unless the 0027a security state is present:
  - `profiles.email` is nullable;
  - `profiles` has no table-level UPDATE for `anon` or `authenticated`, has the six column-level UPDATE grants, and `id`, `email` and `created_at` are not client-updatable;
  - `feedback_submissions` has column-level INSERT and SELECT only, and `status`, `priority` and `admin_notes` can't be inserted, nor `priority` and `admin_notes` read;
  - the goal-progress INSERT policy contains the `wellness_goals` ownership check, and no other permissive policy allows INSERT without it;
  - all 22 core tables exist with RLS enabled.

  The error names every missing item and says to apply 0027a first.
- **`account_deletion_requests`**: a deletion-request log.
  - Its only identifier is an HMAC-SHA256 of the user ID, keyed by a server-side secret (`ACCOUNT_DELETION_HMAC_SECRET`).
  - It has no foreign key and holds no raw user ID, email or wellness content.
  - It stores the status, attempt count, timestamps and a short error code from a fixed list.
  - RLS is on, with no policies. No client role, including `service_role`, can read it directly. It is not shown in the admin UI.
- **Retention (final).** Three things are distinct here:

  | | What it is | Guarantee |
  |---|---|---|
  | **Enforced deadline** | `expires_at = least(requested_at + 30 days, completed_at + 30 days)`, stored on every row and kept by a trigger. | Never later than 30 days after creation. Completion, retries, status changes and direct updates by any role cannot extend it (tested). |
  | **Scheduled clean-up** | The `pg_cron` job `sirila_expire_account_deletion_records` runs `account_deletion_expire_records()` every 15 minutes (`*/15 * * * *`). | A record past its deadline is physically deleted at the next run, so it may still exist for up to about 15 minutes after the deadline. |
  | **Without `pg_cron`** | The migration prints a NOTICE and schedules nothing. Expiry then runs only at the start of each deletion request. | **The 30-day maximum is not met** when no deletion requests arrive. `pg_cron` is required in production. |

  - Expiry deletes every row past its deadline: completed, failed, pending and incomplete.
  - A retry within the window reuses the record and keeps its deadline. A request made after its record has expired starts a new record with its own 30 days.
- **Internal functions** for the Edge Function, granted to `service_role` only: `account_deletion_begin`, `_purge`, `_complete`, `_fail` and `_storage_objects`.
  - `account_deletion_storage_objects` lists the Storage objects the user owns in any bucket (reading `storage.objects`), so that none is left behind.
  - `account_deletion_purge` locks the user's `auth.users` row before its admin check.
  - `_purge_user_wellness_data` cannot be called by any API role.
- **Last-administrator protection:** triggers on `admin_roles` (statement-level DELETE and TRUNCATE) refuse any change that would leave no administrator.
  - This covers deleting an admin's Auth user, because the cascade is blocked too.
  - **Concurrent removals (IR-03, fixed in 0027b, verified locally only):**
    - **The problem:** the earlier 0027b checked "is any administrator left?" without serialising. Two transactions that each removed a *different* administrator at the same moment both passed, leaving **zero** administrators. This was reproduced locally.
    - **The fix (v2), in `admin_roles_keep_one_admin`:** when a statement removes administrators, the trigger:
      - refuses the change inside a **REPEATABLE READ** transaction: SQLSTATE `25001`, hint `last_admin_isolation`, message "administrator roles can only be removed in READ COMMITTED or SERIALIZABLE transactions";
      - otherwise takes `pg_advisory_xact_lock(7300270027)`, a key used for nothing else, and only then checks that an administrator remains.
    - **Why REPEATABLE READ is refused:** under REPEATABLE READ the check still reads the transaction's original snapshot after waiting for the lock, so the lock alone (the rejected v1) still left zero administrators.
    - **Behaviour by isolation level:**
      - READ COMMITTED: the second removal waits for the lock, sees the first one committed, and is refused (`last_admin`);
      - SERIALIZABLE: PostgreSQL aborts one side (`40001`);
      - REPEATABLE READ: refused before any change.
    - **Unaffected:**
      - deletions that remove no administrator never take the lock, including in REPEATABLE READ;
      - the TRUNCATE trigger is unchanged.
    - Hosted behaviour is unverified until staging runs. Recovery from a mistake is still a manual `insert into public.admin_roles` in the SQL Editor.
- **Admin accounts can't be deleted while they hold a role, by any path.** A BEFORE DELETE trigger on `auth.users` (`account_deletion_refuse_admin_user_delete`) refuses the delete, so the Edge Function, the dashboard and SQL are all stopped.
  - Another administrator must remove the role first.
  - This closes a race found in review: a role assigned after the function's admin checks but before Auth deletion used to be removed silently by the cascade, deleting an admin account.
  - It is race-free because a role assignment holds a key-share lock on the `auth.users` row (tested with two concurrent sessions in both orders).
  - The Edge Function still refuses admin accounts up front (`409 admin_role_present`).
  - The file creates this trigger only if it doesn't exist, and never drops it, because `auth.users` is owned by `supabase_auth_admin`.

### Deploying the Edge Function (hosted; needs separate approval)

- **Required:**
  - `ACCOUNT_DELETION_HMAC_SECRET`: random, at least 32 characters, never in the repo or the frontend.
  - `ACCOUNT_DELETION_ALLOWED_ORIGIN`: the one production web origin, exactly as browsers send it (for example `https://app.example`, with no path, slash or wildcard). It must come from whoever owns the production domain; **it isn't recorded anywhere in this repo.**
  - The platform-provided `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.
- **Storage:**
  - `ACCOUNT_DELETION_STORAGE_BUCKETS` lists **required** buckets, each of which must exist (default none).
  - `ACCOUNT_DELETION_OPTIONAL_STORAGE_BUCKETS` lists buckets that may not exist yet (default `ai-visual-insight-images`, from held 0034). Only a genuine "bucket not found" is skipped; any other bucket error fails the deletion.
  - Objects the user owns in any other bucket are removed too.
- **CORS** (one decision point, `corsGate` in `handler.ts`, used by the deployed entry point `index.ts` → `entry.ts`):
  - Only the configured origin gets `Access-Control-Allow-Origin`, compared character for character. There is never a wildcard.
  - A preflight (`OPTIONS`) from that origin gets `204` with:
    - `Access-Control-Allow-Methods: POST`;
    - `Access-Control-Allow-Headers: authorization, apikey, x-client-info`, exactly what `supabase.functions.invoke('delete-account', { method: 'POST' })` sends;
    - `Access-Control-Max-Age: 600`;
    - `Vary: Origin`.
  - A preflight never reaches authentication or any deletion step.
  - Any other browser origin, including `null` and lookalikes, gets `403 origin_not_allowed` with no CORS grant, before the token is checked.
  - Requests without an `Origin` header (native clients) still need a verified token. CORS is not authentication.
  - **Before the IR-01 fix**, `index.ts` answered every `OPTIONS` itself with `204` and no CORS grant, so the exact-origin preflight never ran and browser deletion could not work. `index.ts` now only reads the environment and calls `Deno.serve(createDeleteAccountEntry(...))`.
- **Failure behaviour:** if a required setting is missing or malformed, the function returns `500 server_misconfigured` and deletes nothing.
- **Keep the HMAC secret stable.** Changing it means retries can't find earlier requests.

### Local verification

- **Database (disposable PostgreSQL 17):**
  - 0001–0027, 0027a, 0027b and a second run of 0027b all apply cleanly.
  - 838/838 checks passed: the 622 earlier checks plus 216 deletion checks, including retention, the admin race and the storage lookup.
  - **Prerequisite guard:** 14/14 cases, covering missing 0027a, each 0027a item reverted, a missing table and RLS disabled. Each case either applies cleanly or is refused with nothing created, including in SQL-Editor-style execution.
  - **Admin race:** 10/10 two-session concurrency checks.
- **Local Supabase stack (CLI, Docker, loopback only, never hosted):**
  - The same files were applied manually with `psql`, in the order above.
  - The CLI's migration runner was not used, because it does not accept the `0027a`/`0027b` filenames (see below).
  - The Edge Function was served locally against real Auth (GoTrue) and Storage.
  - 61/61 hardening checks passed (re-run on the fixed entry point):
    - exact-origin rejection (403) on the real runtime;
    - a signed-out (revoked) but unexpired token is rejected (401, nothing touched) under both `global` and `local` sign-out;
    - the admin-role race against real GoTrue;
    - Storage failure injection (object silently kept, permission failure, missing required bucket);
    - owned objects outside the prefix removed;
    - a missing origin configuration fails closed.
  - 55/55 integration checks passed (re-run on the fixed entry point), covering retention deadlines, the pg_cron job, two-account isolation, wellness deletion, account deletion, Storage and Auth removal, the admin restriction, retry after an injected failure and concurrent requests.
  - With `pg_cron` enabled, the expiry job is registered once, including across reruns.
- **CORS evidence, by level:**

  | Level | What was tested | Result |
  |---|---|---|
  | Handler unit tests (`handler.test.ts`) | `handleDeleteAccount` / `corsGate` called directly with fakes. This level does **not** load `index.ts`. | Pass |
  | Entry-point tests (`index.test.ts`) | The **real `index.ts`** loaded with `Deno.serve` captured and only the Supabase SDK faked: preflight grant, rejected origins (`null`, lookalikes, scheme, port, case, slash), fail-closed origin config, POST through the full handler, OPTIONS never touching deletion. Against the pre-fix `index.ts`, 23 of these 33 tests fail. | 33/33 pass |
  | Local Edge Runtime, direct (bypassing Kong) | The fixed function on edge-runtime 1.83.0 | The allowed origin gets `204` with the exact origin, methods and headers. Foreign, lookalike and `null` origins get `403`. The runtime passes `OPTIONS` to the function. |
  | Local CLI gateway (Kong) | Requests through `127.0.0.1:54321` | Kong's `cors` plugin answers preflights itself (`200`, `ACAO *` for any origin) and rewrites ACAO to `*` on responses. This is a property of the local CLI gateway, not of the function. |
  | Hosted gateway | — | **Not verified.** It must be checked in staging. |

  - The earlier claim that "the CLI's edge-runtime main service answers OPTIONS before the function runs" was wrong. That `204` with no ACAO came from `index.ts` itself (IR-01).
  - With JWT verification on, the local runtime rejects a POST without a valid JWT (`401`) **before** the function runs, and without any CORS grant. A browser then can't read that `401`, so the app would report an unknown failure instead of "signed out" (inferred; not exercised in a browser). Nothing is deleted. The hosted behaviour is not verified.
- **Not verified:** hosted Supabase, the hosted gateway's CORS and JWT behaviour, hosted secrets, a hosted Storage bucket, and production `pg_cron`.

### Ordering caveats

Same as 0027a: `0027b_…` sorts after `0027a_…` and before `0028_…` in byte order. The Supabase CLI filename pattern **does not match it**, so moving to `supabase db push` needs a separately approved rename.

### Future integration requirements

These must be resolved before the corresponding held migrations are applied:

1. **AI data (0028 onward).** AI tables are not part of wellness-data deletion. Before AI tables go live, **account deletion must also remove all of the user's AI records.**
   - These tables exist today: `ai_conversations`, `ai_messages`, `ai_memory`, `ai_symptom_journal_entries`, `ai_feedback`, `ai_safety_events`, `ai_visual_insight_images` and the Interaction Intelligence tables.
   - In the held files, all of them cascade from `auth.users`.
   - Re-verify this with tests for every table when the files are restored. Move `ai-visual-insight-images` from the optional to the required bucket list once 0034 exists.
   - Whether `ai_safety_events` may be deleted outright, or must be kept in anonymised form for safety audit, is a decision for the clinical-safety workstream.
2. **Subscriptions (0043).** `subscription_events.user_id → subscriptions(user_id) ON DELETE RESTRICT` would block the Auth cascade for any user with subscription events. Account deletion would then stop at `auth_delete_failed`, after app data was already removed; a retry would finish it once the cause is fixed. A retention or anonymisation decision for billing records is needed first.
   - The events are **not payment-only**. The held files also write them on:
     - user self-cancel and downgrade to free (0046 `cancel_own_subscription`, `downgrade_own_subscription_to_free`);
     - admin plan changes (0046 `admin_set_user_subscription`);
     - provider mapping and verification (0047–0049).

     Users who never paid can therefore be affected.
   - The held sequence now runs to `0054`.
3. **New user-owned tables** must cascade from `auth.users` (or be purged by `account_deletion_purge`). They must be added to `_purge_user_wellness_data` if they hold wellness data.

## `0027c_activity_and_hydration.sql`

### Purpose

Tables for daily activity and water (platform-enhancement P1, doc 05): `activity_daily` (one row per user, local date and source: `healthkit`, `health_connect` or `manual`), `movement_goals` (one row per user) and `hydration_daily` (one row per user and date).

### What it does

- Creates the three tables with own-row RLS (select, insert, update, delete), no admin read policy, and **no privileges for `anon`** (the 0027a lesson).
- Range checks match the web input validation. Dates may be up to one day ahead of the server's UTC date, since local dates can run ahead.
- **Replaces `_purge_user_wellness_data()`** with the 0027b body plus the three new tables. So "Delete all wellness data" and account deletion now cover 22 wellness tables. No held migration redefines this function.
- A prerequisite guard refuses to run, creating nothing, unless 0027b's purge function and the `set_profiles_updated_at()` trigger function exist. A post-check confirms RLS is enabled on the three tables.

### Status and next steps

- **Verified 30 Dec 2026 on a throwaway database.** This was a separate `supabase/postgres:17.12.0.012` container (the image the local stack uses), removed afterwards.
- **Applied to the local development stack only (127.0.0.1:54322) on 30 Dec 2026, owner approval.** It ran as one transaction. Afterwards: RLS is on with 4 policies per table, `anon` has no access (the API returns 401 for each table), the shared purge has 22 deletes (19 before), and `authenticated` still can't call it. **Not applied to staging or production (no hosted project).**
  - **Applying:** 0001–0027b applied in order without errors. 0027c then applied cleanly, and a second run also succeeded (idempotent).
  - **Prerequisite guard:** on an empty database, 0027c stopped with its prerequisite message and created nothing.
  - **24 behaviour checks passed:**
    - **Isolation:** two-account isolation; inserting for another user is blocked; another user's rows can't be updated.
    - **Rows:** manual and device rows can coexist for one date; upsert on (user, date, source) updates in place, and missing values stay null.
    - **Constraints:** the unique and check constraints reject empty rows, negative steps, unknown sources, dates more than a day ahead, 41 glasses, and step goals under 500.
    - **Trigger:** the `updated_at` trigger refreshes the timestamp.
    - **Access:** `anon` is denied on all three tables; `authenticated` can't call `_purge_user_wellness_data` directly.
    - **Deletion:** `delete_my_wellness_data()` removes only the caller's rows from all three tables. The shared purge used by account deletion reports and removes them. Rows cascade when the auth user is deleted.
  - **Columns:** they match what the web service and the mobile sync write.
  - **Test-harness note:** the bare image's `auth.uid()` reads only `request.jwt.claim.sub`, so the tests set that as well as `request.jwt.claims`. The running stack's auth service installs the fuller version.
- Shares the 0027a/0027b Supabase CLI filename caveat.
- After applying: add the three tables to the web export, add an "Activity & water" deletion category, and make `/activity` a normal route.

## Rules for every migration

1. **Apply each file exactly once, in order.** Don't re-run migrations blindly:
   - Some can't be re-run at all: 0001, 0003 and 0027 fail with "already exists".
   - Re-running an older file can silently undo a later fix. For example, re-running 0007 would restore the weaker goal-progress policy that 0027a replaced.
   - Run each file as one script, so that a failure rolls back the whole file.
2. **`profiles.email` can be NULL.**
   - It is copied from `auth.users.email` at signup, and is NULL for phone, anonymous or email-less social accounts.
   - It isn't client-editable, and it isn't re-synced if a user later changes their login email.
   - Before enabling phone, anonymous or social login, update the app types that assume a string email (`Profile.email`, the admin user `email`) to `string | null`.
3. **New editable columns need an explicit column grant.**
   - Since 0027a, `profiles` (UPDATE) and `feedback_submissions` (INSERT and SELECT) use column-level permissions for `authenticated`.
   - A migration that adds a column users should edit (on `profiles`) or submit or read (on `feedback_submissions`) must also add, for example, `grant update (new_column) on public.profiles to authenticated;`.
   - Without it, the app gets `42501 permission denied`.
4. **Never use the service-role key** from the frontend or mobile app, and never put secrets in migrations.
