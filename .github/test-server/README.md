# Test server

An in-memory Vendure 4 server with three products, two collections, a shipping method and a payment method. CI builds the storefront against it. To use it locally:

```bash
cd .github/test-server
npm ci
PORT=3000 npm start
```

It prints `Test server ready` when it can be used, and loses all data when it stops. The administrator is `superadmin` with the password `superadmin`.

`@vendure/core` is pinned to a nightly build of Vendure 4. After changing the version, update `schemas/shop-api.graphql` in the storefront too.
