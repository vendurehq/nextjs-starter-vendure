import {cacheLife, cacheTag} from 'next/cache';
import {query} from '@/platform/vendure/api';
import {GetMarketCountriesQuery} from './graphql';

/** The countries the Market sells to. */
export async function getMarketCountriesCached(locale: string, marketCode: string | undefined) {
    'use cache';
    cacheLife('max');
    cacheTag(`countries-${locale}`);

    const result = await query(GetMarketCountriesQuery, undefined, {languageCode: locale, marketCode});
    const {availableCountries, activeScope} = result.data;

    // `availableCountries` has those of every Market. A Market without countries sells to all of them.
    const marketCountries = new Set(activeScope.market.countries.map(country => country.code));
    return marketCountries.size
        ? availableCountries.filter(country => marketCountries.has(country.code))
        : availableCountries;
}
