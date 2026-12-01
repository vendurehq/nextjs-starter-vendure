'use client'

import {ComponentProps, useTransition} from "react";
import {logoutAction} from '@/features/authentication/logout';
import {useRouter} from '@/platform/i18n/navigation';
import {useTranslations} from 'next-intl';
import {User} from 'lucide-react';

interface LoginButtonProps extends ComponentProps<'button'> {
    isLoggedIn: boolean;
    compactOnMobile?: boolean;
}

export function LoginButton({isLoggedIn, compactOnMobile = false, ...props}: LoginButtonProps) {
    const t = useTranslations('Navigation');
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    return (
        <button {...props} aria-disabled={isPending}
                onClick={() => {
                    if (isLoggedIn) {
                        startTransition(async () => {
                            await logoutAction()
                        })
                    } else {
                        router.push('/sign-in')
                    }
                }}>
            {compactOnMobile && <User className="size-4 sm:hidden" />}
            <span className={compactOnMobile ? 'sr-only sm:not-sr-only' : undefined}>
                {isLoggedIn ? t('signOut') : t('signIn')}
            </span>
        </button>
    )
}
