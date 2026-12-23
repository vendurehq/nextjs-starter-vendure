'use client';

import {useTranslations} from 'next-intl';
import {Alert, AlertDescription} from '@/components/ui/alert';
import {Button} from '@/components/ui/button';
import {useSwitchMarket, type MarketOption} from './use-switch-market';

export function MoveCartNotice({market}: {market: MarketOption}) {
    const t = useTranslations('Markets');
    const {switchTo, isPending, dialog} = useSwitchMarket();

    return (
        <Alert className="mb-6">
            <AlertDescription className="flex flex-wrap items-center justify-between gap-3">
                <span>{t('cartInOtherMarket')}</span>
                <Button size="sm" variant="outline" disabled={isPending} onClick={() => switchTo(market)}>
                    {t('moveCart', {market: `${market.name} (${market.currencyCode})`})}
                </Button>
            </AlertDescription>
            {dialog}
        </Alert>
    );
}
