---
type: patch
areas:
  - collections
  - products
  - site
---

## Intent

Do not keep an empty catalog for a day. A storefront which starts while the server is still being set up, or while the search index is being built, showed no Featured Products or collections until it restarted.

## Invariants

- An empty list of collections or featured products is cached with the `minutes` profile.
- A filled one is still cached with the `days` profile.

## Integration guidance

The lifetime which a `'use cache'` function sets overrides the one of the functions it calls. Add the `cacheLife('minutes')` line to your own cached components which show these lists.

## Verification

- Start the storefront against a server without collections, add one, and reload after a minute. The first reload may still show the old page.
