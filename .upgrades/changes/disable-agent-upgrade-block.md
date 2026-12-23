---
type: patch
areas:
  - tooling
---

## Intent

Stop `next dev` from writing an upgrade block into the committed `AGENTS.md`. Next.js 16.4 added `experimental.agentUpgrade`, which `agentRules: false` does not cover.

## Invariants

- `next dev` changes no committed file.
- `next` and `eslint-config-next` are at 16.5.2 or later.

## Integration guidance

Update both packages and keep `experimental.agentUpgrade: false`. To get the reminders about security releases from Next.js, remove that setting and commit the block it writes.

## Verification

- Run `.github/test-server/check-dev-clean.sh` against a running Shop API.
