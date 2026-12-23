import {cacheLife, cacheTag} from 'next/cache';
import {query} from '@/platform/vendure/api';
import {GetTopCollectionsQuery} from './graphql';

export async function getTopCollections(locale: string, marketCode: string | undefined) {
    'use cache';
    cacheLife('days');
    cacheTag(`collections-${locale}`);

    const result = await query(GetTopCollectionsQuery, undefined, {languageCode: locale, marketCode});
    const collections = result.data.collections.items;
    // A server which is still being set up has none yet. The shorter lifetime wins over 'days'.
    if (!collections.length) cacheLife('minutes');
    return collections;
}
