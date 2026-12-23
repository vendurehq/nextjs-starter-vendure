import {getRouteLocale} from '@/platform/i18n/server';
import {getCurrentMarket, getMarkets} from '@/platform/vendure/market';
import {MarketMenu} from './market-menu';
import {getMarketName} from './market-name';

/** Lets the customer choose a Market. Renders nothing if there is only one. */
export async function MarketPicker({className}: {className?: string}) {
    const current = await getCurrentMarket();
    if (!current) return null;

    const locale = await getRouteLocale();
    const markets = await getMarkets();
    const options = markets.map(market => ({
        code: market.code,
        name: getMarketName(market, markets, locale),
        currencyCode: market.currencyCode,
    }));

    return <MarketMenu markets={options} currentCode={current.code} className={className} />;
}
