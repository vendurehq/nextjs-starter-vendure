import assert from 'node:assert/strict';
import {readdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import ts from 'typescript';

const sourceRoot = path.join(import.meta.dirname, '..', '..', 'src');
const transport = ['query', 'mutate', 'request'];

/** These operations have the same result in every Market, or run before the customer has one. */
const marketIndependent = [
    'GetMarketsQuery',
    'GetAvailableCountriesQuery',
    'SitemapEntriesQuery',
    'RegisterCustomerAccountMutation',
    'RequestPasswordResetMutation',
    'ResetPasswordMutation',
    'VerifyCustomerAccountMutation',
    'UpdateCustomerEmailAddressMutation',
    'GetActiveCustomerQuery',
    'LogoutMutation',
];

const isDirective = (statement, text) => ts.isExpressionStatement(statement)
    && ts.isStringLiteral(statement.expression)
    && statement.expression.text === text;

function findCalls(node, names) {
    const calls = [];
    const visit = child => {
        if (ts.isCallExpression(child) && names.includes(child.expression.getText())) calls.push(child);
        ts.forEachChild(child, visit);
    };
    visit(node);
    return calls;
}

/** Whether a request has one of the options, or another function gets it as an argument. */
function passes(call, ...names) {
    if (!transport.includes(call.expression.getText())) {
        return call.arguments.some(argument => names.includes(argument.getText()));
    }
    const options = call.arguments[2];
    return !!options && ts.isObjectLiteralExpression(options)
        && options.properties.some(property => names.includes(property.name?.getText()));
}

/** All source files, with their functions that have the directive `'use cache'`. `'use cache: private'` is not shared. */
async function readSources(root = sourceRoot) {
    const sources = [];
    for (const entry of await readdir(root, {recursive: true})) {
        if (!/\.tsx?$/.test(entry)) continue;
        sources.push(parse(entry, await readFile(path.join(root, entry), 'utf8')));
    }
    return sources;
}

function parse(entry, content) {
    const file = ts.createSourceFile(entry, content, ts.ScriptTarget.Latest, true);
    const cached = [];
    const visit = node => {
        if (node.body?.statements?.some(statement => isDirective(statement, 'use cache'))) {
            cached.push({
                name: node.name?.text,
                node,
                hasMarket: node.parameters.some(parameter => /\bmarketCode\b/.test(parameter.name.getText())),
            });
        }
        ts.forEachChild(node, visit);
    };
    visit(file);
    return {entry, file, cached};
}

/** The requests and calls which leave the Market out. */
function findViolations(sources) {
    const violations = [];
    const cachedByMarket = sources.flatMap(({cached}) => cached).filter(({hasMarket}) => hasMarket).map(({name}) => name);
    for (const {entry, file, cached} of sources) {
        if (entry === path.join('platform', 'vendure', 'api.ts') || entry === path.join('platform', 'vendure', 'request.ts')) continue;
        const report = (call, reason) => {
            const {line} = file.getLineAndCharacterOfPosition(call.getStart());
            violations.push(`${entry}:${line + 1} ${call.expression.getText()}() ${reason}`);
        };
        for (const call of findCalls(file, transport)) {
            if (marketIndependent.includes(call.arguments[0]?.getText())) continue;
            if (!passes(call, 'marketCode', 'useAuthToken')) report(call, 'must have the option marketCode or useAuthToken');
        }
        for (const {name, node, hasMarket} of cached) {
            for (const call of findCalls(node.body, [...transport, ...cachedByMarket])) {
                if (marketIndependent.includes(call.arguments[0]?.getText())) continue;
                if (!passes(call, 'marketCode')) report(call, `in the cached ${name}() must pass marketCode`);
                if (!hasMarket) report(call, `needs marketCode as an argument of the cached ${name}()`);
            }
            for (const call of findCalls(node.body, ['getMarketCode', 'getCurrentMarket', 'cookies'])) {
                report(call, `in the cached ${name}() reads the choice of the customer`);
            }
        }
    }
    return violations;
}

test('the Market is part of every request and every cache key', async () => {
    const sources = await readSources();
    const cached = sources.flatMap(source => source.cached);
    assert.ok(cached.filter(({hasMarket}) => hasMarket).length >= 8, 'The test no longer finds the cached functions.');
    assert.deepEqual(findViolations(sources), []);
});

test('the check finds each request without the Market', () => {
    const violationsOf = body => findViolations([
        parse('nav.ts', `async function getNav(marketCode) { 'use cache'; await query(NavQuery, {}, {marketCode}); }`),
        parse('page.ts', `async function getPage(slug, marketCode) { 'use cache'; ${body} }`),
    ]);
    assert.deepEqual(violationsOf('await query(A, {}, {marketCode}); await getNav(marketCode);'), []);
    // A second request without it, although the first one has it
    assert.equal(violationsOf('await query(A, {}, {marketCode}); await query(B, {}, {languageCode});').length, 2);
    assert.equal(violationsOf('await query(A, {}, {marketCode}); await request(B, {}, {});').length, 2);
    assert.equal(violationsOf('await query(A, {marketCode}, {languageCode});').length, 2);
    assert.equal(violationsOf('await query(A, {}, {marketCode}); await getNav();').length, 1);
    assert.equal(violationsOf('await query(A, {}, {marketCode, languageCode: (await cookies()).get("x")});').length, 1);
});
