import assert from 'node:assert/strict';
import {readdir, readFile} from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import ts from 'typescript';

const sourceRoot = path.join(import.meta.dirname, '..', '..', 'src');

/** The functions with a `'use cache'` directive, but not `'use cache: private'`: those know the customer. */
async function findCachedFunctions() {
    const functions = [];
    for (const entry of await readdir(sourceRoot, {recursive: true})) {
        if (!/\.tsx?$/.test(entry)) continue;
        const content = await readFile(path.join(sourceRoot, entry), 'utf8');
        const source = ts.createSourceFile(entry, content, ts.ScriptTarget.Latest, true);
        const visit = node => {
            const statements = node.body?.statements ?? [];
            const isCached = statements.some(statement => ts.isExpressionStatement(statement)
                && ts.isStringLiteral(statement.expression)
                && statement.expression.text === 'use cache');
            if (isCached) {
                functions.push({
                    name: `${entry}: ${node.name?.text}`,
                    parameters: node.parameters.map(parameter => parameter.getText()).join(', '),
                    body: node.body.getText(),
                });
            }
            ts.forEachChild(node, visit);
        };
        visit(source);
    }
    return functions;
}

test('the Market is part of the key of every cached request', async () => {
    const functions = await findCachedFunctions();
    const withRequest = functions.filter(({body}) => /\b(?:query|getTopCollections)\(/.test(body));
    assert.ok(withRequest.length >= 8, 'The test no longer finds the cached functions.');
    for (const {name, parameters, body} of withRequest) {
        assert.match(parameters, /\bmarketCode\b/, `${name} must take the code of the Market as an argument.`);
        assert.match(
            body,
            /\b(?:query|getTopCollections)\([\s\S]*\bmarketCode\b/,
            `${name} must send its request in that Market.`,
        );
    }
});

test('cached functions do not read the Market of the customer', async () => {
    for (const {name, body} of await findCachedFunctions()) {
        assert.doesNotMatch(body, /\b(?:getMarketCode|getCurrentMarket|cookies)\(/, `${name} must take the Market as an argument.`);
    }
});
