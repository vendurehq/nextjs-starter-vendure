import {cookies} from 'next/headers';
import {getLocale} from 'next-intl/server';
import {getMarketForCart, getMarkets} from '@/platform/vendure/market';
import {CART_NOTICE_COOKIE} from './cart-notice-cookie';
import {getMarketName} from './market-name';
import {moveCart} from './move-cart';

/**
 * Moves the cart of an earlier visit, which may be in another Market, to the Market of the customer. The next page tells
 * the customer what changed. If the cart cannot move, the cart and the checkout say so.
 */
export async function moveCartAfterSignIn() {
    try {
        const market = await getMarketForCart();
        if (!market) return;

        const {notices} = await moveCart(market.code);
        if (!notices.length) return;

        const notice = {market: getMarketName(market, await getMarkets(), await getLocale()), notices};
        (await cookies()).set(CART_NOTICE_COOKIE, JSON.stringify(notice), {sameSite: 'lax', path: '/', maxAge: 60});
    } catch (error) {
        // The customer is signed in all the same
        console.error('Could not move the cart', error);
    }
}
