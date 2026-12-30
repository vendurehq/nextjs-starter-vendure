import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';

test('order history leaves the sign of a discount to Price', async () => {
    const path = new URL('../../src/features/account/routes/orders/[code]/order-detail.tsx', import.meta.url);
    const file = ts.createSourceFile(path.pathname, await readFile(path, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const prices = [];
    function visit(node) {
        if (ts.isJsxSelfClosingElement(node) && node.tagName.getText() === 'Price' &&
            node.attributes.properties.some(prop => ts.isJsxAttribute(prop) &&
                prop.name.getText() === 'value' && prop.initializer?.getText() === '{discount.amountWithTax}')) {
            prices.push(node);
        }
        ts.forEachChild(node, visit);
    }
    visit(file);
    assert.equal(prices.length, 1);
    const siblings = prices[0].parent.children;
    assert.ok(!siblings.some(child => ts.isJsxText(child) && /[-−]/.test(child.text)),
        'Vendure already supplies a signed amountWithTax');
});
