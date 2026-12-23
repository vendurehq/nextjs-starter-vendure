/**
 * Starts an in-memory Vendure 4 server with a few products. All data is lost when it stops.
 * It has one Market. With SEVERAL_MARKETS=true it has three.
 * It listens on PORT, 3000 by default, and prints "Test server ready" when the data and the search index are in place.
 */
import {
  bootstrap,
  DefaultLogger,
  DefaultProductVariantBuyerPriceStrategy,
  DefaultSearchPlugin,
  dummyPaymentHandler,
  EventBus,
  JobQueueService,
  LogLevel,
  MarketService,
  PasswordResetEvent,
  ProductVariantService,
  RequestContextService,
  SearchService,
  UserService,
  seedMarketRegion,
  seedSharedBaseData,
} from '@vendure/core';
import {populate} from '@vendure/core/cli/index.js';
import {Readable} from 'node:stream';
import {buffer} from 'node:stream/consumers';
import {fileURLToPath} from 'node:url';

const port = Number(process.env.PORT ?? 3000);
const severalMarkets = process.env.SEVERAL_MARKETS === 'true';

const collection = name => ({
  name,
  filters: [{code: 'facet-value-filter', args: {facetValueNames: [name], containsAny: false}}],
});

// `seedMarketRegion()` creates the countries, taxes, shipping and payment
const initialData = {
  defaultLanguage: 'en',
  countries: [],
  taxRates: [],
  shippingMethods: [],
  paymentMethods: [],
  collections: [collection('Electronics'), collection('Home'), collection('Clothing')],
};

const passwordResetTokens = new Map();

/** Keeps the images in memory. They are served under `/assets`, without a resized preview. */
const images = new Map();
const imageStorage = {
  writeFileFromBuffer: async (name, data) => (images.set(name, data), name),
  writeFileFromStream: async (name, stream) => (images.set(name, await buffer(stream)), name),
  readFileToBuffer: async name => images.get(name),
  readFileToStream: async name => Readable.from(images.get(name)),
  deleteFile: async name => void images.delete(name),
  fileExists: async name => images.has(name),
  toAbsoluteUrl: (_request, name) => `http://localhost:${port}/assets/${name}`,
};

/** The Desk Lamp has no price in the Market `fr`, although it has one in EUR. */
class BuyerPriceStrategy extends DefaultProductVariantBuyerPriceStrategy {
  async calculateUnitPrice(ctx, variant, args) {
    if (ctx.market?.code === 'fr' && variant.sku === 'D1') return undefined;
    return super.calculateUnitPrice(ctx, variant, args);
  }
}

/** Refuses to take three Desk Lamps out of a cart. */
const keepThreeLamps = {
  willRemoveItemFromOrder: (_ctx, _order, line) => {
    if (line.quantity === 3) return 'A set of three stays in the cart.';
  },
};

const app = await populate(
  async () => {
    const instance = await bootstrap({
      apiOptions: {
        port,
        adminApiPath: 'admin-api',
        shopApiPath: 'shop-api',
        // In place of the email with the link
        middleware: [
          {route: 'password-reset-token', handler: (req, res) => res.send(passwordResetTokens.get(req.query.email) ?? '')},
          {route: 'verification-token', handler: async (req, res) => res.send(await createVerificationToken(req.query.email))},
          {route: 'assets', handler: (req, res) => {
            const image = images.get(decodeURIComponent(req.path.slice(1)));
            if (image) res.type('png').send(image);
            else res.sendStatus(404);
          }},
        ],
      },
      authOptions: {
        tokenMethod: ['bearer', 'cookie'],
        requireVerification: false,
        superadminCredentials: {identifier: 'superadmin', password: 'superadmin'},
        cookieOptions: {secret: 'test-server'},
      },
      dbConnectionOptions: {type: 'sqljs', synchronize: true},
      logger: new DefaultLogger({level: LogLevel.Warn}),
      catalogOptions: {productVariantBuyerPriceStrategy: new BuyerPriceStrategy()},
      orderOptions: {orderInterceptors: [keepThreeLamps]},
      paymentOptions: {paymentMethodHandlers: [dummyPaymentHandler]},
      assetOptions: {
        assetStorageStrategy: imageStorage,
        assetPreviewStrategy: {generatePreviewImage: async (_ctx, _mimeType, data) => data},
      },
      importExportOptions: {importAssetsDir: fileURLToPath(new URL('./images', import.meta.url))},
      plugins: [DefaultSearchPlugin.init({indexStockStatus: true})],
    });
    await createMarkets(instance);
    return instance;
  },
  initialData,
  fileURLToPath(new URL('./products.csv', import.meta.url)),
);
await app.get(JobQueueService).start();
await setPrices();
app.get(EventBus).ofType(PasswordResetEvent).subscribe(({user}) => {
  passwordResetTokens.set(user.identifier, user.getNativeAuthenticationMethod().passwordResetToken);
});

// The import fills the search index in background jobs, so wait until it
// holds products with their collections
const shopApi = `http://localhost:${port}/shop-api`;
const deadline = Date.now() + 60_000;
while (!(await isSearchReady())) {
  if (Date.now() > deadline) throw new Error('The search index is incomplete after 60 seconds');
  await new Promise(resolve => setTimeout(resolve, 500));
}
console.log(`Test server ready on ${shopApi}`);

/** A customer needs no verification to sign in here, so there is a token only on request. */
async function createVerificationToken(email) {
  const ctx = await app.get(RequestContextService).create({apiType: 'admin'});
  const userService = app.get(UserService);
  const user = await userService.setVerificationToken(ctx, await userService.getUserByEmailAddress(ctx, email, 'customer'));
  return user.getNativeAuthenticationMethod().verificationToken;
}

async function isSearchReady() {
  const response = await fetch(shopApi, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      query: `{
        all: search(input: {groupByProduct: true}) { totalItems }
        electronics: search(input: {groupByProduct: true, collectionSlug: "electronics"}) { totalItems }
        home: search(input: {groupByProduct: true, collectionSlug: "home"}) { totalItems }
        clothing: search(input: {groupByProduct: true, collectionSlug: "clothing"}) { totalItems }
      }`,
    }),
  });
  const {all, electronics, home, clothing} = (await response.json()).data;
  return all.totalItems === 5 && electronics.totalItems === 2 && home.totalItems === 1 && clothing.totalItems === 2;
}

/**
 * The default Market `eu` sells in EUR to Austria and Germany. With several Markets, `uk` sells in GBP to the
 * United Kingdom, and `fr` in EUR to France.
 */
async function createMarkets(instance) {
  const ctx = await instance.get(RequestContextService).create({apiType: 'admin'});
  await seedSharedBaseData(ctx, instance);
  // Without a code it sets up the default Market
  await seedMarketRegion(ctx, instance, {preset: 'eu', options: {country: 'AT'}, countries: ['AT', 'DE']});
  await instance.get(MarketService).update(ctx, {id: ctx.market.id, code: 'eu'});
  if (!severalMarkets) return;
  await seedMarketRegion(ctx, instance, {marketCode: 'uk', preset: 'uk'});
  await seedMarketRegion(ctx, instance, {marketCode: 'fr', preset: 'eu', options: {country: 'FR'}, countries: ['FR']});
}

/** The Desk Lamp has no price in GBP, so it is not sold in `uk`. */
async function setPrices() {
  const ctx = await app.get(RequestContextService).create({apiType: 'admin'});
  const prices = {
    L13: {EUR: 155880, GBP: 131880},
    L15: {EUR: 167880, GBP: 143880},
    H1: {EUR: 11880, GBP: 10680},
    D1: {EUR: 5400},
    TRS: {EUR: 2400, GBP: 2000},
    TRM: {EUR: 2400, GBP: 2000},
    TBS: {EUR: 2400, GBP: 2000},
    TBM: {EUR: 2400, GBP: 2000},
    TGM: {EUR: 2400, GBP: 2000},
    P1: {EUR: 3600, GBP: 3000},
  };
  const currencies = severalMarkets ? ['EUR', 'GBP'] : ['EUR'];
  const variantService = app.get(ProductVariantService);
  const variants = (await variantService.findAll(ctx)).items;
  await variantService.update(
    ctx,
    variants.map(({id, sku}) => ({
      id,
      prices: currencies
        .filter(currencyCode => prices[sku][currencyCode])
        .map(currencyCode => ({currencyCode, price: prices[sku][currencyCode]})),
    })),
  );
  await app.get(SearchService).reindex(ctx);
}
