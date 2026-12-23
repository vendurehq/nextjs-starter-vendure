'use client';

import {MapPin} from 'lucide-react';
import {useTranslations} from 'next-intl';
import {Button} from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {cn} from '@/lib/utils';
import {useSwitchMarket, type MarketOption} from './use-switch-market';

interface MarketMenuProps {
    markets: MarketOption[];
    currentCode: string;
    className?: string;
}

export function MarketMenu({markets, currentCode, className}: MarketMenuProps) {
    const t = useTranslations('Markets');
    const {switchTo, isPending, dialog} = useSwitchMarket();
    const label = (market: MarketOption) => `${market.name} (${market.currencyCode})`;
    const current = markets.find(market => market.code === currentCode);

    return (
        <>
            <DropdownMenu>
                <DropdownMenuTrigger
                    disabled={isPending}
                    render={<Button variant="ghost" size="sm" className={cn('gap-1.5', className)} />}
                >
                    <MapPin className="size-4" />
                    <span className="sr-only">{t('choose')}: </span>
                    {/* The header has little room between md and xl */}
                    <span className="max-w-48 truncate md:max-xl:sr-only">{current && label(current)}</span>
                    <span aria-hidden="true" className="hidden md:max-xl:inline">{current?.currencyCode}</span>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end" className="w-auto min-w-(--anchor-width)">
                    <DropdownMenuRadioGroup value={currentCode}>
                        {markets.map(market => (
                            // Choosing the current Market again moves a cart which is still in another one
                            <DropdownMenuRadioItem
                                key={market.code}
                                value={market.code}
                                closeOnClick
                                onClick={() => switchTo(market)}
                            >
                                {label(market)}
                            </DropdownMenuRadioItem>
                        ))}
                    </DropdownMenuRadioGroup>
                </DropdownMenuContent>
            </DropdownMenu>
            {dialog}
        </>
    );
}
