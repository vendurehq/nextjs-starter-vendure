import {graphql} from '@/platform/vendure/graphql';

export const GetCartToMoveQuery = graphql(`
    query GetCartToMove {
        activeOrder {
            id
            state
            lines {
                id
                productVariant {
                    id
                    name
                }
            }
        }
    }
`);

export const SetOrderMarketMutation = graphql(`
    mutation SetOrderMarket($marketCode: String!, $removeUnpurchasable: Boolean) {
        setOrderMarket(marketCode: $marketCode, removeUnpurchasable: $removeUnpurchasable) {
            __typename
            ... on Order {
                id
                totalQuantity
            }
            ... on OrderLinesNotPurchasableError {
                errorCode
                message
                lines {
                    orderLineId
                }
            }
            ... on ErrorResult {
                errorCode
                message
            }
        }
    }
`);

export const UnsetOrderShippingAddressMutation = graphql(`
    mutation UnsetOrderShippingAddress {
        unsetOrderShippingAddress {
            __typename
            ... on ErrorResult {
                errorCode
                message
            }
        }
    }
`);
