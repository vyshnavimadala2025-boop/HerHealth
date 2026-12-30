#!/usr/bin/env bash
# Start the web app against the LOCAL Supabase stack only.
#
# - Reads the API URL and anon key from `supabase status -o json` for the
#   local stack (no .env file is read or written; the key is never printed).
# - Refuses to start unless the API URL is exactly http://127.0.0.1:54321.
# - Runs Vite on http://127.0.0.1:3000. VITE_* variables set in the process
#   environment take priority over .env / .env.local in Vite, so a hosted URL
#   in .env.local cannot leak into this session.
#
# Override the stack location with SIRILA_LOCAL_SUPABASE_WORKDIR if needed.
set -euo pipefail

WORKDIR="${SIRILA_LOCAL_SUPABASE_WORKDIR:-$HOME/.cache/sirila-phase2-localstack}"
EXPECTED_URL="http://127.0.0.1:54321"

fail() {
  printf '\n\033[31mdev:local — %s\033[0m\n\n' "$1" >&2
  exit 1
}

command -v supabase >/dev/null 2>&1 || fail "the Supabase CLI is not installed or not on PATH."
command -v node >/dev/null 2>&1 || fail "node is not installed or not on PATH."
[ -d "$WORKDIR" ] || fail "local Supabase workdir not found: $WORKDIR"

if ! STATUS_JSON="$(supabase status --workdir "$WORKDIR" -o json 2>/dev/null)"; then
  fail "local Supabase is not running. Start it with:
    supabase start --workdir \"$WORKDIR\" --network-id sirila-localhost-only"
fi

# Parse with node (no jq dependency). Prints the URL on line 1 and the key on
# line 2 into shell variables only; exits non-zero with a reason on stderr.
PARSED="$(
  printf '%s' "$STATUS_JSON" | node -e '
    let raw = ""
    process.stdin.on("data", (d) => (raw += d)).on("end", () => {
      let status
      try { status = JSON.parse(raw) } catch { console.error("could not parse `supabase status -o json` output"); process.exit(2) }
      const url = String(status.API_URL || "").replace(/\/+$/, "")
      const key = status.ANON_KEY || status.PUBLISHABLE_KEY || ""
      if (!url) { console.error("`supabase status` did not report an API_URL (is the stack fully started?)"); process.exit(3) }
      if (url !== process.argv[1]) { console.error(`refusing to start: local API_URL is ${url}, expected ${process.argv[1]}`); process.exit(4) }
      if (!key) { console.error("`supabase status` did not report ANON_KEY or PUBLISHABLE_KEY"); process.exit(5) }
      process.stdout.write(url + "\n" + key + "\n")
    })
  ' "$EXPECTED_URL"
)" || fail "could not read the local Supabase status (see the message above)."

LOCAL_URL="$(printf '%s\n' "$PARSED" | sed -n 1p)"
LOCAL_KEY="$(printf '%s\n' "$PARSED" | sed -n 2p)"
unset PARSED STATUS_JSON

[ "$LOCAL_URL" = "$EXPECTED_URL" ] || fail "unexpected Supabase URL: $LOCAL_URL"
[ -n "$LOCAL_KEY" ] || fail "empty local Supabase key."

printf '\ndev:local — Supabase: %s (key read from `supabase status`, not printed)\n' "$LOCAL_URL"
printf 'dev:local — App:      http://127.0.0.1:3000\n\n'

VITE_SUPABASE_URL="$LOCAL_URL" VITE_SUPABASE_ANON_KEY="$LOCAL_KEY" \
  exec npx vite --host 127.0.0.1 --port 3000 --strictPort "$@"
