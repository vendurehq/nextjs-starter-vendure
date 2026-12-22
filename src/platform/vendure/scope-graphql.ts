import {graphql} from './graphql';

export const GetActiveScopeQuery = graphql(`
    query GetActiveScope {
        activeScope {
            store {
                id
                code
                defaultLanguageCode
            }
            market {
                id
                code
                currencyCode
                defaultLanguageCode
                availableLanguageCodes
            }
            salesChannel {
                id
                code
            }
        }
    }
`);
