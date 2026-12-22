/**
 * Starts an in-memory Vendure 4 server with a few products. All data is lost when it stops.
 * It listens on PORT, 3000 by default, and prints "Test server ready" when the data and the search index are in place.
 */
import {
  bootstrap,
  DefaultLogger,
  DefaultSearchPlugin,
  dummyPaymentHandler,
  JobQueueService,
  LogLevel,
} from '@vendure/core';
import {populate} from '@vendure/core/cli/index.js';
import {fileURLToPath} from 'node:url';

const port = Number(process.env.PORT ?? 3000);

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
