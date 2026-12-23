import {getRouteLocale} from '@/platform/i18n/server';
import {getCurrentMarket} from '@/platform/vendure/market';
import {getMarketName} from './market-name';
import {MoveCartNotice} from './move-cart-notice';

/**
 * Tells the customer that the cart is in another Market than the storefront, and offers to move it. This happens with a
 * cart of an earlier visit which has items that this Market does not sell. The customer can still check out.
 */
export async function CartMarketNotice({cartMarketCode}: {cartMarketCode: string | undefined}) {
    const market = await getCurrentMarket();
    if (!market || !cartMarketCode || market.code === cartMarketCode) return null;

    const name = getMarketName(market, await getRouteLocale());
    return <MoveCartNotice market={{code: market.code, name, currencyCode: market.currencyCode}} />;
}
