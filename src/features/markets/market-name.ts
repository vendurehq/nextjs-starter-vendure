import type {Market} from '@/platform/vendure/market';

/**
 * The name of a Market for customers. The Shop API only gives its code, so a Market with one country is named after the
 * country, and another one after its code. Change this function to use your own names.
 */
export function getMarketName({code, countryCodes}: Market, locale: string): string {
    if (countryCodes.length === 1) {
        try {
            return new Intl.DisplayNames(locale, {type: 'region'}).of(countryCodes[0]) ?? code;
        } catch {
            // Not an ISO country code
        }
    }
    return code.toUpperCase();
}
