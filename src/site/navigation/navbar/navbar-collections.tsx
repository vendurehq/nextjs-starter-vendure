import {getRouteLocale} from '@/platform/i18n/server';
import {getMarketCode} from '@/platform/vendure/market';
import {cacheLife, cacheTag} from 'next/cache';
import {getTopCollections} from '@/features/collections/data';
import {NavigationMenu} from '@/components/ui/navigation-menu';
import {CollectionList} from '@/site/navigation/navbar/collection-list';

export async function NavbarCollections() {
    return <CachedNavbarCollections marketCode={await getMarketCode()} />;
}

async function CachedNavbarCollections({marketCode}: {marketCode: string | undefined}) {
    "use cache";
    cacheLife('days');

    const locale = await getRouteLocale();
    cacheTag(`navbar-collections-${locale}`);
    // A removed Market has the collections of the default one until this tag is revalidated
    cacheTag('markets');

    const collections = await getTopCollections(locale, marketCode);
    // Its own lifetime overrides the one of the query
    if (!collections.length) cacheLife('minutes');

    return (
        <NavigationMenu className="min-w-0 max-w-full justify-start">
            <CollectionList collections={collections} />
        </NavigationMenu>
    );
}
