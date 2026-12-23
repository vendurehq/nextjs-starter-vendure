import {ProductCarousel} from "@/features/products/components/product-carousel";
import {getRouteLocale} from "@/platform/i18n/server";
import {cacheLife, cacheTag} from "next/cache";
import {query} from "@/platform/vendure/api";
import {getMarketCode} from '@/platform/vendure/market';
import {getTopCollections} from '@/features/collections/data';
import {GetCollectionProductsQuery} from '@/features/collections/graphql';
import { Link } from '@/platform/i18n/navigation';
import {ArrowRight} from "lucide-react";
import {getTranslations} from 'next-intl/server';
import {preconnect} from 'react-dom';
import {readFragment} from '@/platform/vendure/graphql';
import {ProductCardFragment} from '@/features/products/graphql';

function getAssetOrigin(preview?: string) {
    if (!preview) return undefined;

    try {
        return new URL(preview).origin;
    } catch {
        return undefined;
    }
}

/** The products of the first top-level collection. To feature another one, set its slug here. */
async function getFeaturedCollectionProducts(marketCode: string | undefined) {
    'use cache'
    cacheLife('days')

    const locale = await getRouteLocale();
    cacheTag(`featured-${locale}`);
    cacheTag('products');

    // While a server is being set up, its collections and search index may still be empty.
    // The shorter lifetime of an empty result wins over 'days'.
    const [collection] = await getTopCollections(locale, marketCode);
    if (!collection) {
        cacheLife('minutes');
        return [];
    }

    const result = await query(GetCollectionProductsQuery, {
        slug: collection.slug,
        input: {
            collectionSlug: collection.slug,
            take: 12,
            skip: 0,
            groupByProduct: true
        }
    }, {languageCode: locale, marketCode});

    const products = result.data.search.items;
    if (!products.length) cacheLife('minutes');
    return products;
}


export async function FeaturedProducts() {
    const locale = await getRouteLocale();
    const t = await getTranslations({locale, namespace: 'Product'});
    const products = await getFeaturedCollectionProducts(await getMarketCode());
    if (!products.length) return null;

    const firstProduct = products[0]
        ? readFragment(ProductCardFragment, products[0])
        : undefined;
    const assetOrigin = getAssetOrigin(firstProduct?.productAsset?.preview);

    if (assetOrigin) {
        preconnect(assetOrigin);
    }

    return (
        <div>
            <ProductCarousel
                title={t('featuredProducts')}
                products={products}
                preloadFirstProduct
            />
            <div className="container mx-auto px-4 -mt-6 mb-8">
                <div className="flex justify-center">
                    <Link
                        href="/search"
                        className="group inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline underline-offset-4 transition-colors"
                    >
                        {t('viewAllProducts')}
                        <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                    </Link>
                </div>
            </div>
        </div>
    )
}
