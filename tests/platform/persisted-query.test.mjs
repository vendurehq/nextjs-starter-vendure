import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {parse} from 'graphql';
import {fetchQuery, sendOperation} from '../../src/platform/vendure/persisted-query.ts';

const query = 'query Products { products { totalItems } }';
const hash = createHash('sha256').update(query).digest('hex');
const ok = {data: {products: {totalItems: 1}}};
const failure = code => ({errors: [{message: code, extensions: {code}}]});

async function run(t, ...replies) {
    const requests = [];
    t.mock.method(globalThis, 'fetch', async (url, init) => {
        requests.push({url: new URL(url), ...init});
        const [body, status = 200] = replies.shift();
        return new Response(JSON.stringify(body), {status});
    });
    const response = await fetchQuery({
        url: new URL('https://shop.example/shop-api?languageCode=de'),
        query,
        variables: {take: 1},
        init: {headers: {'vendure-token': 'channel'}},
    });
    return {requests, result: await response.json()};
}

test('sends a known document as a hashed GET', async t => {
    const {requests: [get, ...rest], result} = await run(t, [ok]);

    assert.equal(rest.length, 0);
    assert.equal(get.method, 'GET');
    assert.equal(get.body, undefined);
    assert.equal(get.url.searchParams.get('query'), null);
    assert.equal(get.url.searchParams.get('languageCode'), 'de');
    assert.deepEqual(JSON.parse(get.url.searchParams.get('variables')), {take: 1});
    assert.equal(JSON.parse(get.url.searchParams.get('extensions')).persistedQuery.sha256Hash, hash);
    assert.equal(get.headers.get('apollo-require-preflight'), 'true');
    assert.equal(get.headers.get('vendure-token'), 'channel');
    assert.deepEqual(result, ok);
});

test('registers an unknown document with a POST', async t => {
    const {requests, result} = await run(t, [failure('PERSISTED_QUERY_NOT_FOUND')], [ok]);

    assert.deepEqual(requests.map(r => r.method), ['GET', 'POST']);
    const body = JSON.parse(requests[1].body);
    assert.equal(body.query, query);
    assert.equal(body.extensions.persistedQuery.sha256Hash, hash);
    assert.deepEqual(result, ok);
});

test('falls back to POST when the GET is refused', async t => {
    const {requests, result} = await run(t, [{}, 414], [ok]);

    assert.deepEqual(requests.map(r => r.method), ['GET', 'POST']);
    assert.deepEqual(result, ok);
});

test('does not retry a rate-limited or failing server', async t => {
    for (const status of [429, 503]) {
        const {requests} = await run(t, [{}, status]);

        assert.deepEqual(requests.map(r => r.method), ['GET']);
        t.mock.restoreAll();
    }
});

for (const [operation, method] of [['query', 'GET'], ['mutation', 'POST']]) {
    test(`routes a ${operation} to ${method}`, async t => {
        const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify(ok)));

        await sendOperation({
            url: new URL('https://shop.example/shop-api'),
            document: parse(`${operation} Probe { probe }`),
            variables: {},
            init: {},
        });

        const [, init] = fetch.mock.calls[0].arguments;
        assert.equal(init.method, method);
    });
}

for (const [name, document, headers] of [
    ['a query with an auth token', query, {Authorization: 'Bearer token'}],
    ['an order lookup by code', 'query Order($code: String!) { orderByCode(code: $code) { id } }', {}],
    ['a cart query', 'query ActiveOrder { activeOrder { id } }', {}],
]) {
    test(`sends ${name} as a plain POST`, async t => {
        const fetch = t.mock.method(globalThis, 'fetch', async () => new Response(JSON.stringify(ok)));

        await fetchQuery({url: new URL('https://shop.example/shop-api'), query: document, variables: {}, init: {headers}});

        assert.equal(fetch.mock.callCount(), 1);
        const [url, init] = fetch.mock.calls[0].arguments;
        assert.equal(init.method, 'POST');
        assert.equal(new URL(url).search, '');
        assert.equal(JSON.parse(init.body).extensions, undefined);
    });
}

// Last: the unsupported state lasts for the life of the module.
test('stops using GET once persisted queries are unsupported', async t => {
    const first = await run(t, [failure('PERSISTED_QUERY_NOT_SUPPORTED')], [ok]);
    const second = await run(t, [ok]);

    assert.deepEqual(first.requests.map(r => r.method), ['GET', 'POST']);
    assert.deepEqual(second.requests.map(r => r.method), ['POST']);
    assert.equal(JSON.parse(second.requests[0].body).extensions, undefined);
});
