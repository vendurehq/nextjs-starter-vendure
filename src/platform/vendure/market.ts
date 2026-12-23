import {cacheLife, cacheTag} from 'next/cache';
import {cookies} from 'next/headers';
import {graphql} from './graphql';
import {request} from './request';

const MARKET_COOKIE = 'vendure-market';

export interface Market {
    code: string;
    currencyCode: string;
    isDefault: boolean;
    /** The countries the Market sells to. Empty means every country. */
    countryCodes: string[];
}

const GetMarketsQuery = graphql(`
    query GetMarkets {
        activeScope {
            market {
                code
            }
            availableMarkets {
                code
                currencyCode
                countries {
                    code
                }
            }
        }
    }
`);

/** The Markets as the server has them now. Use `getMarkets()` to render a page. */
export async function fetchMarkets(): Promise<Market[]> {
    const {data} = await request(GetMarketsQuery, undefined);
    // A request which names no Market is in the default one
    const {market: defaultMarket, availableMarkets} = data.activeScope;
    return availableMarkets.map(({code, currencyCode, countries}) => ({
        code,
        currencyCode,
        isDefault: code === defaultMarket.code,
        countryCodes: countries.map(country => country.code),
    }));
}

/** The Markets the customer can choose from: the allowed Markets of the SalesChannel, or all if it has none. */
export async function getMarkets(): Promise<Market[]> {
    'use cache';
    cacheTag('markets');

    const markets = await fetchMarkets();
    // With one Market, static pages depend on this result, so it must not make them expire often
    if (markets.length > 1) cacheLife('minutes');
    else cacheLife('days');
    return markets;
}

/** The Market the customer has chosen on this device. The server may no longer have it. */
export async function getChosenMarketCode(): Promise<string | undefined> {
    return (await cookies()).get(MARKET_COOKIE)?.value;
}

/**
 * The Market the customer has chosen, or the default one if there is no choice or the server no longer has it.
 * Undefined if there is no choice to make. The cookie is not read then, so pages stay static.
 *
 * It reads a cookie, so do not call it in a `'use cache'` function. Pass the code to it as an argument.
 */
export async function getCurrentMarket(): Promise<Market | undefined> {
    const markets = await getMarkets();
    if (markets.length < 2) return undefined;

    const chosenCode = await getChosenMarketCode();
    return markets.find(market => market.code === chosenCode) ?? markets.find(market => market.isDefault);
}

/** The Market which the cart should be in: the one of the customer, or the only one if there is no choice. */
export async function getMarketForCart(): Promise<Market | undefined> {
    return (await getCurrentMarket()) ?? (await getMarkets())[0];
}

export async function getMarketCode(): Promise<string | undefined> {
    return (await getCurrentMarket())?.code;
}

export async function setMarketCode(code: string) {
    const cookieStore = await cookies();
    cookieStore.set(MARKET_COOKIE, code, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 365,
    });
}
