---
type: patch
areas:
  - site
  - tooling
---

## Intent

Offer the collections which have no room in the header in a "More" menu. Before, only the footer linked to them.

## Invariants

- Every top collection is in the header, either as a link or in the "More" menu.
- "More" is shown only if a collection has no room.
- The menu works with the keyboard.

## Integration guidance

- `skipWrappedItems()` is replaced by `fitItems()`, which `CollectionList` calls.
- The last item of the list is the "More" menu. Keep it last, and keep the width of the list independent of its items (`flex-1` on the `nav`).
- The menu needs the `Navigation` message `more`.
- The `verify` job in CI sets `REVALIDATION_SECRET`, which the browser tests of the menu need.

## Verification

- With more collections than fit, open the "More" menu with the keyboard, and resize the window.
