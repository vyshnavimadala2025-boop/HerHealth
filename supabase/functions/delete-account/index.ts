// SIRILA delete-account — Phase 2 permanent account deletion (server side).
//
// Called by the signed-in user's browser with their own access token:
//   supabase.functions.invoke('delete-account')
// The request body is ignored; the account is always the token's own.
//
// Unlike the other functions in this folder, this one needs the
// service-role key (Auth admin deleteUser, Storage removal, and the
// service_role-only account_deletion_* RPCs from
// 0027b_user_data_deletion.sql). The key is read from this function's
// server-side environment only (SUPABASE_SERVICE_ROLE_KEY is provided by
// the Supabase runtime) and never sent to, or present in, the frontend.
//
// Required secrets (set with `supabase secrets set`, never committed):
//   ACCOUNT_DELETION_HMAC_SECRET   >= 32 chars; keys the anonymous id stored
//                                  in account_deletion_requests. Rotating it
//                                  only affects matching of in-flight retries.
//   ACCOUNT_DELETION_ALLOWED_ORIGIN  the ONE browser origin allowed to call
//                                  this function, exactly as the browser
//                                  sends it (e.g. https://app.example — no
//                                  path, no trailing slash, no wildcard).
//                                  Missing or malformed -> 500, nothing runs.
// Storage (see storage.ts):
//   ACCOUNT_DELETION_STORAGE_BUCKETS  REQUIRED buckets (comma-separated) whose
//                                  objects live under "{user_id}/…". Each must
//                                  exist; a missing one fails the deletion.
//                                  Default: none.
//   ACCOUNT_DELETION_OPTIONAL_STORAGE_BUCKETS  buckets that may not exist yet;
//                                  only a genuine "bucket not found" is
//                                  skipped. Default: ai-visual-insight-images
//                                  (held migration 0034). Move it to the
//                                  required list once 0034 is restored.
// Objects the user owns in any other bucket are found through
// account_deletion_storage_objects (0027b) and removed as well.
//
// Request handling lives in entry.ts (the full request flow, tested through the
// real index.ts by index.test.ts) and handler.ts (CORS gate and deletion
// steps, unit-tested). This file only reads the environment, creates the real
// service-role client and starts the server. It must not answer any request
// itself: an earlier version returned 204 for every OPTIONS here, which
// bypassed the exact-origin preflight in handler.ts (review finding IR-01).

import { createClient } from 'jsr:@supabase/supabase-js@2'
import { createDeleteAccountEntry } from './entry.ts'

Deno.serve(
  createDeleteAccountEntry(
    {
      SUPABASE_URL: Deno.env.get('SUPABASE_URL'),
      SUPABASE_SERVICE_ROLE_KEY: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY'),
      ACCOUNT_DELETION_HMAC_SECRET: Deno.env.get('ACCOUNT_DELETION_HMAC_SECRET'),
      ACCOUNT_DELETION_ALLOWED_ORIGIN: Deno.env.get('ACCOUNT_DELETION_ALLOWED_ORIGIN'),
      ACCOUNT_DELETION_STORAGE_BUCKETS: Deno.env.get('ACCOUNT_DELETION_STORAGE_BUCKETS'),
      ACCOUNT_DELETION_OPTIONAL_STORAGE_BUCKETS: Deno.env.get('ACCOUNT_DELETION_OPTIONAL_STORAGE_BUCKETS'),
    },
    (url, serviceRoleKey) =>
      createClient(url, serviceRoleKey, { auth: { autoRefreshToken: false, persistSession: false } }),
  ),
)
