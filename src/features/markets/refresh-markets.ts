import {updateTag} from 'next/cache';
import {fetchMarkets, getMarkets, type Market} from '@/platform/vendure/market';

/** The Markets as the server has them now. If they have changed, the next page does not read the old list either. */
export async function refreshMarkets(): Promise<Market[]> {
    const markets = await fetchMarkets();
    if (JSON.stringify(markets) !== JSON.stringify(await getMarkets())) updateTag('markets');
    return markets;
}
