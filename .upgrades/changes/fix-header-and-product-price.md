---
type: patch
areas:
  - markets
  - products
  - site
  - tooling
---

## Intent

Fit the header from 1024 px up, and remove details which are wrong for many shops.

## Invariants

- From 1024 px up, all controls of the header are inside the window. A collection which has no room is in a "More" menu at the end of the list, never cut off.
- The product page shows a price before a variant is chosen.
- No message states a shipping threshold or another amount of money.
- `next dev` changes no committed file.

## Integration guidance

- If you changed the header, keep the left side shrinkable (`min-w-0 flex-1`) and the right side `shrink-0`. Below 1280 px, the language and the account show a short form.
- `skipWrappedItems()` is replaced by `fitItems()`, which `CollectionList` calls. The last item of the list is the "More" menu, so keep it last, and keep the width of the list independent of its items (`flex-1` on the `nav`). The menu needs the `Navigation` message `more`.
- If your shop has free shipping from an amount, add your own sentence to the messages of the home and product features.
- `agentRules: false` in `next.config.ts` stops Next.js from writing into `AGENTS.md`. Remove it if you want that section.

## Verification

- With more collections than fit, open the "More" menu with the keyboard, and resize the window.
- Look at the header at 1024 and 1280 px, signed in, with your longest region name.
- Open a product with options and check the price before and after you choose them.
- Run `npm run dev` and check that no file has changed.
