import {getRouteLocale} from '@/platform/i18n/server';
import {getMarketCode} from '@/platform/vendure/market';
import {cacheLife, cacheTag} from 'next/cache';
import {getTopCollections} from '@/features/collections/data';
import {
    NavigationMenu,
    NavigationMenuList,
    NavigationMenuItem,
} from '@/components/ui/navigation-menu';
import {NavbarLink} from '@/site/navigation/navbar/navbar-link';

export async function NavbarCollections() {
    return <CachedNavbarCollections marketCode={await getMarketCode()} />;
}

async function CachedNavbarCollections({marketCode}: {marketCode: string | undefined}) {
    "use cache";
    cacheLife('days');

    const locale = await getRouteLocale();
    cacheTag(`navbar-collections-${locale}`);
    // A removed Market has the collections of the default one until the list of Markets is read again
    cacheTag('markets');

    const collections = await getTopCollections(locale, marketCode);

    return (
        <NavigationMenu>
            <NavigationMenuList>
                {collections.map((collection) => (
                    <NavigationMenuItem key={collection.slug}>
                        <NavbarLink href={`/collection/${collection.slug}`}>
                            {collection.name}
                        </NavbarLink>
                    </NavigationMenuItem>
                ))}
            </NavigationMenuList>
        </NavigationMenu>
    );
}
