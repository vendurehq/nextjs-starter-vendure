/**
 * Browser checks of a built storefront against the test server. Both must run already, see README.md.
 * SEVERAL_MARKETS must have the same value as for the server, and REVALIDATION_SECRET as for the storefront.
 */
import {expect, test} from '@playwright/test';

const shopApi = process.env.VENDURE_SHOP_API_URL ?? 'http://localhost:3000/shop-api';
const adminApi = shopApi.replace('shop-api', 'admin-api');
const severalMarkets = process.env.SEVERAL_MARKETS === 'true';

const eu = {code: 'eu', label: 'EU (EUR)', name: 'EU', symbol: '€', price: '€118.80', total: '€123.80', country: 'Austria', countries: ['Austria', 'Germany']};
const uk = {code: 'uk', label: 'United Kingdom (GBP)', name: 'United Kingdom', symbol: '£', price: '£106.80', total: '£111.80', country: 'United Kingdom', countries: ['United Kingdom']};
const fr = {code: 'fr', label: 'France (EUR)', name: 'France', symbol: '€', price: '€118.80', total: '€123.80', country: 'France', countries: ['France']};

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
  await page.getByText('Flat rate').click();
  await page.getByRole('button', {name: 'Continue to payment'}).click();
  await page.getByText('Test payment').click();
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
  const token = login.headers.get('vendure-auth-token');
  const session = {Authorization: `Bearer ${token}`};
  const send = (query, headers) => graphql(shopApi, query, {...session, ...headers});
  const addToCart = async (slug, marketCode, quantity = 1) => {
    const {data} = await send(`{ product(slug: "${slug}") { variants { id } } }`);
    const mutation = `mutation { addItemToOrder(productVariantId: "${data.product.variants[0].id}", quantity: ${quantity}) { __typename } }`;
    const result = await send(mutation, {'vendure-market': marketCode});
    expect(result.data.addItemToOrder.__typename).toBe('Order');
  };
  const address = 'fullName: "Grace Hopper", streetLine1: "1 Main Street", city: "Town", postalCode: "12345", countryCode: "DE"';
  const shipToUnitedKingdom = () => send(`mutation { setOrderShippingAddress(input: {${address.replace('"DE"', '"GB"')}}) { __typename } }`);
  const shipToGermany = () => send(`mutation { setOrderShippingAddress(input: {${address}}) { __typename } }`);
  const saveGermanAddress = () => send(`mutation { createCustomerAddress(input: {${address}, defaultShippingAddress: true}) { id } }`);
  const emptyCart = () => send('mutation { removeAllOrderLines { __typename } }');
  const arrangePayment = async () => {
    const {data} = await send('{ eligibleShippingMethods { id } }');
    await send(`mutation { setOrderShippingMethod(shippingMethods: [{shippingMethodId: "${data.eligibleShippingMethods[0].id}"}]) { __typename } }`);
    const result = await send('mutation { transitionOrderToState(state: "ArrangingPayment") { __typename ... on ErrorResult { message } } }');
    expect(result.data.transitionOrderToState).toEqual({__typename: 'Order'});
  };
  const getCart = async () => (await send('{ activeOrder { state market { code } shippingAddress { countryCode } } }')).data.activeOrder;
  /** Gives the browser the session of the customer, without the sign-in of the storefront. */
  const openSession = (page, baseURL) => page.context().addCookies([{name: 'vendure-auth-token', value: token, url: baseURL}]);
  return {email, password, addToCart, emptyCart, shipToGermany, shipToUnitedKingdom, saveGermanAddress, arrangePayment, getCart, openSession};
}

const chooseMarketByCookie = (page, market, baseURL) => page.context().addCookies([{name: 'vendure-market', value: market.code, url: baseURL}]);

const getToken = async (route, email) => (await fetch(shopApi.replace('shop-api', `${route}?email=${email}`))).text();

/** Sends a form until the page changes, because a storefront may limit the sign-ins of a minute. */
const submit = (page, url, fill) => expect(async () => {
  await fill();
  await page.keyboard.press('Enter');
  await expect(page).not.toHaveURL(url);
}).toPass({intervals: [5000]});

const submitSignIn = (page, {email, password}) => submit(page, /sign-in/, async () => {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', {exact: true}).fill(password);
});

async function resetPassword(page, {email}) {
  await graphql(shopApi, `mutation { requestPasswordReset(emailAddress: "${email}") { __typename } }`);
  let token;
  await expect.poll(async () => (token = await getToken('password-reset-token', email))).not.toBe('');
  await open(page, `/en/reset-password?token=${token}`);
  await submit(page, /reset-password/, async () => {
    await page.getByLabel('New Password', {exact: true}).fill('another-1234');
    await page.getByLabel('Confirm Password', {exact: true}).fill('another-1234');
  });
}

/** The cart in the session of the browser. A password reset ends all other sessions of the customer. */
async function getBrowserCart(page) {
  const token = (await page.context().cookies()).find(({name}) => name === 'vendure-auth-token').value;
  const query = '{ activeOrder { totalQuantity market { code } } }';
  return (await graphql(shopApi, query, {Authorization: `Bearer ${token}`})).data.activeOrder;
}

async function verifyEmail(page, {email}) {
  await open(page, `/en/verify?token=${await getToken('verification-token', email)}`);
  await expect(page.getByRole('heading', {level: 1})).toContainText(/verified/i);
}

const expectChosenMarket = (page, market) => expect
  .poll(async () => (await page.context().cookies()).find(({name}) => name === 'vendure-market')?.value)
  .toBe(market?.code);

async function signIn(page, {email, password}, path) {
  await open(page, `/en/sign-in?redirectTo=${path}`);
  await submitSignIn(page, {email, password});
  await expect(page).toHaveURL(new RegExp(`/en${path}`));
}

async function allowMarkets(selectMarkets) {
  const login = await graphql(adminApi, 'mutation { login(username: "superadmin", password: "superadmin") { __typename } }');
  const session = {Authorization: `Bearer ${login.headers.get('vendure-auth-token')}`};
  const {data} = await graphql(shopApi, '{ activeScope { salesChannel { id } availableMarkets { id } } }');
  const {salesChannel, availableMarkets: [defaultMarket]} = data.activeScope;
  const ids = selectMarkets(defaultMarket).map(market => `"${market.id}"`);
  await graphql(
    adminApi,
    `mutation { updateSalesChannel(input: {id: "${salesChannel.id}", defaultMarketId: "${defaultMarket.id}", allowedMarketIds: [${ids}]}) { __typename } }`,
    session,
  );
}
const allowOnlyDefaultMarket = () => allowMarkets(defaultMarket => [defaultMarket]);
/** An empty list allows every Market. */
const allowAllMarkets = () => allowMarkets(() => []);

async function revalidateMarkets(request) {
  const response = await request.post('/api/revalidate', {
    headers: {Authorization: `Bearer ${process.env.REVALIDATION_SECRET}`},
    data: {tags: ['markets']},
  });
  expect(response.status()).toBe(200);
}

const moreButton = page => page.locator('header nav').getByRole('button', {name: 'More', exact: true});

test.describe('header', () => {
  // A long name and the longest region name are what fill the header
  const signInWithLongName = async (page, baseURL) => {
    const email = `long-${Date.now()}@example.com`;
    await graphql(shopApi, `mutation { registerCustomerAccount(input: {emailAddress: "${email}", password: "test1234", firstName: "Maximiliane-Alexandra"}) { __typename } }`);
    const login = await graphql(shopApi, `mutation { login(username: "${email}", password: "test1234") { __typename } }`);
    await page.context().addCookies([{name: 'vendure-auth-token', value: login.headers.get('vendure-auth-token'), url: baseURL}]);
  };

  /** The controls of the header which reach outside the window or cover each other. */
  const misplaced = page => page.locator('header').evaluate(header => {
    const boxes = [...header.querySelectorAll('a, button, input')]
      .filter(control => control.checkVisibility({visibilityProperty: true}))
      .map(control => ({control, box: control.getBoundingClientRect()}))
      // A collection without room is in a hidden second row of the navigation
      .filter(({control, box}) => {
        const list = control.closest('nav ul');
        return box.width > 0 && (!list || box.bottom <= list.getBoundingClientRect().bottom);
      });
    const name = ({control}) => control.textContent.trim() || control.tagName;
    const outside = boxes.filter(({box}) => box.left < 0 || box.right > document.documentElement.clientWidth).map(name);
    const overlapping = boxes.flatMap((a, i) => boxes.slice(i + 1)
      .filter(b => Math.min(a.box.right, b.box.right) - Math.max(a.box.left, b.box.left) > 1)
      .map(b => `${name(a)} / ${name(b)}`));
    return [...outside, ...overlapping];
  });

  for (const width of [1024, 1280]) {
    test(`fits a window of ${width} px`, async ({page, baseURL}) => {
      await page.setViewportSize({width, height: 800});
      if (severalMarkets) await chooseMarketByCookie(page, uk, baseURL);
      await open(page, '/en');
      expect(await misplaced(page)).toEqual([]);
      // The three short collections of the test server all fit
      await expect(page.locator('header nav a')).toHaveCount(3);
      await expect(moreButton(page)).toBeHidden();
      await signInWithLongName(page, baseURL);
      await open(page, '/de');
      await expect(page.locator('header')).toContainText('Maximiliane');
      expect(await misplaced(page)).toEqual([]);
    });
  }

  test.describe('with more collections than fit', () => {
    const names = [
      'Tapes, adhesives and lubricants',
      'Fasteners, anchors and fixings',
      'Personal protective equipment',
      'Cleaning and janitorial supplies',
      'Electrical cables and connectors',
      'Measuring and marking instruments',
    ];
    let ids = [];
    let admin;

    const revalidateCollections = async () => {
      const response = await fetch(new URL('/api/revalidate', process.env.STOREFRONT_URL ?? 'http://localhost:3001'), {
        method: 'POST',
        headers: {Authorization: `Bearer ${process.env.REVALIDATION_SECRET}`},
        body: JSON.stringify({tags: ['collections', 'navbar-collections']}),
      });
      expect(response.status).toBe(200);
    };

    test.beforeAll(async () => {
      const login = await graphql(adminApi, 'mutation { login(username: "superadmin", password: "superadmin") { __typename } }');
      admin = {Authorization: `Bearer ${login.headers.get('vendure-auth-token')}`};
      for (const name of names) {
        const slug = name.toLowerCase().replace(/[^a-z]+/g, '-');
        const {data} = await graphql(adminApi, `mutation { createCollection(input: {filters: [], translations: [{languageCode: en, name: "${name}", slug: "${slug}", description: ""}]}) { id } }`, admin);
        ids.push(data.createCollection.id);
      }
      await revalidateCollections();
    });

    test.afterAll(async () => {
      for (const id of ids) await graphql(adminApi, `mutation { deleteCollection(id: "${id}") { result } }`, admin);
      await revalidateCollections();
    });

    for (const width of [1024, 1280]) {
      test(`offers the others in a menu at ${width} px`, async ({page}) => {
        await page.setViewportSize({width, height: 800});
        await open(page, '/en');
        const more = moreButton(page);
        await expect(more).toBeVisible();
        expect(await misplaced(page)).toEqual([]);

        // Every collection is in the header or in the menu, once
        const inHeader = await page.locator('header nav a:visible').allTextContents();
        await more.focus();
        await page.keyboard.press('Enter');
        const items = page.getByRole('menuitem');
        await expect(items.first()).toBeFocused();
        const inMenu = await items.allTextContents();
        expect([...inHeader, ...inMenu]).toEqual(['Electronics', 'Home', 'Clothing', ...names]);

        await page.keyboard.press('ArrowDown');
        await expect(items.nth(1)).toBeFocused();
        for (const key of ['ArrowRight', 'ArrowLeft', 'Home', 'End']) {
          await page.keyboard.press(key);
          await expect(page.getByRole('menu').locator(':focus')).toHaveCount(1);
        }
        await page.keyboard.press('Escape');
        await expect(items).toHaveCount(0);
        await expect(more).toBeFocused();

        await page.keyboard.press('Enter');
        await expect(items.first()).toBeFocused();
        await page.keyboard.press('Enter');
        const slug = inMenu[0].toLowerCase().replace(/[^a-z]+/g, '-');
        await expect(page).toHaveURL(new RegExp(`/collection/${slug}(\\?|$)`));
        await expect(items).toHaveCount(0);
      });
    }

    test('follows the width of the window', async ({page}) => {
      await page.setViewportSize({width: 1024, height: 800});
      await open(page, '/de');
      const links = page.locator('header nav a:visible');
      await expect(page.getByRole('button', {name: 'Mehr', exact: true})).toBeVisible();
      // The header fits again when the font has loaded, which may leave room for fewer
      await page.evaluate(() => document.fonts.ready);
      const narrow = await links.count();
      await page.setViewportSize({width: 1900, height: 800});
      await expect.poll(() => links.count()).toBeGreaterThan(narrow);
      await page.setViewportSize({width: 1024, height: 800});
      await expect.poll(() => links.count()).toBe(narrow);
    });
  });
});

test('the price of a product is shown before a variant is chosen', async ({page}) => {
  await open(page, '/en/product/t-shirt');
  await expect(page.getByRole('heading', {level: 1}).locator('..')).toContainText(/From\s+€\d/);
});

test.describe('images of variants', () => {
  const mainImage = page => page.getByRole('img', {name: /^T-Shirt, image/});
  const thumbnails = page => page.getByRole('button', {name: /^Show image/});
  const expectImage = (page, name) => expect(mainImage(page)).toHaveAttribute('src', new RegExp(`(?:%2F|/)${name}(?:__preview)?\\.png`));
  const choose = (page, option) => page.getByText(option, {exact: true}).click();

  test('a color shows its image before the size is chosen', async ({page}) => {
    await open(page, '/en/product/t-shirt');
    await expectImage(page, 'shirts');
    await choose(page, 'Red');
    await expectImage(page, 'red');
    await choose(page, 'Blue');
    await expectImage(page, 'blue');
    await choose(page, 'S');
    await expectImage(page, 'blue');
    // Green has no image, so the gallery stays where it is
    await choose(page, 'Green');
    await expect(page).toHaveURL(/t-shirt-color=green/);
    await expectImage(page, 'blue');
  });

  test('a size alone keeps the image of the product', async ({page}) => {
    await open(page, '/en/product/t-shirt');
    await choose(page, 'S');
    await expect(page).toHaveURL(/t-shirt-size=s/);
    await expectImage(page, 'shirts');
  });

  test('a link to a color opens with its image', async ({page}) => {
    await open(page, '/en/product/t-shirt?t-shirt-color=blue');
    await expectImage(page, 'blue');
  });

  test('all images can be browsed with the keyboard, each of them once', async ({page}) => {
    await open(page, '/en/product/t-shirt?t-shirt-color=red');
    await expect(thumbnails(page)).toHaveCount(4);
    await expect(page.getByRole('button', {name: 'Show image 2'})).toHaveAttribute('aria-current', 'true');
    await page.getByRole('button', {name: 'Show image 2'}).focus();
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    await expectImage(page, 'red-back');
    await page.getByRole('button', {name: 'Next image'}).focus();
    await page.keyboard.press('Enter');
    await expectImage(page, 'blue');
  });

  test('another product starts with its own image', async ({page}) => {
    await open(page, '/en/product/t-shirt');
    await page.getByRole('button', {name: 'Show image 4'}).click();
    await page.locator('a[href$="/product/polo-shirt"]').first().click();
    await expect(page.getByRole('heading', {level: 1})).toHaveText('Polo Shirt');
    await expect(page.getByRole('img', {name: 'Polo Shirt, image 1'})).toBeVisible();
  });

  test.describe('on a phone', () => {
    test.use({viewport: {width: 360, height: 740}, hasTouch: true, isMobile: true});

    test('the images can be browsed', async ({page}) => {
      await open(page, '/en/product/t-shirt');
      await page.getByRole('button', {name: 'Show image 4'}).tap();
      await expectImage(page, 'blue');
      const next = page.getByRole('button', {name: 'Next image'});
      await expect(next).toHaveCSS('opacity', '1');
      await next.tap();
      await expectImage(page, 'shirts');
    });
  });

  test('the cart, the checkout and the order show the image of the variant', async ({page}) => {
    const expectLineImage = () => expect(page.getByRole('img', {name: 'T-Shirt Blue M'}).first()).toHaveAttribute('src', /blue__preview\.png/);
    await open(page, '/en/product/t-shirt?t-shirt-color=blue&t-shirt-size=m');
    await page.getByRole('button', {name: 'Add to Cart'}).first().click();
    await expect(page.getByText('has been added to your cart')).toBeVisible();
    await open(page, '/en/cart');
    await expectLineImage();
    await open(page, '/en/checkout');
    await expectLineImage();
    await placeOrder(page, eu.country);
    await expectLineImage();
  });
});

test.describe('with one Market', () => {
  test.skip(severalMarkets);

  test('has no picker', async ({page}) => {
    await open(page, '/en/product/headphones');
    await expectText(page, '€118.80');
    await expect(picker(page)).toHaveCount(0);
  });

  test('ignores a Market of an earlier visit', async ({page, context, baseURL}) => {
    await context.addCookies([{name: 'vendure-market', value: 'uk', url: baseURL}]);
    await open(page, '/en/product/headphones');
    await expectText(page, '€118.80');
  });

  test('places an order', async ({page}) => {
    await addToCart(page, 'headphones');
    expect(await placeOrder(page, 'Austria')).toEqual(['Austria', 'Germany']);
    await expectText(page, '€123.80');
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

  for (const market of [eu, uk, fr]) {
    test(`places an order in ${market.name}`, async ({page}) => {
      await open(page, '/en');
      await switchTo(page, market);
      await addToCart(page, 'headphones');
      await expectText(page, market.price);
      expect(await placeOrder(page, market.country)).toEqual(market.countries);
      // With 5.00 for the shipping
      await expectText(page, market.total);
    });
  }

  test('moves the cart to the new Market and tells the customer', async ({page}) => {
    await addToCart(page, 'headphones');
    await open(page, '/en/cart');
    await expectText(page, eu.price);
    await switchTo(page, uk);
    await expect(page.getByText('Region changed to United Kingdom. Your cart now has the prices of United Kingdom.')).toBeVisible();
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
    await expect(page.getByText('Flat rate')).toBeVisible();

    await chooseMarket(page, uk);
    await expect(page.getByText('We removed the shipping address')).toBeVisible();
    await expect(page).toHaveURL(/\/en\/cart/);
    await expectText(page, uk.price);

    await open(page, '/en/checkout');
    expect(await fillOtherSteps(page, uk.country)).toEqual(uk.countries);
  });

  test('moves the cart of an earlier visit to the chosen Market at sign-in, and tells the customer', async ({page, baseURL}) => {
    const customer = await registerCustomer();
    await customer.addToCart('headphones', 'eu');
    await chooseMarketByCookie(page, uk, baseURL);
    await signIn(page, customer, '/cart');
    await expect(page.getByText('Your cart now has the prices of United Kingdom.')).toBeVisible();
    await expectText(page, uk.price);
    await expectNoText(page, eu.symbol);
    // Only once
    await open(page, '/en/cart');
    await expect(page.getByText('Your cart now has')).toHaveCount(0);
  });

  /** The storefront is in `uk`, and neither the cart nor the customer notices a change. */
  async function expectMarketOfCart(page) {
    await expect(picker(page)).toContainText(uk.label);
    await expect(page.getByText('Your cart now has')).toHaveCount(0);
    expect((await getBrowserCart(page)).market).toEqual({code: 'uk'});
    await open(page, '/en/cart');
    await expectText(page, uk.price);
    await expectNoText(page, eu.symbol);
    await expectNoText(page, 'Your cart has the prices of another region.');
  }

  for (const [title, cookie] of [['has not chosen one', undefined], ['has chosen one which no longer exists', {code: 'gone'}]]) {
    test(`takes over the Market of the cart at sign-in if the customer ${title}`, async ({page, baseURL}) => {
      const customer = await registerCustomer();
      await customer.addToCart('headphones', 'uk');
      await customer.shipToUnitedKingdom();
      await customer.arrangePayment();
      if (cookie) await chooseMarketByCookie(page, cookie, baseURL);
      // The browser has seen this page with the prices of `eu`
      await open(page, '/en/product/headphones');
      await expectText(page, eu.price);
      await page.getByText('Sign in', {exact: true}).first().click();
      await expect(page).toHaveURL(/sign-in/);
      await submitSignIn(page, customer);
      await expect(picker(page)).toContainText(uk.label);
      expect(await customer.getCart()).toEqual({state: 'ArrangingPayment', market: {code: 'uk'}, shippingAddress: {countryCode: 'GB'}});
      await page.goBack();
      await page.goBack();
      await expect(page).toHaveURL(/product\/headphones/);
      await expectText(page, uk.price);
      await expectNoText(page, eu.price);
      await expectMarketOfCart(page);
    });
  }

  test('does not take over the Market of an empty cart', async ({page}) => {
    const customer = await registerCustomer();
    await customer.addToCart('headphones', 'uk');
    await customer.emptyCart();
    await signIn(page, customer, '/product/headphones');
    await expect(picker(page)).toContainText(eu.label);
    await expectText(page, eu.price);
    await expectChosenMarket(page, undefined);
    await expect(page.getByText('Your cart now has')).toHaveCount(0);
    // The next item has the prices which the storefront shows
    await addToCart(page, 'headphones');
    await open(page, '/en/cart');
    await expectText(page, eu.price);
    await expectNoText(page, uk.symbol);
  });

  test('the current Market is a choice too, if the customer chooses it', async ({page}) => {
    const customer = await registerCustomer();
    await customer.addToCart('headphones', 'uk');
    await open(page, '/en');
    await chooseMarket(page, eu);
    await expectChosenMarket(page, eu);
    await signIn(page, customer, '/cart');
    await expect(page.getByText('Your cart now has the prices of EU.')).toBeVisible();
    await expectText(page, eu.price);
  });

  test('takes over the Market of the cart after a password reset', async ({page}) => {
    const customer = await registerCustomer();
    await customer.addToCart('headphones', 'uk');
    await resetPassword(page, customer);
    await expect(page).toHaveURL(/\/en$/);
    await expectMarketOfCart(page);
  });

  test('takes over the Market of the cart after the verification of the email address', async ({page}) => {
    const customer = await registerCustomer();
    await customer.addToCart('headphones', 'uk');
    await verifyEmail(page, customer);
    await expectMarketOfCart(page);
  });

  test('moves the cart after the verification of the email address if the customer has chosen a Market', async ({page, baseURL}) => {
    const customer = await registerCustomer();
    await customer.addToCart('headphones', 'eu');
    await chooseMarketByCookie(page, uk, baseURL);
    await verifyEmail(page, customer);
    await expect(page.getByText('Your cart now has the prices of United Kingdom.')).toBeVisible();
    await open(page, '/en/cart');
    await expectText(page, uk.price);
  });

  test('counts the cart which the server returns if the guest had one too', async ({page}) => {
    const customer = await registerCustomer();
    await customer.addToCart('headphones', 'uk');
    await open(page, '/en/product/laptop');
    await page.getByText('13 inch').click();
    await page.getByRole('button', {name: 'Add to Cart'}).first().click();
    await expect(page.getByText('has been added to your cart')).toBeVisible();
    await signIn(page, customer, '/cart');
    // The server adds the item of the guest to the cart of the customer
    expect(await getBrowserCart(page)).toEqual({totalQuantity: 2, market: {code: 'uk'}});
    await expectMarketOfCart(page);
  });

  test('tells the customer if sign-in removes the shipping address', async ({page, baseURL}) => {
    const customer = await registerCustomer();
    await customer.addToCart('headphones', 'eu');
    await customer.shipToGermany();
    await chooseMarketByCookie(page, uk, baseURL);
    await signIn(page, customer, '/cart');
    await expect(page.getByText('Your cart now has the prices of United Kingdom. We removed the shipping address')).toBeVisible();
    await expectText(page, uk.price);
    expect(await customer.getCart()).toEqual({state: 'AddingItems', market: {code: 'uk'}, shippingAddress: {countryCode: null}});
  });

  test('moves the cart after a password reset, and tells the customer', async ({page, baseURL}) => {
    const customer = await registerCustomer();
    await customer.addToCart('headphones', 'eu');
    await chooseMarketByCookie(page, uk, baseURL);
    await resetPassword(page, customer);
    await expect(page.getByText('Your cart now has the prices of United Kingdom.')).toBeVisible();
    await open(page, '/en/cart');
    await expectText(page, uk.price);
  });

  for (const [title, signInWithToken] of [['password reset', (...args) => resetPassword(...args)], ['verification of the email address', (...args) => verifyEmail(...args)]]) {
    test(`keeps the cart of a guest after the ${title}`, async ({page}) => {
      const customer = await registerCustomer();
      await addToCart(page, 'headphones');
      await signInWithToken(page, customer);
      await open(page, '/en/cart');
      await expectText(page, 'SKU: H1');
      expect((await getBrowserCart(page)).market).toEqual({code: 'eu'});
    });
  }

  // `fr` has the same currency as `eu`, so the prices do not show that the cart is in another Market
  test('says so in the cart and the checkout if the cart of an earlier visit cannot move', async ({page, baseURL}) => {
    const customer = await registerCustomer();
    await customer.addToCart('desk-lamp', 'eu');
    await customer.saveGermanAddress();
    await chooseMarketByCookie(page, fr, baseURL);
    await signIn(page, customer, '/cart');
    await expectText(page, '€54.00');
    for (const path of ['/en/cart', '/en/checkout']) {
      await open(page, path);
      await expectText(page, 'Your cart has the prices of another region.');
      await page.getByRole('button', {name: 'Use the prices of France'}).click();
      const dialog = page.getByRole('alertdialog');
      await expect(dialog.getByRole('listitem')).toHaveText(['Desk Lamp']);
      await dialog.getByRole('button', {name: 'Keep my region'}).click();
      await expect(dialog).toBeHidden();
    }

    // The checkout stays open, with the countries of the Market of the cart
    await page.getByRole('button', {name: 'Add New Address'}).click();
    await page.getByRole('combobox').click();
    await expect(page.getByRole('option')).toHaveText(eu.countries);
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    await page.getByRole('button', {name: 'Continue with selected address'}).click();
    await expect(page.getByText('Flat rate')).toBeVisible();

    // In the Market of the cart there is nothing to move
    await switchTo(page, eu);
    await expect(page.getByText('Region changed to EU.')).toBeVisible();
    await expect(page).toHaveURL(/\/en\/checkout/);
    await expectNoText(page, 'Your cart has the prices of another region.');
  });

  test('changes nothing if the customer chooses the current Market', async ({page, baseURL}) => {
    const customer = await registerCustomer();
    await customer.addToCart('headphones', 'eu');
    await customer.shipToGermany();
    await customer.arrangePayment();
    await customer.openSession(page, baseURL);
    await open(page, '/en/checkout');
    await chooseMarket(page, eu);
    // The choice is kept, also if it is the current Market
    await expectChosenMarket(page, eu);
    await expect(picker(page)).toBeEnabled();
    // A redirect or a message would follow at once
    await page.waitForTimeout(500);
    await expect(page).toHaveURL(/\/en\/checkout/);
    await expect(page.locator('[data-sonner-toast]')).toHaveCount(0);
    expect(await customer.getCart()).toEqual({state: 'ArrangingPayment', market: {code: 'eu'}, shippingAddress: {countryCode: 'DE'}});
  });

  test('says what has changed if the cart cannot move', async ({page, baseURL}) => {
    const customer = await registerCustomer();
    await customer.addToCart('headphones', 'eu');
    await customer.addToCart('desk-lamp', 'eu', 3);
    await customer.shipToGermany();
    await customer.arrangePayment();
    await customer.openSession(page, baseURL);
    await open(page, '/en/checkout');
    await chooseMarket(page, uk);
    const dialog = page.getByRole('alertdialog');
    await expect(dialog).toContainText('Your order no longer waits for the payment.');

    // The server refuses to remove three lamps, after the storefront has removed the address
    await dialog.getByRole('button', {name: 'Remove and change region'}).click();
    await expect(page.getByText('A set of three stays in the cart. We removed the shipping address')).toBeVisible();
    await expect(page).toHaveURL(/\/en\/cart/);
    await expect(picker(page)).toContainText(eu.label);
    expect(await customer.getCart()).toEqual({state: 'AddingItems', market: {code: 'eu'}, shippingAddress: {countryCode: null}});
  });

  test('shows why the server refuses a saved address', async ({page, baseURL}) => {
    const customer = await registerCustomer();
    await customer.addToCart('headphones', 'uk');
    await customer.saveGermanAddress();
    await customer.openSession(page, baseURL);
    await chooseMarketByCookie(page, uk, baseURL);
    await open(page, '/en/checkout');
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

  // The last two change the server for every visitor
  test('falls back to the default Market if the chosen one is removed', async ({page, request}) => {
    await open(page, '/en');
    await switchTo(page, uk);

    await allowOnlyDefaultMarket();
    try {
      // The storefront still has the old list of Markets. No page of the Laptop in GBP is cached yet.
      await open(page, '/en/product/laptop');
      await page.getByText('13 inch').click();
      await expectText(page, '€1,558.80');
      await addToCart(page, 'desk-lamp');
      await open(page, '/en/cart');
      await expectText(page, '€54.00');
    } finally {
      await allowAllMarkets();
    }

    await revalidateMarkets(request);
    // The price of the default Market is not kept under the code of the other one
    await expect(async () => {
      await open(page, '/en/product/laptop');
      await page.getByText('13 inch').click();
      await expectText(page, '£1,318.80');
    }).toPass({timeout: 30_000});
  });

  test('offers to move a cart of a removed Market if only one Market is left', async ({page, request, baseURL}) => {
    const customer = await registerCustomer();
    await customer.addToCart('headphones', 'uk');
    await customer.openSession(page, baseURL);

    await allowOnlyDefaultMarket();
    try {
      await revalidateMarkets(request);
      await expect(async () => {
        await open(page, '/en/cart');
        await expect(picker(page)).toHaveCount(0, {timeout: 1000});
      }).toPass({timeout: 30_000});
      await expectText(page, uk.price);
      await page.getByRole('button', {name: 'Use the prices of EU'}).click();
      await expect(page.getByText('Your cart now has the prices')).toBeVisible();
      await expectText(page, eu.price);
      await expectNoText(page, 'Your cart has the prices of another region.');
    } finally {
      await allowAllMarkets();
      await revalidateMarkets(request);
    }
  });
});
