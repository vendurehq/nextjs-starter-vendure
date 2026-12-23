'use server';

import {updateTag} from 'next/cache';
import {getTranslations} from 'next-intl/server';
import {getChosenMarketCode, getMarketCode, setMarketCode} from '@/platform/vendure/market';
import {moveCart, type MoveCartResult} from './move-cart';
import {refreshMarkets} from './refresh-markets';

export interface SwitchMarketResult extends MoveCartResult {
    marketChanged: boolean;
}

/**
 * Changes the Market of the customer, and moves the cart to it. The Market stays as it is if the cart cannot move.
 */
export async function switchMarket(marketCode: string, removeUnavailable = false): Promise<SwitchMarketResult> {
    const t = await getTranslations('Markets');
    try {
        const markets = await refreshMarkets();
        if (!markets.some(market => market.code === marketCode)) {
            return {status: 'refused', notices: [], message: t('notAvailable'), marketChanged: false};
        }

        const result = await moveCart(marketCode, removeUnavailable);
        const canChange = result.status === 'moved' || result.status === 'unchanged';
        // With one Market there is no choice to keep
        const canChoose = canChange && markets.length > 1;
        const marketChanged = canChoose && marketCode !== (await getMarketCode());
        // The default Market is a choice too: sign-in then does not take over the Market of the cart.
        // Setting a cookie also clears the pages which the browser has cached.
        if (canChoose && marketCode !== (await getChosenMarketCode())) await setMarketCode(marketCode);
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
