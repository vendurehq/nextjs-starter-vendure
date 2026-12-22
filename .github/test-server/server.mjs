/**
 * Starts an in-memory Vendure 4 server with a few products. All data is lost when it stops.
 * It has one Market. With SEVERAL_MARKETS=true it has two, which its SalesChannel lists.
 * It listens on PORT, 3000 by default, and prints "Test server ready" when the data and the search index are in place.
 */
import {
  bootstrap,
  CountryService,
  DefaultLogger,
  DefaultSearchPlugin,
  dummyPaymentHandler,
  JobQueueService,
  LogLevel,
  MarketService,
  ProductVariantService,
  RequestContextService,
  SalesChannelService,
  SearchService,
  ZoneService,
} from '@vendure/core';
import {populate} from '@vendure/core/cli/index.js';
import {fileURLToPath} from 'node:url';

const port = Number(process.env.PORT ?? 3000);
const severalMarkets = process.env.SEVERAL_MARKETS === 'true';

const collection = name => ({
  name,
  filters: [{code: 'facet-value-filter', args: {facetValueNames: [name], containsAny: false}}],
});

const initialData = {
  defaultLanguage: 'en',
  defaultZone: 'Europe',
  countries: [
    {name: 'Austria', code: 'AT', zone: 'Europe'},
    {name: 'Germany', code: 'DE', zone: 'Europe'},
    ...(severalMarkets ? [{name: 'United Kingdom', code: 'GB', zone: 'UK'}] : []),
  ],
  taxRates: [{name: 'Standard Tax', percentage: 20}],
  shippingMethods: [{name: 'Standard Shipping', price: 500}],
  paymentMethods: [
    {
      name: 'Standard Payment',
      handler: {code: dummyPaymentHandler.code, arguments: [{name: 'automaticSettle', value: 'true'}]},
    },
  ],
  collections: [collection('Electronics'), collection('Home')],
};

const app = await populate(
  () =>
    bootstrap({
      apiOptions: {port, adminApiPath: 'admin-api', shopApiPath: 'shop-api'},
      authOptions: {
        tokenMethod: ['bearer', 'cookie'],
        requireVerification: false,
        superadminCredentials: {identifier: 'superadmin', password: 'superadmin'},
        cookieOptions: {secret: 'test-server'},
      },
      dbConnectionOptions: {type: 'sqljs', synchronize: true},
      logger: new DefaultLogger({level: LogLevel.Warn}),
      paymentOptions: {paymentMethodHandlers: [dummyPaymentHandler]},
      plugins: [DefaultSearchPlugin.init({indexStockStatus: true})],
    }),
  initialData,
  fileURLToPath(new URL('./products.csv', import.meta.url)),
);
await app.get(JobQueueService).start();
if (severalMarkets) await createMarkets();

// The import fills the search index in background jobs, so wait until it
// holds products with their collections
const shopApi = `http://localhost:${port}/shop-api`;
const deadline = Date.now() + 60_000;
while (!(await isSearchReady())) {
  if (Date.now() > deadline) throw new Error('The search index is incomplete after 60 seconds');
  await new Promise(resolve => setTimeout(resolve, 500));
}
console.log(`Test server ready on ${shopApi}`);

async function isSearchReady() {
  const response = await fetch(shopApi, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({
      query: `{
        all: search(input: {groupByProduct: true}) { totalItems }
        electronics: search(input: {groupByProduct: true, collectionSlug: "electronics"}) { totalItems }
        home: search(input: {groupByProduct: true, collectionSlug: "home"}) { totalItems }
      }`,
    }),
  });
  const {all, electronics, home} = (await response.json()).data;
  return all.totalItems === 3 && electronics.totalItems === 2 && home.totalItems === 1;
}

/**
 * Makes the default Market sell in EUR to Austria and Germany, and adds one which sells in GBP to
 * the United Kingdom. The Desk Lamp has no price in GBP, so it can't be bought there.
 */
async function createMarkets() {
  const ctx = await app.get(RequestContextService).create({apiType: 'admin'});
  const marketService = app.get(MarketService);
  const countries = (await app.get(CountryService).findAll(ctx)).items;
  const zones = (await app.get(ZoneService).findAll(ctx)).items;
  const countryIds = (...codes) => countries.filter(c => codes.includes(c.code)).map(c => c.id);
  const ukZone = zones.find(z => z.name === 'UK');

  const eu = await marketService.update(ctx, {
    id: ctx.market.id,
    code: 'eu',
    currencyCode: 'EUR',
    countryIds: countryIds('AT', 'DE'),
  });
  const uk = await marketService.create(ctx, {
    code: 'uk',
    currencyCode: 'GBP',
    defaultLanguageCode: 'en',
    pricesIncludeTax: false,
    defaultTaxZoneId: ukZone.id,
    defaultShippingZoneId: ukZone.id,
    countryIds: countryIds('GB'),
  });
  // The Shop API lists the Markets that a SalesChannel allows
  await app.get(SalesChannelService).update(ctx, {
    id: ctx.salesChannel.id,
    defaultMarketId: eu.id,
    allowedMarketIds: [eu.id, uk.id],
  });

  const prices = {
    L13: {EUR: 129900, GBP: 109900},
    L15: {EUR: 139900, GBP: 119900},
    H1: {EUR: 9900, GBP: 8900},
    D1: {EUR: 4500},
  };
  const variantService = app.get(ProductVariantService);
  const variants = (await variantService.findAll(ctx)).items;
  await variantService.update(
    ctx,
    variants.map(({id, sku}) => ({
      id,
      prices: Object.entries(prices[sku]).map(([currencyCode, price]) => ({currencyCode, price})),
    })),
  );
  await app.get(SearchService).reindex(ctx);
}
