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
- Every GraphQL operation is valid against `schemas/shop-api.graphql`.
- `ProductVariant.purchasable` decides whether a variant can be added to the cart, and its `reason` is shown when it cannot. A variant without a price in the Market shows no price.
- A cart line with a `notPurchasableReason` is marked in the cart. The server checks the lines again at checkout, and the customer returns to the cart if a line still cannot be bought.
- A price is formatted with the `currencyCode` returned by the same query.
- A rejected coupon removal shows the server's message.

## Integration guidance

- Rename `VENDURE_CHANNEL_TOKEN` to `VENDURE_SALES_CHANNEL_TOKEN`, and `VENDURE_CHANNEL_TOKEN_HEADER` to `VENDURE_SALES_CHANNEL_TOKEN_HEADER`. Do the same for the `NEXT_PUBLIC_` variant. Remove `__default_channel__`: leave the token unset unless the server has several SalesChannels.
- `getActiveChannel()` and `getActiveCurrencyCode()` are removed. Use the `currencyCode` of the data being shown. If a customisation needs the Store, Market or SalesChannel, query `activeScope`.
- In calls to `query()` and `mutate()`, `VendureRequestOptions.channelToken` is now `salesChannelToken`, and `currencyCode` is removed.
- `ProductInfo` no longer takes a `currencyCode` prop: its variants need `currencyCode` and `purchasable`.
- `removePromotionCode()` takes `(previousState, formData)` and `adjustQuantity()` takes `(lineId, previousState, formData)`. Both return `{error?}`: call them through `useActionState` and show the error.
- Delete `src/features/currency` and the currency picker. Remove the currency from custom cache keys and tags.
- Replace `schemas/shop-api.graphql` with your server's schema if it has custom fields, regenerate `src/graphql-env.d.ts`, then run `npm test` to find custom operations that need changes.
- `setOrderShippingMethod` takes `shippingMethods: [{shippingMethodId}]`, and `removeCouponCode` returns a union.
- `ShippingLine.shippingMethod`, `ProductVariant.priceWithTax` and the price and currency of a search result can be null.

## Verification

- Run `npm test`, `npm run check-types` and `npm run build` against a Vendure 4 server.
- Browse, search, add to cart, change a quantity, apply and remove a coupon, and place a guest order.
- Sign in and open the order history.
