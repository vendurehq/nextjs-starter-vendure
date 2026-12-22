---
type: minor
areas:
  - platform.vendure
  - tooling
---

## Intent

Make Shop API query responses cacheable over HTTP by sending anonymous queries as GET requests with automatic persisted queries.

## Invariants

- Anonymous queries send only the document hash over GET. A full document is only sent as POST.
- Mutations, queries with an auth token, order lookups by code and cart, account and checkout queries are POST.
- A server that has not seen a hash, has persisted queries disabled, or refuses the GET still answers the query.

## Integration guidance

Adopt `src/platform/vendure/persisted-query.ts` and route queries in `src/platform/vendure/api.ts` through it. Keep your own headers: they are passed to both the GET and the POST. Proxies in front of your Vendure server must allow GET on the Shop API and the `apollo-require-preflight` header, and a cache there must not cache requests that carry an `Authorization` header or a session cookie, and must keep channel tokens apart. It must also not store a response that sets a cookie, returns an auth token header or contains GraphQL `errors`. If you use the `/api/revalidate` webhook, purge that HTTP cache before calling it, or call it only after that cache's TTL has passed: otherwise the storefront can re-fetch and keep the old response.

## Verification

- Load a catalog page and confirm the server receives GET requests with a persisted query hash, followed by a POST only the first time.
- Add an item to the cart, sign in and sign out, and confirm the cart and account pages show current data.
