import assert from 'node:assert/strict';
import test from 'node:test';
import {getMarketName} from '../../src/features/markets/market-name.ts';

const market = (code, ...countryCodes) => ({code, currencyCode: 'EUR', isDefault: false, countryCodes});

test('a Market has the name of its only country, unless another Market has the same one', () => {
    const markets = [market('fr', 'FR'), market('retail', 'AT'), market('trade', 'AT'), market('eu', 'AT', 'DE'), market('world')];
    assert.deepEqual(
        markets.map(candidate => getMarketName(candidate, markets, 'en')),
        ['France', 'RETAIL', 'TRADE', 'EU', 'WORLD'],
    );
    assert.equal(getMarketName(markets[0], markets, 'de'), 'Frankreich');
});
