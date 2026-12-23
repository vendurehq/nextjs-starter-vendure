# Test server

An in-memory Vendure 4 server with five products, three collections, a shipping method and a payment method. CI builds the storefront against it. To use it locally:

```bash
cd .github/test-server
npm ci
PORT=3000 npm start
```

It has one Market, `eu`, which sells in EUR to Austria and Germany. With `SEVERAL_MARKETS=true` it has two more: `uk` sells in GBP to the United Kingdom, `fr` sells in EUR to France. The Desk Lamp has no price in `fr`, so a cart with it cannot move there.

The T-Shirt has two colors with an image each, and a third without one.

`GET /password-reset-token?email=` and `GET /verification-token?email=` return the tokens that the emails would contain. A cart line of three items cannot be removed, which tests a refusal of the server.

It prints `Test server ready` when it can be used, and loses all data when it stops. The administrator is `superadmin` with the password `superadmin`.

## Browser tests

`storefront.spec.mjs` checks a built storefront against this server. Build and start the storefront on port 3001 with `VENDURE_SHOP_API_URL` set to this server and `REVALIDATION_SECRET=test`, then:

```bash
npx playwright install chromium
SEVERAL_MARKETS=true REVALIDATION_SECRET=test npm test
```

Build the storefront again when you change `SEVERAL_MARKETS`, and leave `SEVERAL_MARKETS` out for one Market. `STOREFRONT_URL` and `VENDURE_SHOP_API_URL` set other addresses.

## Version of Vendure

`@vendure/core` is pinned to a nightly build of Vendure 4. After changing the version, start the server and update the storefront's schema and types, or CI fails:

```bash
npx gql.tada generate schema http://localhost:3000/shop-api --output schemas/shop-api.graphql
npx gql.tada generate output
```
