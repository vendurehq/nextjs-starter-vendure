/**
 * An empty catalog, as of a server which is still being set up, must not be cached for long.
 * The functions run here with stubs for their imports. Next.js uses the shortest lifetime
 * which a `'use cache'` function sets.
 */
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import ts from 'typescript';

const sourceRoot = path.join(import.meta.dirname, '..', '..', 'src');

/** The exports of a source file. Imports without a stub are empty modules. */
async function load(file, stubs) {
    const source = await readFile(path.join(sourceRoot, file), 'utf8');
    const {outputText} = ts.transpileModule(source, {
        compilerOptions: {module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022},
    });
    const module = {exports: {}};
    new Function('require', 'module', 'exports', outputText)(name => stubs[name] ?? {}, module, module.exports);
    return module.exports;
}

function recordLifetimes() {
    const lifetimes = [];
    return {lifetimes, 'next/cache': {cacheLife: profile => lifetimes.push(profile), cacheTag: () => {}}};
}

const i18n = {
    '@/platform/i18n/server': {getRouteLocale: async () => 'en'},
    'next-intl/server': {getTranslations: async () => key => key},
    '@/platform/vendure/market': {getMarketCode: async () => undefined},
};

for (const [items, expected] of [[[], ['days', 'minutes']], [[{id: '1'}], ['days']]]) {
    const state = items.length ? 'a filled' : 'an empty';

    test(`${state} list of collections is cached for ${expected.at(-1)}`, async () => {
        const {lifetimes, ...cache} = recordLifetimes();
        const {getTopCollections} = await load('features/collections/data.ts', {
            'next/cache': cache['next/cache'],
            '@/platform/vendure/api': {query: async () => ({data: {collections: {items}}})},
        });
        await getTopCollections('en', undefined);
        assert.deepEqual(lifetimes, expected);
    });

    for (const [file, name] of [
        ['site/navigation/navbar/navbar-collections.tsx', 'NavbarCollections'],
        ['site/navigation/navbar/mobile-nav-wrapper.tsx', 'MobileNavWrapper'],
    ]) {
        test(`${name} with ${state} list of collections is cached for ${expected.at(-1)}`, async () => {
            const {lifetimes, ...cache} = recordLifetimes();
            const component = await load(file, {
                ...i18n,
                ...cache,
                '@/features/collections/data': {getTopCollections: async () => items},
                'react/jsx-runtime': {jsx: (type, props) => ({type, props}), jsxs: (type, props) => ({type, props})},
            });
            // The exported component returns the cached one as an element
            const element = await component[name]();
            await element.type(element.props);
            assert.deepEqual(lifetimes, expected);
        });
    }
}

for (const [state, collections, items, expected] of [
    ['no collection', [], [], ['days', 'minutes']],
    ['an empty search index', [{slug: 'shoes'}], [], ['days', 'minutes']],
    ['products', [{slug: 'shoes'}], [{}], ['days']],
]) {
    test(`featured products with ${state} are cached for ${expected.at(-1)}`, async () => {
        const {lifetimes, ...cache} = recordLifetimes();
        const {FeaturedProducts} = await load('features/products/featured-products.tsx', {
            ...i18n,
            ...cache,
            'react/jsx-runtime': {jsx: () => null, jsxs: () => null},
            'react-dom': {preconnect: () => {}},
            '@/features/collections/data': {getTopCollections: async () => collections},
            '@/platform/vendure/api': {query: async () => ({data: {search: {items}}})},
            '@/platform/vendure/graphql': {readFragment: () => ({})},
        });
        await FeaturedProducts();
        assert.deepEqual(lifetimes, expected);
    });
}
