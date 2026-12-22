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

- The picker is shown only if the SalesChannel has at least two allowed Markets. With fewer, no Market header is sent, the Market cookie is not read, and static pages stay static.
- The choice is kept in the `vendure-market` cookie. An unknown or removed Market falls back to the default Market.
- The code of the Market is an argument of every `'use cache'` function which sends a request, so a price of one Market is never served in another.
- A cart with items stays in its Market until `setOrderMarket` moves it. The storefront moves it when the customer chooses another Market, and says that the prices changed.
- The Market does not change if the cart cannot move. If the new Market does not sell some items, the customer decides whether to remove them.
- A shipping address in a country outside the new Market is removed, and the customer is told.
- The checkout offers the countries of the Market. The server decides whether an address or a checkout is allowed.
- The SalesChannel token still comes from the environment.

## Integration guidance

- Set the allowed Markets on the SalesChannel in the Vendure Dashboard. If the list is empty, the server allows every Market, but the Shop API does not list them and the picker is not shown.
- Add `src/features/markets`, `src/platform/vendure/market.ts` and `src/platform/vendure/request.ts`. The transport moved from `api.ts` to `request.ts`. Move your changes to it there.
- Add `marketCode: string | undefined` to each of your own `'use cache'` functions which calls `query()`, pass it on as an option of `query()`, and get the value with `getMarketCode()` in the component which calls the function. That component reads a cookie, so it needs a `<Suspense>` boundary. `npm test` finds functions without the argument.
- `query()` and `mutate()` with `useAuthToken` use the chosen Market by themselves. Pass `marketCode` to other requests which return prices.
- `getTopCollections()` takes the code of the Market as its second argument. `getAvailableCountriesCached()` is now `getMarketCountriesCached(locale, marketCode)`.
- `setShippingAddress()` returns `{error?}`. Show the error.
- The footer and the "not found" page load their collections in a component of their own, inside `<Suspense>`.
- Change `getMarketName()` to give your Markets other names.
- If the server uses another name for the Market header, set `VENDURE_MARKET_HEADER`.
- Send the cache tag `markets` to `/api/revalidate` when the Markets change. The other tags cover all Markets.

## Verification

- With one Market: no picker is shown, and `npm run build` still prerenders the home page with its prices.
- With two Markets: change the Market with the mouse and the keyboard, on a wide and a narrow screen. Check the prices of the home, collection, product and search pages, also after going back in the browser.
- Change the Market with items in the cart, with an item that the new Market does not sell, and with a shipping address that it does not ship to.
- Place an order in each Market.
