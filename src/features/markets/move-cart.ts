import {TransitionOrderToStateMutation} from '@/features/checkout/graphql';
import {mutate, query} from '@/platform/vendure/api';
import {getAuthToken} from '@/platform/vendure/auth-token';
import type {CartNotice} from './cart-notice';
import {GetCartToMoveQuery, SetOrderMarketMutation, UnsetOrderShippingAddressMutation} from './graphql';

export interface MoveCartResult {
    /**
     * - `unchanged`: there is no cart, or it is in that Market already.
     * - `moved`: the cart has the prices of that Market.
     * - `unavailable`: the cart stays in its Market, because the new one does not sell the `unavailableItems`.
     * - `refused`: the cart stays in its Market, for the reason in `message` if the server gave one.
     */
    status: 'unchanged' | 'moved' | 'unavailable' | 'refused';
    /** What happened to the cart. It can also have changed if it stays in its Market. */
    notices: CartNotice[];
    unavailableItems?: string[];
    message?: string;
}

/** The Market of the cart. Undefined if there is no cart, or it is empty: that one has no prices to keep. */
export async function getCartMarketCode(): Promise<string | undefined> {
    if (!(await getAuthToken())) return undefined;
    const cart = (await query(GetCartToMoveQuery, undefined, {useAuthToken: true})).data.activeOrder;
    return cart?.lines.length ? cart.market?.code : undefined;
}

/**
 * Moves the cart to a Market, with the prices of that Market.
 *
 * A cart with items keeps its Market, prices and currency, whichever Market later requests name. So the storefront
 * has to move it when the customer chooses another Market.
 */
export async function moveCart(marketCode: string, removeUnavailable = false): Promise<MoveCartResult> {
    if (!(await getAuthToken())) return {status: 'unchanged', notices: []};

    const cart = (await query(GetCartToMoveQuery, undefined, {useAuthToken: true})).data.activeOrder;
    if (!cart || cart.market?.code === marketCode) return {status: 'unchanged', notices: []};

    const changes: CartNotice[] = [];
    const move = async () => {
        const variables = {marketCode, removeUnpurchasable: removeUnavailable};
        return (await mutate(SetOrderMarketMutation, variables, {useAuthToken: true})).data.setOrderMarket;
    };
    try {
        // The price of a cart is fixed while it waits for the payment
        if (cart.state === 'ArrangingPayment') {
            const {data} = await mutate(TransitionOrderToStateMutation, {state: 'AddingItems'}, {useAuthToken: true});
            const transition = data.transitionOrderToState;
            if (transition && transition.__typename !== 'Order') {
                return {status: 'refused', notices: changes, message: transition.message};
            }
            changes.push('reopened');
        }

        let result = await move();
        if (result.__typename === 'ShippingCountryNotInMarketError') {
            const {data} = await mutate(UnsetOrderShippingAddressMutation, undefined, {useAuthToken: true});
            if (data.unsetOrderShippingAddress.__typename === 'Order') changes.push('addressRemoved');
            result = await move();
        }

        if (result.__typename === 'Order') {
            const notices = changes.filter(change => change !== 'reopened');
            return {status: 'moved', notices: result.totalQuantity > 0 ? ['cartMoved', ...notices] : notices};
        }
        if (result.__typename === 'OrderLinesNotPurchasableError') {
            const unavailableIds = new Set(result.lines.map(line => line.orderLineId));
            const unavailableLines = cart.lines.filter(line => unavailableIds.has(line.id));
            return {
                status: 'unavailable',
                notices: changes,
                unavailableItems: unavailableLines.map(line => line.productVariant.name),
            };
        }
        const message = result.__typename === 'OrderInterceptorError' ? result.interceptorError : result.message;
        return {status: 'refused', notices: changes, message};
    } catch (error) {
        // The caller must know what has changed until then
        console.error('Could not move the cart', error);
        return {status: 'refused', notices: changes};
    }
}
