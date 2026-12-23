import type {Market} from '@/platform/vendure/market';

/**
 * The name of a Market for customers. The Shop API only gives its code, so a Market with one country is named after the
 * country, and another one after its code. Markets which share their only country also have the name of their code. Change this function to use
 * your own names.
 */
export function getMarketName(market: Market, markets: Market[], locale: string): string {
    const {code, countryCodes: [country]} = market;
    const sameCountry = markets.filter(({countryCodes}) => countryCodes.length === 1 && countryCodes[0] === country);
    if (market.countryCodes.length === 1 && sameCountry.length === 1) {
        try {
            return new Intl.DisplayNames(locale, {type: 'region'}).of(country) ?? code;
        } catch {
            // Not an ISO country code
        }
    }
    return code.toUpperCase();
}
