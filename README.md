<p align="center">
  <a href="https://vendure.io">
    <img alt="Vendure logo" height="60" width="auto" src="https://a.storyblok.com/f/328257/699x480/8dbb4c7a3c/logo-icon.png/m/0x80">
  </a>
</p>
<h1 align="center">
  Vendure Next.js Storefront Starter
</h1>
<h3 align="center">
  A Next.js 16 storefront starter for Vendure headless commerce
</h3>
<p align="center">
  A source-owned, customizable storefront with a managed path for adopting upstream releases.
</p>
<h4 align="center">
  <a href="https://next.vendure.io">Demo</a> |
  <a href="https://docs.vendure.io">Documentation</a> |
  <a href="https://vendure.io">Website</a>
</h4>

## Features

**Authentication & Accounts**

- Customer registration with email verification
- Login/logout with session management
- Password reset & change password
- Email address updates with verification

**Customer Account**

- Profile management (name, email, password)
- Address management (create, update, delete, set default)
- Order history with pagination & detailed order views

**Product Browsing**

- Collections & featured products
- Product detail pages with variants & galleries
- Full-text search with faceted filtering
- Pagination & sorting

**Shopping Cart**

- Add/remove items, adjust quantities
- Promotion code support
- Real-time cart updates with totals

**Checkout**

- Multi-step flow: shipping address, delivery method, payment, review
- Saved address selection
- Shipping method selection
- Payment integration

**Order Management**

- Order confirmation page
- Order tracking with status
- Detailed order information

**Internationalization**

- Multi-language support via next-intl (English & German out of the box)
- Prices, cart and checkout countries of the Vendure Market, with a picker for several Markets
- Locale-aware price formatting

**Built to Customize and Upgrade**

- Developer-owned source with no locked or generated application layer
- Feature-oriented modules with enforced dependency boundaries
- Colocated GraphQL operations and translations
- Structured release manifests for reconciling upstream changes with local customizations

## Getting Started

You need a running Vendure 4 server with its Shop API available. This version of the starter does not work with Vendure 3. Copy the example environment, point `VENDURE_SHOP_API_URL` at that API, install dependencies, and start the storefront:

```bash
cp .env.example .env.local
npm install
npm run dev
```

Open [http://localhost:3001](http://localhost:3001) with your browser to see the result.

The environment template also documents optional SalesChannel, metadata, authentication header, and cache revalidation settings.

## Markets

A customer can choose between the Markets of your server. The picker appears when there are at least two. It lists the allowed Markets of the SalesChannel, or every Market if the SalesChannel allows all.

A cart belongs to one Market. When the customer chooses another Market, the storefront moves the cart there and says what changed. After sign-in the cart may be in another Market than the storefront: it moves to the Market which the customer has chosen on this device. Without a choice, the storefront takes over the Market of the cart. A cart that cannot move keeps its Market, prices and countries: the cart and the checkout say so, and offer to move it.

The Shop API gives a Market no name. The storefront uses the name of its country, or its code if it has several countries or shares its only country with another Market. To use your own names, change `src/features/markets/market-name.ts`.

After you change the Markets, send the cache tag `markets` to `/api/revalidate`, or the storefront may use the old list for up to a day. With its default file cache, a Next.js server forgets this when it restarts: send the tag again, or build the storefront again.

## GraphQL Schema

GraphQL types come from the Vendure 4 Shop API schema in `schemas/shop-api.graphql`, and `npm test` validates every operation against it. If your server adds custom fields or API extensions, replace that file with your server's schema, then regenerate the types:

```bash
npx gql-tada generate-schema http://localhost:3000/shop-api --output ./schemas/shop-api.graphql
npx gql-tada generate-output
```

## Architecture

Every human-authored storefront file is yours to change. The source is organized to keep those changes local and make future upgrades easier to reconcile:

```text
src/
  app/          Next.js route wiring only
  config/       Store-wide configuration
  features/     Vertical commerce capabilities
  platform/     Next.js, i18n, revalidation, and Vendure integrations
  site/         Store-specific composition, navigation, and branding
  components/ui Generic design primitives
```

Keep `src/app` files thin and put substantial behavior in the module that owns it. A feature exposes other modules through top-level files; its `components/` and `routes/` directories are private implementation details.

Read the [architecture guide](./docs/architecture.md) before adding a capability.

## Upgrading

Tagged releases include structured integration intent so a human or coding agent can adopt upstream changes without silently overwriting storefront customizations.

After creating a storefront from an immutable release tag, record its exact upstream provenance once:

```bash
npm run upgrade:init
git add .vendure/storefront.json
git commit -m "chore: initialize storefront provenance"
```

To prepare a later upgrade on a clean, dedicated branch:

```bash
npm run upgrade:prepare -- 1.1.0
```

The command creates a gitignored integration workspace containing the old and new upstream snapshots, release guidance, and a report template. Reconcile the changes, then follow the generated brief to verify and finalize the upgrade.

See the [upgrade guide](./docs/upgrades.md) for the complete managed upgrade, legacy onboarding, and release-authoring workflows.

## Development

Run the same checks used by CI before submitting a change:

```bash
npm run upgrade:validate
npm test
npm run lint
npm run check-types
npm run build
```

Downstream-impacting pull requests require an upgrade note or an explicit exemption. See [CONTRIBUTING.md](./CONTRIBUTING.md) for the contribution workflow.
