import type {TadaDocumentNode} from 'gql.tada';
import {print} from 'graphql';
import {cacheLife} from 'next/cache';

const VENDURE_API_URL = process.env.VENDURE_SHOP_API_URL || process.env.NEXT_PUBLIC_VENDURE_SHOP_API_URL;
const VENDURE_SALES_CHANNEL_TOKEN = process.env.VENDURE_SALES_CHANNEL_TOKEN || process.env.NEXT_PUBLIC_VENDURE_SALES_CHANNEL_TOKEN;
const VENDURE_AUTH_TOKEN_HEADER = process.env.VENDURE_AUTH_TOKEN_HEADER || 'vendure-auth-token';
const VENDURE_SALES_CHANNEL_TOKEN_HEADER = process.env.VENDURE_SALES_CHANNEL_TOKEN_HEADER || 'vendure-sales-channel-token';
const VENDURE_MARKET_HEADER = process.env.VENDURE_MARKET_HEADER || 'vendure-market';

if (!VENDURE_API_URL) {
    throw new Error('VENDURE_SHOP_API_URL or NEXT_PUBLIC_VENDURE_SHOP_API_URL environment variable is not set');
}

export interface RequestOptions {
    token?: string;
    salesChannelToken?: string;
    /** The code of the Market whose prices, currency and countries apply. Without it, the default Market of the SalesChannel. */
    marketCode?: string;
    languageCode?: string;
    fetch?: RequestInit;
    tags?: string[];
}

interface VendureResponse<T> {
    data?: T;
    errors?: Array<{ message: string; extensions?: { vendureCode?: string } }>;
}

/** An error of the Shop API. `code` is stable, such as `core.market-code-not-found`. */
export class VendureError extends Error {
    constructor(message: string, readonly code?: string) {
        super(message);
        this.name = 'VendureError';
    }
}

/**
 * Extract the Vendure auth token from response headers
 */
function extractAuthToken(headers: Headers): string | null {
    return headers.get(VENDURE_AUTH_TOKEN_HEADER);
}


/**
 * A result of the default Market must not stay in the cache under the code of another one, which may come back.
 */
function expireCachedResultSoon() {
    try {
        cacheLife({stale: 0, revalidate: 1, expire: 2});
    } catch {
        // Not in a cached function
    }
}

/**
 * Send a GraphQL operation to the Shop API. Use `query()` and `mutate()` of `./api` instead,
 * which know the customer's session and Market.
 */
export async function request<TResult, TVariables>(
    document: TadaDocumentNode<TResult, TVariables>,
    variables: TVariables | undefined,
    options: RequestOptions = {},
): Promise<{ data: TResult; token?: string }> {
    const {token, salesChannelToken, marketCode, languageCode, fetch: fetchOptions, tags} = options;

    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        ...(fetchOptions?.headers as Record<string, string>),
    };

    if (token) {
        headers['Authorization'] = `Bearer ${token}`;
    }

    // Without a token, a server with one SalesChannel uses it. An unknown token always fails.
    const channelToken = salesChannelToken || VENDURE_SALES_CHANNEL_TOKEN;
    if (channelToken) {
        headers[VENDURE_SALES_CHANNEL_TOKEN_HEADER] = channelToken;
    }

    if (marketCode) {
        headers[VENDURE_MARKET_HEADER] = marketCode;
    }

    const url = new URL(VENDURE_API_URL!);
    if (languageCode) {
        url.searchParams.set('languageCode', languageCode);
    }

    const response = await fetch(url.toString(), {
        ...fetchOptions,
        method: 'POST',
        headers,
        body: JSON.stringify({
            query: print(document),
            variables: variables || {},
        }),
        ...(tags && {next: {tags}}),
    });

    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }

    const result: VendureResponse<TResult> = await response.json();

    if (result.errors) {
        const code = result.errors[0]?.extensions?.vendureCode;
        // The Market was removed since the storefront read the list of Markets. The server looks it up
        // before it runs the operation, so repeating a mutation is safe.
        if (marketCode && code === 'core.market-code-not-found') {
            expireCachedResultSoon();
            return request(document, variables, {...options, marketCode: undefined});
        }
        throw new VendureError(result.errors.map(e => e.message).join(', '), code);
    }

    if (!result.data) {
        throw new Error('No data returned from Vendure API');
    }

    const newToken = extractAuthToken(response.headers);

    return {
        data: result.data,
        ...(newToken && {token: newToken}),
    };
}
