import {TransitionOrderToStateMutation} from '@/features/checkout/graphql';
import {mutate, query} from '@/platform/vendure/api';
import {getAuthToken} from '@/platform/vendure/auth-token';
import {GetCartToMoveQuery, SetOrderMarketMutation, UnsetOrderShippingAddressMutation} from './graphql';

export type MoveCartResult =
    | {status: 'moved'; hasItems: boolean; addressRemoved: boolean}
    /** Nothing changed. The Market does not sell these items of the cart. */
    | {status: 'unavailable'; items: string[]}
    /** Nothing changed, for the reason in the message of the server. */
    | {status: 'refused'; message: string};

/**
 * Moves the cart to a Market, with the prices of that Market.
 *
 * A cart with items keeps its Market, prices and currency, whichever Market later requests name. So the storefront
 * has to move it when the customer chooses another Market.
 */
export async function moveCart(marketCode: string, removeUnavailable = false): Promise<MoveCartResult> {
    const noCart: MoveCartResult = {status: 'moved', hasItems: false, addressRemoved: false};
    if (!(await getAuthToken())) return noCart;

    const {data} = await query(GetCartToMoveQuery, undefined, {useAuthToken: true});
    const cart = data.activeOrder;
    if (!cart) return noCart;

    // The price of a cart is fixed while it waits for the payment
    if (cart.state === 'ArrangingPayment') {
        await mutate(TransitionOrderToStateMutation, {state: 'AddingItems'}, {useAuthToken: true});
    }

    const move = async () => {
        const variables = {marketCode, removeUnpurchasable: removeUnavailable};
        return (await mutate(SetOrderMarketMutation, variables, {useAuthToken: true})).data.setOrderMarket;
    };
    let result = await move();
    let addressRemoved = false;
    if (result.__typename === 'ShippingCountryNotInMarketError') {
        await mutate(UnsetOrderShippingAddressMutation, undefined, {useAuthToken: true});
        addressRemoved = true;
        result = await move();
    }

    if (result.__typename === 'Order') {
        return {status: 'moved', hasItems: result.totalQuantity > 0, addressRemoved};
    }
    if (result.__typename === 'OrderLinesNotPurchasableError') {
        const unavailableIds = new Set(result.lines.map(line => line.orderLineId));
        return {
            status: 'unavailable',
            items: cart.lines.filter(line => unavailableIds.has(line.id)).map(line => line.productVariant.name),
        };
    }
    return {status: 'refused', message: result.message};
}
