'use client';

import {useActionState} from 'react';
import {useTranslations} from 'next-intl';
import {Button} from '@/components/ui/button';
import {removePromotionCode} from './actions';

export function RemovePromotionCodeForm({code}: { code: string }) {
    const t = useTranslations('Cart');
    const [state, formAction, isPending] = useActionState(removePromotionCode, {});

    return (
        <form action={formAction} className="flex flex-col items-end gap-1">
            <input type="hidden" name="code" value={code}/>
            <Button
                type="submit"
                variant="ghost"
                size="sm"
                disabled={isPending}
                className="h-8 text-destructive hover:text-destructive hover:bg-destructive/10"
            >
                {t('remove')}
            </Button>
            {state.error && <p role="alert" className="text-xs text-destructive">{state.error}</p>}
        </form>
    );
}
