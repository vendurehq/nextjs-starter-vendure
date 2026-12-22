import type {TadaDocumentNode} from 'gql.tada';
import {getAuthToken} from './auth-token';
import {getMarketCode} from './market';
import {request, type RequestOptions} from './request';

interface VendureRequestOptions extends RequestOptions {
    /** Sends the customer's session, in the Market the customer has chosen. */
    useAuthToken?: boolean;
}

/**
 * Execute a GraphQL query against the Vendure API.
 *
 * With `useAuthToken`, the request is in the Market the customer has chosen. Other requests, and all
 * those in a `'use cache'` function, must pass `marketCode`: it is then part of the cache key.
 */
export async function query<TResult, TVariables>(
    document: TadaDocumentNode<TResult, TVariables>,
    ...[variables, options]: TVariables extends Record<string, never>
        ? [variables?: TVariables, options?: VendureRequestOptions]
        : [variables: TVariables, options?: VendureRequestOptions]
): Promise<{ data: TResult; token?: string }> {
    const {useAuthToken, ...requestOptions} = options || {};

    if (useAuthToken) {
        requestOptions.token ||= await getAuthToken();
        requestOptions.marketCode ??= await getMarketCode();
    }

    return request(document, variables, requestOptions);
}

/**
 * Execute a GraphQL mutation against the Vendure API
 */
export async function mutate<TResult, TVariables>(
    document: TadaDocumentNode<TResult, TVariables>,
    ...[variables, options]: TVariables extends Record<string, never>
        ? [variables?: TVariables, options?: VendureRequestOptions]
        : [variables: TVariables, options?: VendureRequestOptions]
): Promise<{ data: TResult; token?: string }> {
    // Mutations use the same underlying implementation as queries in GraphQL
    // @ts-expect-error - Complex conditional type inference, runtime behavior is correct
    return query(document, variables, options);
}
