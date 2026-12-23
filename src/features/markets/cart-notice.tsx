'use client';

import {useCallback, useEffect} from 'react';
import {useTranslations} from 'next-intl';
import {toast} from 'sonner';
import {usePathname} from '@/platform/i18n/navigation';
import {CART_NOTICE_COOKIE} from './cart-notice-cookie';

/** Each is a message which tells the customer what happened to the cart. */
const cartNotices = ['cartMoved', 'addressRemoved', 'reopened'] as const;
export type CartNotice = (typeof cartNotices)[number];

export function useCartNoticeText() {
    const t = useTranslations('Markets');
    return useCallback(
        (notices: CartNotice[], market: string) => notices.map(notice => t(notice, {market})).join(' '),
        [t],
    );
}

/** Shows what sign-in did to the cart. Sign-in redirects, so it leaves the notice in a cookie. */
export function useShowCartNotice() {
    const getText = useCartNoticeText();
    return useCallback(() => {
        const cookie = document.cookie.split('; ').find(entry => entry.startsWith(`${CART_NOTICE_COOKIE}=`));
        if (!cookie) return;
        document.cookie = `${CART_NOTICE_COOKIE}=; path=/; max-age=0`;
        try {
            const {market, notices} = JSON.parse(decodeURIComponent(cookie.slice(CART_NOTICE_COOKIE.length + 1)));
            const text = getText(cartNotices.filter(notice => notices.includes(notice)), String(market));
            if (text) toast.success(text, {duration: 10_000});
        } catch {
            // Not a cookie of this storefront
        }
    }, [getText]);
}

/** Shows the notice after the redirect of a sign-in. */
export function CartNoticeToast() {
    const showCartNotice = useShowCartNotice();
    const pathname = usePathname();
    useEffect(showCartNotice, [showCartNotice, pathname]);
    return null;
}
