'use server';

import {updateTag} from 'next/cache';
import {getTranslations} from 'next-intl/server';
import {fetchMarkets, getMarketCode, getMarkets, setMarketCode} from '@/platform/vendure/market';
import {moveCart, type MoveCartResult} from './move-cart';

export interface SwitchMarketResult extends MoveCartResult {
    marketChanged: boolean;
}

/**
 * Changes the Market of the customer, and moves the cart to it. The Market stays as it is if the cart cannot move.
 */
export async function switchMarket(marketCode: string, removeUnavailable = false): Promise<SwitchMarketResult> {
    const t = await getTranslations('Markets');
    try {
        const markets = await fetchMarkets();
        // The next page must not read an old list, which may not have the chosen Market
        if (JSON.stringify(markets) !== JSON.stringify(await getMarkets())) updateTag('markets');
        if (!markets.some(market => market.code === marketCode)) {
            return {status: 'refused', notices: [], message: t('notAvailable'), marketChanged: false};
        }

        const result = await moveCart(marketCode, removeUnavailable);
        const canChange = result.status === 'moved' || result.status === 'unchanged';
        // With one Market there is no choice to keep
        const marketChanged = canChange && markets.length > 1 && marketCode !== (await getMarketCode());
        // Setting a cookie also clears the pages which the browser has cached
        if (marketChanged) await setMarketCode(marketCode);
        if (marketChanged || result.status === 'moved' || result.notices.length) {
            updateTag('cart');
            updateTag('active-order');
        }
        return {...result, marketChanged};
    } catch (error) {
        console.error('Could not change the Market', error);
        return {status: 'refused', notices: [], marketChanged: false};
    }
}
