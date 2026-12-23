import {getRouteLocale} from '@/platform/i18n/server';
import {cacheLife, cacheTag} from 'next/cache';
import {getMarketCode} from '@/platform/vendure/market';
import {MarketPicker} from '@/features/markets/market-picker';
import {getTopCollections} from '@/features/collections/data';
import {MobileNav} from '@/site/navigation/navbar/mobile-nav';

export async function MobileNavWrapper() {
    // Passed as an element, so that the cached component does not depend on the customer's choice
    return <CachedMobileNav marketCode={await getMarketCode()} marketPicker={<MarketPicker className="w-full" />} />;
}

async function CachedMobileNav({marketCode, marketPicker}: {
    marketCode: string | undefined;
    marketPicker: React.ReactNode;
}) {
    "use cache";
    cacheLife('days');

    const locale = await getRouteLocale();
    cacheTag(`mobile-nav-${locale}`);
    // A removed Market has the collections of the default one until this tag is revalidated
    cacheTag('markets');

    const collections = await getTopCollections(locale, marketCode);
    // Its own lifetime overrides the one of the query
    if (!collections.length) cacheLife('minutes');

    return <MobileNav collections={collections} marketPicker={marketPicker} />;
}
