import {cacheLife, cacheTag} from 'next/cache';
import {query} from './api';
import {GetActiveScopeQuery} from './scope-graphql';

/**
 * Get the Store, Market and SalesChannel of the storefront's requests. The Market decides the currency.
 * All lookups go through here, so that selecting a Market can be added in one place.
 *
 * The scope rarely changes, so it is cached for hours. It is language-independent. Revalidate the
 * `channel` tag to refresh it sooner.
 */
export async function getActiveScope() {
    'use cache';
    cacheLife('hours');
    cacheTag('channel');

    const result = await query(GetActiveScopeQuery);
    return result.data.activeScope;
}
