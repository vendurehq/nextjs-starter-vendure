---
type: minor
areas:
  - authentication
  - cart
  - checkout
  - collections
  - markets
  - products
  - search
  - platform.vendure
  - site
  - tooling
---

## Intent

Let customers choose between the Markets of a Vendure 4 server. Prices, currency, cart and checkout countries follow the choice. A storefront with one Market looks and behaves as before.

## Invariants

- The picker is shown only if the customer can choose between at least two Markets. With fewer, no Market header is sent, the Market cookie is not read, and static pages stay static.
- The choice is kept in the `vendure-market` cookie. An unknown or removed Market falls back to the default Market.
- The code of the Market is an argument of every `'use cache'` function which sends a request, so a price of one Market is never served in another.
- A cart with items stays in its Market until `setOrderMarket` moves it. The storefront moves it when the customer chooses another Market, and says what changed.
- After every sign-in, the cart moves to the Market which the customer has chosen on this device. If the customer has not chosen one, the storefront takes over the Market of the cart, and the cart does not change.
- A password reset and the verification of an email address keep the cart of the guest, like sign-in.
- Nothing changes when the customer chooses the current Market, or when the cart is in that Market already.
- The Market does not change if the cart cannot move. If the new Market does not sell some items, the customer decides whether to remove them.
- A shipping address in a country outside the new Market is removed, and the customer is told.
- A cart that cannot move keeps its Market. The cart and the checkout say so and offer to move it. The customer can still check out.
- The checkout offers the countries of the Market of the cart. The server decides whether an address or a checkout is allowed.
- The SalesChannel token still comes from the environment.

## Integration guidance

- The storefront needs a server whose Shop API has `activeScope.availableMarkets` and `Order.market`.
- Add `src/features/markets`, `src/platform/vendure/market.ts` and `src/platform/vendure/request.ts`. The transport moved from `api.ts` to `request.ts`. Move your changes to it there.
- Add `marketCode: string | undefined` to each of your own `'use cache'` functions which calls `query()`, pass it on as an option of `query()`, and get the value with `getMarketCode()` in the component which calls the function. That component reads a cookie, so it needs a `<Suspense>` boundary. `npm test` finds requests without it.
- `query()` and `mutate()` with `useAuthToken` use the chosen Market by themselves. Pass `marketCode` to other requests which return prices.
- `getTopCollections()` takes the code of the Market as its second argument.
- After your own mutations which sign the customer in, call `completeSignIn(result.token)` instead of `setAuthToken()`. It also makes the Market and the cart match. Send these mutations with `useAuthToken`, or the cart of the guest is lost.
- Pass `market` of the order to `filterMarketCountries()` to get the countries of the checkout.
- The home page shows products of the first top-level collection, and no longer needs a collection `electronics`. Without products the section is left out.
- `setShippingAddress()` returns `{error?}`. Show the error.
- The footer and the "not found" page load their collections in a component of their own, inside `<Suspense>`.
- Change `getMarketName()` to give your Markets other names.
- If the server uses another name for the Market header, set `VENDURE_MARKET_HEADER`.
- Send the cache tag `markets` to `/api/revalidate` when the Markets change. The other tags cover all Markets.

## Verification

- With one Market: no picker is shown, and `npm run build` still prerenders the home page with its prices.
- With several Markets: change the Market with the mouse and the keyboard, on a wide and a narrow screen. Check the prices of the home, collection, product and search pages, also after going back in the browser.
- Change the Market with items in the cart, with an item that the new Market does not sell, and with a shipping address that it does not ship to.
- Sign in, reset a password and verify an email address with a cart from another Market, with and without a chosen Market.
- Choose the current Market during checkout: nothing changes.
- Place an order in each Market.
