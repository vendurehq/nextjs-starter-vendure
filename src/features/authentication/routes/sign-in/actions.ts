'use server';

import {mutate} from '@/platform/vendure/api';
import {LoginMutation} from '@/features/authentication/graphql';
import {moveCart} from '@/features/markets/move-cart';
import {getMarketCode} from '@/platform/vendure/market';
import {setAuthToken} from '@/platform/vendure/auth-token';
import {redirect} from '@/platform/i18n/navigation';
import {revalidatePath} from "next/cache";
import {getLocale, getTranslations} from 'next-intl/server';

export async function loginAction(prevState: { error?: string } | undefined, formData: FormData) {
    const t = await getTranslations('Errors');
    const username = formData.get('username') as string;
    const password = formData.get('password') as string;
    const redirectTo = formData.get('redirectTo') as string | null;

    const result = await mutate(LoginMutation, {
        username,
        password,
    }, { useAuthToken: true });

    const loginResult = result.data.login;

    if (loginResult.__typename !== 'CurrentUser') {
        if (loginResult.__typename === 'NotVerifiedError') {
            return { error: t('verifyEmailFirst') };
        }
        return { error: t('invalidCredentials') };
    }

    // Store the token in a cookie if returned
    if (result.token) {
        await setAuthToken(result.token);
    }

    // The cart of an earlier visit may be in another Market. If it cannot move, the cart page says so.
    const marketCode = await getMarketCode();
    if (marketCode) {
        await moveCart(marketCode).catch(error => console.error('Could not move the cart', error));
    }

    const locale = await getLocale();
    revalidatePath(`/${locale}`, 'layout');

    // Validate redirectTo is a safe internal path
    const safeRedirect = redirectTo?.startsWith('/') && !redirectTo.startsWith('//')
        ? redirectTo
        : '/';

    redirect({href: safeRedirect, locale});
}
