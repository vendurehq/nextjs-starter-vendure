import {getRouteLocale} from '@/platform/i18n/server';
import {getMarketForCart, getMarkets} from '@/platform/vendure/market';
import {getMarketName} from './market-name';
import {MoveCartNotice} from './move-cart-notice';

/**
 * Tells the customer that the cart is in another Market than the storefront, and offers to move it. This happens with a
 * cart of an earlier visit, if this Market does not sell its items or the Market of the cart was removed. The customer can still check out.
 */
export async function CartMarketNotice({cartMarketCode}: {cartMarketCode: string | undefined}) {
    const market = await getMarketForCart();
    if (!market || !cartMarketCode || market.code === cartMarketCode) return null;

    const name = getMarketName(market, await getMarkets(), await getRouteLocale());
    return <MoveCartNotice market={{code: market.code, name, currencyCode: market.currencyCode}} />;
}
