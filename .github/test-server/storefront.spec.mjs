/**
 * Browser checks of a built storefront against the test server. Both must run already, see README.md.
 * SEVERAL_MARKETS must have the same value as for the server, and REVALIDATION_SECRET as for the storefront.
 */
import {expect, test} from '@playwright/test';

const shopApi = process.env.VENDURE_SHOP_API_URL ?? 'http://localhost:3000/shop-api';
const adminApi = shopApi.replace('shop-api', 'admin-api');
const severalMarkets = process.env.SEVERAL_MARKETS === 'true';

const eu = {code: 'eu', label: 'EU (EUR)', name: 'EU', symbol: '€', price: '€118.80', country: 'Germany', countries: ['Austria', 'Germany']};
const uk = {code: 'uk', label: 'United Kingdom (GBP)', name: 'United Kingdom', symbol: '£', price: '£106.80', country: 'United Kingdom', countries: ['United Kingdom']};

/** Without the pages which the browser keeps, hidden, for the back button. */
const expectText = (page, text) => expect(page.locator('body')).toContainText(text, {useInnerText: true});
const expectNoText = (page, text) => expect(page.locator('body')).not.toContainText(text, {useInnerText: true});
const picker = page => page.getByRole('button', {name: /Choose your region/});

/** Opens a page and waits for React, because the server-rendered buttons do nothing before that. */
async function open(page, path) {
  await page.goto(path);
  await page.waitForFunction(() => {
    const controls = [...document.querySelectorAll('button, input:not([type=hidden])')];
    return controls.length > 0 && controls.every(control => Object.keys(control).some(key => key.startsWith('__react')));
  });
}

async function chooseMarket(page, market) {
  await picker(page).click();
  await page.getByRole('menuitemradio', {name: market.label}).click();
}

async function switchTo(page, market) {
  await chooseMarket(page, market);
  await expect(picker(page)).toContainText(market.label);
}

async function addToCart(page, slug) {
  await open(page, `/en/product/${slug}`);
  await page.getByRole('button', {name: 'Add to Cart'}).first().click();
  await expect(page.getByText('has been added to your cart')).toBeVisible();
}

async function fillAddress(page, country) {
  await page.getByLabel('Full Name *').fill('Ada Lovelace');
  await page.getByLabel('Street Address *').fill('1 Main Street');
  await page.getByLabel('City *').fill('Town');
  await page.getByLabel('Postal Code *').fill('12345');
  await page.getByLabel('Phone Number *').fill('0123456');
  await page.getByRole('combobox').click();
  const countries = await page.getByRole('option').allTextContents();
  await page.getByRole('option', {name: country}).click();
  return countries.map(name => name.trim());
}

async function fillContact(page) {
  await open(page, '/en/checkout');
  await page.getByLabel('Email Address *').fill(`ada-${Date.now()}@example.com`);
  await page.getByLabel('First Name *').fill('Ada');
  await page.getByLabel('Last Name *').fill('Lovelace');
  await page.getByRole('button', {name: 'Continue', exact: true}).click();
}

/** Places an order as a guest and returns the countries which the checkout offers. */
async function placeOrder(page, country) {
  await fillContact(page);
  return fillOtherSteps(page, country);
}

async function fillOtherSteps(page, country) {
  const countries = await fillAddress(page, country);
  await page.getByRole('button', {name: 'Continue', exact: true}).click();
  await page.getByText('Standard Shipping').click();
  await page.getByRole('button', {name: 'Continue to payment'}).click();
  await page.getByText('Standard Payment').click();
  await page.getByRole('button', {name: 'Continue to review'}).click();
  await page.getByRole('button', {name: 'Place Order', exact: true}).click();
  await expect(page).toHaveURL(/\/order-confirmation\//);
  return countries;
}

async function graphql(url, query, headers = {}) {
  const response = await fetch(url, {
    method: 'POST',
    headers: {'Content-Type': 'application/json', ...headers},
    body: JSON.stringify({query}),
  });
  const {data, errors} = await response.json();
  if (errors) throw new Error(errors.map(error => error.message).join(', '));
  return {data, headers: response.headers};
}

async function registerCustomer() {
  const email = `grace-${Date.now()}@example.com`;
  const password = 'test1234';
  await graphql(shopApi, `mutation { registerCustomerAccount(input: {emailAddress: "${email}", password: "${password}"}) { __typename } }`);
  const login = await graphql(shopApi, `mutation { login(username: "${email}", password: "${password}") { __typename } }`);
  const session = {Authorization: `Bearer ${login.headers.get('vendure-auth-token')}`};
  const send = (query, headers) => graphql(shopApi, query, {...session, ...headers});
  const addToCart = async (slug, marketCode) => {
    const {data} = await send(`{ product(slug: "${slug}") { variants { id } } }`);
    const mutation = `mutation { addItemToOrder(productVariantId: "${data.product.variants[0].id}", quantity: 1) { __typename } }`;
    const result = await send(mutation, {'vendure-market': marketCode});
    expect(result.data.addItemToOrder.__typename).toBe('Order');
  };
  return {email, password, send, addToCart};
}

async function signIn(page, {email, password}, path) {
  await open(page, `/en/sign-in?redirectTo=${path}`);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', {exact: true}).fill(password);
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(new RegExp(`/en${path}`));
}

test.describe('with one Market', () => {
  test.skip(severalMarkets);

  test('has no picker', async ({page}) => {
    await open(page, '/en/product/headphones');
    await expectText(page, '$118.80');
    await expect(picker(page)).toHaveCount(0);
  });

  test('ignores a Market of an earlier visit', async ({page, context, baseURL}) => {
    await context.addCookies([{name: 'vendure-market', value: 'uk', url: baseURL}]);
    await open(page, '/en/product/headphones');
    await expectText(page, '$118.80');
  });

  test('places an order', async ({page}) => {
    await addToCart(page, 'headphones');
    expect(await placeOrder(page, 'Germany')).toEqual(['Austria', 'Germany']);
    await expectText(page, '$123.80');
  });
});

test.describe('with several Markets', () => {
  test.skip(!severalMarkets);

  test('starts in the default Market and keeps the choice between visits', async ({page, context}) => {
    await open(page, '/en/product/headphones');
    await expect(picker(page)).toContainText(eu.label);
    await expectText(page, eu.price);

    await switchTo(page, uk);
    await expectText(page, uk.price);

    const cookie = (await context.cookies()).find(({name}) => name === 'vendure-market');
    expect(cookie.value).toBe('uk');
    expect(cookie.expires).toBeGreaterThan(Date.now() / 1000 + 300 * 24 * 60 * 60);
    const nextVisit = await context.newPage();
    await open(nextVisit, '/en');
    await expect(picker(nextVisit)).toContainText(uk.label);
  });

  test('never shows a cached price of the other Market', async ({page, browser, baseURL}) => {
    const paths = ['/en', '/en/collection/electronics', '/en/product/headphones', '/en/search?q=headphones'];

    // Fill the caches of the server with both Markets
    for (const market of [eu, uk]) {
      const context = await browser.newContext({baseURL});
      await context.addCookies([{name: 'vendure-market', value: market.code, url: baseURL}]);
      const visitor = await context.newPage();
      for (const path of [...paths, ...paths]) {
        await visitor.goto(path);
        await expectText(visitor, market.price);
      }
      await context.close();
    }

    // Fill the cache of the browser, by following links
    const visitPagesByLink = async market => {
      const nav = page.getByRole('navigation').getByRole('link', {name: 'Electronics'});
      await nav.first().click();
      await expect(page).toHaveURL(/collection\/electronics/);
      await expectText(page, market.price);
      await page.locator('a[href$="/product/headphones"]:visible').first().click();
      await expect(page).toHaveURL(/product\/headphones/);
      await expect(page.getByRole('heading', {level: 1, name: 'Headphones'})).toBeVisible();
      await expectText(page, market.price);
      await page.goBack();
      await expect(page).toHaveURL(/collection\/electronics/);
      await expectText(page, market.price);
      await page.goBack();
      await expectText(page, market.price);
    };

    await open(page, '/en');
    await visitPagesByLink(eu);
    for (const [market, other] of [[uk, eu], [eu, uk], [uk, eu]]) {
      await switchTo(page, market);
      await expectText(page, market.price);
      await expectNoText(page, other.symbol);

      // Record a price of the other Market even if it shows only for a moment
      await page.evaluate(symbol => {
        window.seen = [];
        window.observer?.disconnect();
        window.observer = new MutationObserver(() => {
          const text = document.body.innerText;
          const index = text.indexOf(symbol);
          if (index >= 0) window.seen.push(`${location.pathname}: ${text.slice(index, index + 10)}`);
        });
        window.observer.observe(document.body, {subtree: true, childList: true, characterData: true});
      }, other.symbol);
      await visitPagesByLink(market);
      expect(await page.evaluate(() => window.seen)).toEqual([]);

      for (const path of paths) {
        const html = await (await page.request.get(path)).text();
        expect(html).toContain(market.price.slice(1));
        expect(html).not.toContain(other.price.slice(1));
      }
      await open(page, '/en');
    }
  });

  test('falls back to the default Market if the chosen one is unknown', async ({page, context, baseURL}) => {
    await context.addCookies([{name: 'vendure-market', value: 'atlantis', url: baseURL}]);
    await open(page, '/en/product/headphones');
    await expect(picker(page)).toContainText(eu.label);
    await expectText(page, eu.price);
  });

  for (const market of [eu, uk]) {
    test(`places an order in ${market.name}`, async ({page}) => {
      await open(page, '/en');
      await switchTo(page, market);
      await addToCart(page, 'headphones');
      await expectText(page, market.price);
      expect(await placeOrder(page, market.country)).toEqual(market.countries);
      // With 5.00 for the shipping
      await expectText(page, market === eu ? '€123.80' : '£111.80');
    });
  }

  test('moves the cart to the new Market and tells the customer', async ({page}) => {
    await addToCart(page, 'headphones');
    await open(page, '/en/cart');
    await expectText(page, eu.price);
    await switchTo(page, uk);
    await expect(page.getByText('Your cart now has the prices of this region.')).toBeVisible();
    await expectText(page, uk.price);
    await expectNoText(page, eu.symbol);
  });

  test('asks before it removes items which the new Market does not sell', async ({page}) => {
    await addToCart(page, 'headphones');
    await addToCart(page, 'desk-lamp');
    await open(page, '/en/cart');

    await chooseMarket(page, uk);
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('Some items are not sold in United Kingdom');
    await expect(dialog.getByRole('listitem')).toHaveText(['Desk Lamp']);
    await dialog.getByRole('button', {name: 'Keep my region'}).click();
    await expect(dialog).toBeHidden();
    await expect(picker(page)).toContainText(eu.label);
    await expectText(page, '€54.00');

    await chooseMarket(page, uk);
    await dialog.getByRole('button', {name: 'Remove and change region'}).click();
    await expect(picker(page)).toContainText(uk.label);
    await expectText(page, uk.price);
    await expect(page.getByText('Desk Lamp')).toHaveCount(0);
  });

  test('removes a shipping address outside the new Market', async ({page}) => {
    await addToCart(page, 'headphones');
    await fillContact(page);
    await fillAddress(page, 'Germany');
    await page.getByRole('button', {name: 'Continue', exact: true}).click();
    await expect(page.getByText('Standard Shipping')).toBeVisible();

    await chooseMarket(page, uk);
    await expect(page.getByText('We removed the shipping address')).toBeVisible();
    await expect(page).toHaveURL(/\/en\/cart/);
    await expectText(page, uk.price);

    await open(page, '/en/checkout');
    expect(await fillOtherSteps(page, uk.country)).toEqual(uk.countries);
  });

  test('moves the cart of an earlier visit at sign-in', async ({page}) => {
    const customer = await registerCustomer();
    await customer.addToCart('headphones', 'uk');
    await signIn(page, customer, '/cart');
    await expectText(page, eu.price);
    await expectNoText(page, uk.symbol);
  });

  test('says so if the cart of an earlier visit cannot move', async ({page}) => {
    const customer = await registerCustomer();
    await customer.addToCart('desk-lamp', 'eu');
    await open(page, '/en');
    await switchTo(page, uk);
    await signIn(page, customer, '/cart');
    await expectText(page, '€54.00');
    await expectText(page, 'Your cart has the prices of another region.');
    await page.getByRole('button', {name: 'Use the prices of United Kingdom'}).click();
    await expect(page.getByRole('alertdialog').getByRole('listitem')).toHaveText(['Desk Lamp']);
  });

  test('shows why the server refuses a saved address', async ({page}) => {
    const customer = await registerCustomer();
    await customer.addToCart('headphones', 'uk');
    await customer.send(`mutation {
      createCustomerAddress(input: {fullName: "Grace Hopper", streetLine1: "1 Main Street", city: "Town", postalCode: "12345", countryCode: "DE", defaultShippingAddress: true}) { id }
    }`);
    await open(page, '/en');
    await switchTo(page, uk);
    await signIn(page, customer, '/checkout');
    await page.getByRole('button', {name: 'Continue with selected address'}).click();
    await expectText(page, 'We cannot ship this cart to that country.');
  });

  test('works with the keyboard', async ({page}) => {
    await open(page, '/en/product/headphones');
    await picker(page).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menuitemradio', {name: eu.label})).toBeChecked();
    await expect(page.getByRole('menuitemradio', {name: eu.label})).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(page.getByRole('menuitemradio', {name: uk.label})).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(picker(page)).toContainText(uk.label);
    await expectText(page, uk.price);
  });

  test('works on a narrow screen', async ({page}) => {
    await page.setViewportSize({width: 360, height: 740});
    await open(page, '/en/product/headphones');
    await page.getByRole('button', {name: 'Open menu'}).click();
    await switchTo(page, uk);
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expectText(page, uk.price);
  });

  // Last, because it changes the server for every visitor
  test('falls back to the default Market if the chosen one is removed', async ({page, request}) => {
    await open(page, '/en');
    await switchTo(page, uk);

    const login = await graphql(adminApi, 'mutation { login(username: "superadmin", password: "superadmin") { __typename } }');
    const session = {Authorization: `Bearer ${login.headers.get('vendure-auth-token')}`};
    const {data} = await graphql(shopApi, '{ activeScope { salesChannel { id allowedMarkets { id code } } } }');
    const {id, allowedMarkets} = data.activeScope.salesChannel;
    const allow = markets => graphql(
      adminApi,
      `mutation { updateSalesChannel(input: {id: "${id}", allowedMarketIds: [${markets.map(m => `"${m.id}"`)}]}) { __typename } }`,
      session,
    );

    await allow(allowedMarkets.filter(({code}) => code === 'eu'));
    try {
      // The storefront still has the old list of Markets. No page of the Laptop in GBP is cached yet.
      await open(page, '/en/product/laptop');
      await page.getByText('13 inch').click();
      await expectText(page, '€1,558.80');
      await addToCart(page, 'desk-lamp');
      await open(page, '/en/cart');
      await expectText(page, '€54.00');
    } finally {
      await allow(allowedMarkets);
    }

    const response = await request.post('/api/revalidate', {
      headers: {Authorization: `Bearer ${process.env.REVALIDATION_SECRET}`},
      data: {tags: ['markets']},
    });
    expect(response.status()).toBe(200);
    // The price of the default Market is not kept under the code of the other one
    await expect(async () => {
      await open(page, '/en/product/laptop');
      await page.getByText('13 inch').click();
      await expectText(page, '£1,318.80');
    }).toPass({timeout: 30_000});
  });
});
