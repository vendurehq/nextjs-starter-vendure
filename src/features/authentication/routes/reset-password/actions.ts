'use server';

import {mutate} from '@/platform/vendure/api';
import {ResetPasswordMutation} from '@/features/authentication/graphql';
import {completeSignIn} from '@/features/authentication/complete-sign-in';
import {redirect} from '@/platform/i18n/navigation';
import {getLocale, getTranslations} from 'next-intl/server';

export async function resetPasswordAction(prevState: { error?: string } | undefined, formData: FormData) {
    const t = await getTranslations('Errors');
    const token = formData.get('token') as string;
    const password = formData.get('password') as string;
    const confirmPassword = formData.get('confirmPassword') as string;

    if (!token || !password || !confirmPassword) {
        return {error: t('fieldsRequired')};
    }

    if (password !== confirmPassword) {
        return {error: t('passwordsMismatch')};
    }


    const result = await mutate(ResetPasswordMutation, {
        token,
        password,
    }, {useAuthToken: true});

    const resetResult = result.data.resetPassword;

    if (resetResult.__typename !== 'CurrentUser') {
        return {error: resetResult.message};
    }

    await completeSignIn(result.token);

    const locale = await getLocale();
    redirect({href: '/', locale});
}
