'use server';

import {mutate} from '@/platform/vendure/api';
import {VerifyCustomerAccountMutation} from '@/features/authentication/graphql';
import {completeSignIn} from '@/features/authentication/complete-sign-in';
import {getTranslations} from 'next-intl/server';

export async function verifyAccountAction(token: string, password?: string) {
    const t = await getTranslations('Errors');

    if (!token) {
        return {error: t('verificationTokenRequired')};
    }

    try {
        const result = await mutate(VerifyCustomerAccountMutation, {
            token,
            password: password || undefined,
        }, {useAuthToken: true});

        const verifyResult = result.data.verifyCustomerAccount;

        if (verifyResult.__typename !== 'CurrentUser') {
            return {error: verifyResult.message};
        }

        await completeSignIn(result.token);

        return {success: true};
    } catch {
        return {error: t('unexpectedError')};
    }
}
