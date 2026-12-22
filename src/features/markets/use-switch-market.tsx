'use client';

import {useState, useTransition} from 'react';
import {useTranslations} from 'next-intl';
import {toast} from 'sonner';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {usePathname, useRouter} from '@/platform/i18n/navigation';
import {switchMarket} from './actions';

export interface MarketOption {
    code: string;
    name: string;
    currencyCode: string;
}

/** Switches the Market and tells the customer what happens to the cart. Render `dialog` next to the control. */
export function useSwitchMarket() {
    const t = useTranslations('Markets');
    const router = useRouter();
    const pathname = usePathname();
    const [isPending, startTransition] = useTransition();
    const [market, setMarket] = useState<MarketOption>();
    const [unavailableItems, setUnavailableItems] = useState<string[]>([]);
    const [isDialogOpen, setIsDialogOpen] = useState(false);

    const switchTo = (target: MarketOption, removeUnavailable = false) => startTransition(async () => {
        const result = await switchMarket(target.code, removeUnavailable);
        if (result.status === 'unavailable') {
            setMarket(target);
            setUnavailableItems(result.items);
            setIsDialogOpen(true);
            return;
        }
        setIsDialogOpen(false);
        if (result.status === 'refused') {
            toast.error(result.message);
            return;
        }
        const message = result.addressRemoved ? 'changedCartAddress' : result.hasItems ? 'changedCart' : 'changed';
        toast.success(t(message, {market: target.name}));
        // The steps of the checkout were filled in for the other Market
        if (pathname.startsWith('/checkout')) router.push('/cart');
    });

    const dialog = (
        <AlertDialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>{t('unavailableTitle', {market: market?.name ?? ''})}</AlertDialogTitle>
                    <AlertDialogDescription>{t('unavailableDescription')}</AlertDialogDescription>
                </AlertDialogHeader>
                <ul className="list-disc pl-5 text-sm">
                    {unavailableItems.map((item, index) => <li key={index}>{item}</li>)}
                </ul>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={isPending}>{t('stay')}</AlertDialogCancel>
                    <AlertDialogAction disabled={isPending} onClick={() => market && switchTo(market, true)}>
                        {t('removeAndSwitch')}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );

    return {switchTo, isPending, dialog};
}
