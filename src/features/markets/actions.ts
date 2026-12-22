'use server';

import {updateTag} from 'next/cache';
import {getTranslations} from 'next-intl/server';
import {fetchMarkets, setMarketCode} from '@/platform/vendure/market';
import {moveCart, type MoveCartResult} from './move-cart';

/**
 * Changes the Market of the customer, and moves the cart to it. The Market stays as it is if the cart cannot move.
 */
export async function switchMarket(marketCode: string, removeUnavailable = false): Promise<MoveCartResult> {
    const t = await getTranslations('Markets');
    try {
        // The list of the page may be out of date
        const markets = await fetchMarkets();
        if (!markets.some(market => market.code === marketCode)) {
            updateTag('markets');
            return {status: 'refused', message: t('notAvailable')};
        }

        const result = await moveCart(marketCode, removeUnavailable);
        if (result.status === 'moved') {
            // Setting a cookie also clears the pages which the browser has cached
            await setMarketCode(marketCode);
            updateTag('cart');
            updateTag('active-order');
        }
        return result;
    } catch (error) {
        console.error('Could not change the Market', error);
        return {status: 'refused', message: t('failed')};
    }
}
