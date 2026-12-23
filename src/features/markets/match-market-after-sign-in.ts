import {updateTag} from 'next/cache';
import {cookies} from 'next/headers';
import {getLocale} from 'next-intl/server';
import {
    getChosenMarketCode,
    getMarketCode,
    getMarketForCart,
    getMarkets,
    setMarketCode,
    type Market,
} from '@/platform/vendure/market';
import {CART_NOTICE_COOKIE} from './cart-notice-cookie';
import {getMarketName} from './market-name';
import {getCartMarketCode, moveCart} from './move-cart';
import {refreshMarkets} from './refresh-markets';

/**
 * The cart of an earlier visit may be in another Market than the storefront. If the customer has chosen a Market on this
 * device, the cart moves there, and the next page says what changed. Otherwise the storefront takes over the Market of
 * the cart. If the cart cannot move, the cart and the checkout say so.
 */
export async function matchMarketAfterSignIn() {
    try {
        const markets = await refreshMarkets();
        if (await takeOverMarketOfCart(markets)) return;

        const market = await getMarketForCart();
        if (!market) return;

        const {notices} = await moveCart(market.code);
        if (!notices.length) return;

        const notice = {market: getMarketName(market, await getMarkets(), await getLocale()), notices};
        (await cookies()).set(CART_NOTICE_COOKIE, JSON.stringify(notice), {sameSite: 'lax', path: '/', maxAge: 60});
    } catch (error) {
        // The customer is signed in all the same
        console.error('Could not match the Market and the cart', error);
    }
}

/** False if the customer has chosen a Market, or the cart is in none that the customer can choose. */
async function takeOverMarketOfCart(markets: Market[]): Promise<boolean> {
    if (markets.length < 2) return false;

    const chosenCode = await getChosenMarketCode();
    if (markets.some(({code}) => code === chosenCode)) return false;

    const cartMarketCode = await getCartMarketCode();
    if (!cartMarketCode || !markets.some(({code}) => code === cartMarketCode)) return false;

    if (cartMarketCode !== (await getMarketCode())) {
        // Setting a cookie also clears the pages which the browser has cached
        await setMarketCode(cartMarketCode);
        updateTag('cart');
        updateTag('active-order');
    }
    return true;
}
