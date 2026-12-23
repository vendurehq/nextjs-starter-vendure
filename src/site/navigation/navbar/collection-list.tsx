'use client';

import {ReactNode} from 'react';
import {NavigationMenuList} from '@/components/ui/navigation-menu';
import {skipWrappedItems} from '@/site/navigation/navbar/skip-wrapped-items';

/** A collection which does not fit moves to a second, hidden row, so none is cut off. */
export function CollectionList({children}: {children: ReactNode}) {
    return (
        <NavigationMenuList ref={skipWrappedItems} className="h-11 flex-wrap content-start justify-start gap-y-4 overflow-clip p-1">
            {children}
        </NavigationMenuList>
    );
}
