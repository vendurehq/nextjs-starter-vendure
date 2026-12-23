import {getRouteLocale} from '@/platform/i18n/server';
import {getMarketCode} from '@/platform/vendure/market';
import {cacheLife, cacheTag} from 'next/cache';
import {getTopCollections} from '@/features/collections/data';
import {
    NavigationMenu,
    NavigationMenuItem,
} from '@/components/ui/navigation-menu';
import {NavbarLink} from '@/site/navigation/navbar/navbar-link';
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

    return (
        <NavigationMenu className="min-w-0 max-w-full">
            <CollectionList>
                {collections.map((collection) => (
                    <NavigationMenuItem key={collection.slug}>
                        <NavbarLink href={`/collection/${collection.slug}`}>
                            {collection.name}
                        </NavbarLink>
                    </NavigationMenuItem>
                ))}
            </CollectionList>
        </NavigationMenu>
    );
}
