import {getRouteLocale} from '@/platform/i18n/server';
import {getCurrentMarket} from '@/platform/vendure/market';
import {getMarketName} from './market-name';
import {MoveCartNotice} from './move-cart-notice';

/**
 * Tells the customer that the cart is in another Market than the storefront, for example a cart of an earlier visit with
 * items which this Market does not sell. The Shop API does not say which Market a cart is in, only its currency.
 */
export async function CartMarketNotice({cartCurrencyCode}: {cartCurrencyCode: string}) {
    const market = await getCurrentMarket();
    if (!market || market.currencyCode === cartCurrencyCode) return null;

    const name = getMarketName(market, await getRouteLocale());
    return <MoveCartNotice market={{code: market.code, name, currencyCode: market.currencyCode}} />;
}
