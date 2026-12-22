import {createHash} from 'node:crypto';
import {type DocumentNode, Kind, OperationTypeNode, print} from 'graphql';

/**
 * Sends queries as GET requests carrying only the SHA-256 of the document (automatic persisted
 * queries), so that HTTP caches can store the responses. A full document is only ever sent as POST.
 */

interface GraphQLRequest {
    url: URL;
    query: string;
    variables: Record<string, unknown>;
    init: RequestInit;
}

// Set once a server reports that it has persisted queries disabled.
let persistedQueriesSupported = true;

async function errorCodeOf(response: Response): Promise<unknown> {
    try {
        const body = await response.clone().text();
        // Skip parsing the body a second time when it cannot hold a persisted query error.
        if (!body.includes('PERSISTED_QUERY_')) return undefined;
        const {errors} = JSON.parse(body);
        return errors?.[0]?.extensions?.code;
    } catch {
        return undefined;
    }
}

// Queries for these belong to one visitor's session or order.
const SESSION_QUERY_FIELDS =
    /\b(orderByCode|activeOrder|activeCustomer|eligibleShippingMethods|eligiblePaymentMethods|nextOrderStates)\b/;

/**
 * A request with an auth token is never served from a shared cache, and an order code belongs in a
 * request body rather than a URL.
 */
function isCacheable(query: string, headers: HeadersInit | undefined): boolean {
    return !new Headers(headers).has('authorization') && !SESSION_QUERY_FIELDS.test(query);
}

export async function fetchQuery({url, query, variables, init}: GraphQLRequest): Promise<Response> {
    const post = (body: Record<string, unknown>) =>
        fetch(url.toString(), {...init, method: 'POST', body: JSON.stringify(body)});

    if (!persistedQueriesSupported || !isCacheable(query, init.headers)) {
        return post({query, variables});
    }

    const extensions = {
        persistedQuery: {version: 1, sha256Hash: createHash('sha256').update(query).digest('hex')},
    };
    const getUrl = new URL(url);
    getUrl.searchParams.set('variables', JSON.stringify(variables));
    getUrl.searchParams.set('extensions', JSON.stringify(extensions));

    const headers = new Headers(init.headers);
    // Satisfies Apollo Server's CSRF prevention, which rejects a "simple" GET request.
    headers.set('apollo-require-preflight', 'true');

    const response = await fetch(getUrl.toString(), {...init, method: 'GET', headers});
    const code = await errorCodeOf(response);

    if (code === 'PERSISTED_QUERY_NOT_FOUND') {
        // The server has not seen this document yet. Posting it with its hash registers it.
        return post({query, variables, extensions});
    }
    if (code === 'PERSISTED_QUERY_NOT_SUPPORTED') {
        persistedQueriesSupported = false;
        return post({query, variables});
    }
    // Something between here and the server refuses the GET, for example a URL length limit.
    if (!response.ok && response.status < 500 && response.status !== 429) {
        return post({query, variables});
    }
    return response;
}

interface Operation {
    url: URL;
    document: DocumentNode;
    variables: Record<string, unknown>;
    init: RequestInit;
}

/** Sends a query through fetchQuery and a mutation as a POST. */
export async function sendOperation({url, document, variables, init}: Operation): Promise<Response> {
    const request = {query: print(document), variables};
    const isQuery = document.definitions.some(
        definition => definition.kind === Kind.OPERATION_DEFINITION && definition.operation === OperationTypeNode.QUERY,
    );

    return isQuery
        ? fetchQuery({url, ...request, init})
        : fetch(url.toString(), {...init, method: 'POST', body: JSON.stringify(request)});
}
