import assert from 'node:assert/strict';
import test from 'node:test';
import {getGalleryImages, getSelectedImageId, getVariantImage} from '../../src/features/products/product-images.ts';

const image = id => ({id, preview: `${id}.png`});
const variant = (options, featuredAsset, assets = []) => ({options: options.map(id => ({id})), featuredAsset, assets});

test('the gallery has each image of the product and its variants once', () => {
    const product = {
        assets: [image('both'), image('red')],
        variants: [
            variant(['red'], image('red'), [image('red'), image('red-back')]),
            variant(['blue'], image('blue'), []),
            variant(['green'], null),
        ],
    };
    assert.deepEqual(getGalleryImages(product).map(({id}) => id), ['both', 'red', 'red-back', 'blue']);
});

test('the selected options have an image if all their variants share it', () => {
    const variants = [
        variant(['red', 's'], image('red')),
        variant(['red', 'm'], image('red')),
        variant(['blue', 's'], image('blue')),
        variant(['blue', 'm'], null),
    ];
    assert.equal(getSelectedImageId(variants, []), undefined);
    assert.equal(getSelectedImageId(variants, ['red']), 'red');
    assert.equal(getSelectedImageId(variants, ['s']), undefined);
    assert.equal(getSelectedImageId(variants, ['blue']), undefined);
    assert.equal(getSelectedImageId(variants, ['blue', 's']), 'blue');
    assert.equal(getSelectedImageId(variants, ['blue', 'm']), undefined);
    assert.equal(getSelectedImageId(variants, ['green']), undefined);
});

test('the only variant of a product is always selected', () => {
    assert.equal(getSelectedImageId([variant([], image('lamp'))], []), 'lamp');
});

test('a variant without an image has the one of its product', () => {
    const product = {featuredAsset: image('both')};
    assert.equal(getVariantImage({featuredAsset: image('red'), product}).id, 'red');
    assert.equal(getVariantImage({featuredAsset: null, product}).id, 'both');
    assert.equal(getVariantImage({featuredAsset: null, product: {featuredAsset: null}}), null);
});
