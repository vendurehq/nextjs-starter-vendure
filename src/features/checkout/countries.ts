import {cacheLife, cacheTag} from 'next/cache';
import {query} from '@/platform/vendure/api';
import {GetAvailableCountriesQuery} from './graphql';

/** The countries of every Market. */
export async function getAvailableCountriesCached(locale: string) {
    'use cache';
    cacheLife('max');
    cacheTag(`countries-${locale}`);

    const result = await query(GetAvailableCountriesQuery, undefined, {languageCode: locale});
    return result.data.availableCountries || [];
}

/** Keeps the countries that the Market sells to. A Market without countries sells to all of them. */
export function filterMarketCountries<T extends {code: string}>(
    countries: T[],
    market: {countries: Array<{code: string}>} | null,
): T[] {
    if (!market?.countries.length) return countries;
    const codes = new Set(market.countries.map(country => country.code));
    return countries.filter(country => codes.has(country.code));
}
