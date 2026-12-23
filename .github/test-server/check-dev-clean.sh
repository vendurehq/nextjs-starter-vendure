#!/usr/bin/env bash
# Starts the dev server and checks that it has not changed a committed file. Run it from the
# root of the storefront, with VENDURE_SHOP_API_URL pointing at a running Shop API.
set -euo pipefail

port="${1:-3002}"
log="$(mktemp)"

# `setsid` gives the dev server its own process group, so all of it can be stopped.
# Next.js writes into AGENTS.md only if it sees that an AI agent runs it.
AI_AGENT=ci setsid npx next dev --port "$port" > "$log" 2>&1 &
pid=$!
trap 'kill -- -"$pid" 2>/dev/null || true' EXIT

curl --fail --silent --show-error --output /dev/null \
  --retry 60 --retry-delay 1 --retry-connrefused --max-time 120 "http://localhost:$port/en" \
  || { cat "$log" >&2; exit 1; }

git diff --exit-code
