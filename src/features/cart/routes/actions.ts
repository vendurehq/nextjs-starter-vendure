'use server';

import {mutate} from '@/platform/vendure/api';
import {RemoveFromCartMutation, AdjustCartItemMutation, ApplyPromotionCodeMutation, RemovePromotionCodeMutation} from '@/features/cart/graphql';
import {updateTag} from 'next/cache';

export async function removeFromCart(lineId: string) {
    await mutate(RemoveFromCartMutation, {lineId}, {useAuthToken: true});
    updateTag('cart');
}

export async function adjustQuantity(
    lineId: string,
    _previousState: {error?: string},
    formData: FormData,
): Promise<{error?: string}> {
    const quantity = Number(formData.get('quantity'));
    if (!Number.isInteger(quantity) || quantity < 1) return {};

    const {data} = await mutate(AdjustCartItemMutation, {lineId, quantity}, {useAuthToken: true});
    updateTag('cart');
    return data.adjustOrderLine.__typename === 'Order' ? {} : {error: data.adjustOrderLine.message};
}

export async function applyPromotionCode(formData: FormData) {
    const code = formData.get('code') as string;
    if (!code) return;

    await mutate(ApplyPromotionCodeMutation, {couponCode: code}, {useAuthToken: true});
    updateTag('cart');
}

export async function removePromotionCode(
    _previousState: {error?: string},
    formData: FormData,
): Promise<{error?: string}> {
    const code = formData.get('code') as string;
    if (!code) return {};

    const {data} = await mutate(RemovePromotionCodeMutation, {couponCode: code}, {useAuthToken: true});
    if (data.removeCouponCode.__typename !== 'Order') {
        return {error: data.removeCouponCode.message};
    }
    updateTag('cart');
    return {};
}
