import {getRouteLocale} from '@/platform/i18n/server';
import {getCurrentMarket, getMarkets} from '@/platform/vendure/market';
import {MarketMenu} from './market-menu';
import {getMarketName} from './market-name';

/** Lets the customer choose a Market. Renders nothing if there is only one. */
export async function MarketPicker({className}: {className?: string}) {
    const current = await getCurrentMarket();
    if (!current) return null;

    const locale = await getRouteLocale();
    const markets = (await getMarkets()).map(market => ({
        code: market.code,
        name: getMarketName(market, locale),
        currencyCode: market.currencyCode,
    }));

    return <MarketMenu markets={markets} currentCode={current.code} className={className} />;
}
