---
type: major
areas:
  - account
  - authentication
  - cart
  - checkout
  - collections
  - currency
  - orders
  - products
  - search
  - platform.vendure
  - site
  - tooling
---

## Intent

Run the storefront against a Vendure 4 server with one Store, one Market and one SalesChannel. It no longer works with Vendure 3.

## Invariants

- The `vendure-sales-channel-token` header is sent only when a SalesChannel token is configured.
- The currency is that of the active Market. The storefront sends no `currencyCode` parameter and offers no currency picker.
- The Store, Market and SalesChannel are looked up in `src/platform/vendure/scope.ts` only.
- Every GraphQL operation is valid against `schemas/shop-api.graphql`.
- A variant without a price in the Market shows no price and cannot be added to the cart.
- A rejected coupon removal shows the server's message.

## Integration guidance

- Rename `VENDURE_CHANNEL_TOKEN` to `VENDURE_SALES_CHANNEL_TOKEN`, and `VENDURE_CHANNEL_TOKEN_HEADER` to `VENDURE_SALES_CHANNEL_TOKEN_HEADER`. Do the same for the `NEXT_PUBLIC_` variant. Remove `__default_channel__`: leave the token unset unless the server has several SalesChannels.
- Replace `getActiveChannel()` with `getActiveScope()`. Replace `getActiveCurrencyCode()` with the currency of the data being shown, or `market.currencyCode` from the scope.
- Delete `src/features/currency` and the currency picker. Remove the currency from custom cache keys and tags.
- Replace `schemas/shop-api.graphql` with your server's schema if it has custom fields, regenerate `src/graphql-env.d.ts`, then run `npm test` to find custom operations that need changes.
- `setOrderShippingMethod` takes `shippingMethods: [{shippingMethodId}]`, and `removeCouponCode` returns a union.
- `ShippingLine.shippingMethod`, `ProductVariant.priceWithTax` and the price and currency of a search result can be null.

## Verification

- Run `npm test`, `npm run check-types` and `npm run build` against a Vendure 4 server.
- Browse, search, add to cart, change a quantity, apply and remove a coupon, and place a guest order.
- Sign in and open the order history.
