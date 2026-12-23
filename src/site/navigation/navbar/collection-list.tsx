'use client';

import {useLayoutEffect, useRef, useState} from 'react';
import {useTranslations} from 'next-intl';
import {ChevronDown} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {NavigationMenuItem, NavigationMenuList} from '@/components/ui/navigation-menu';
import {Link} from '@/platform/i18n/navigation';
import {fitItems} from '@/site/navigation/navbar/fit-items';
import {NavbarLink} from '@/site/navigation/navbar/navbar-link';

/** The collections which have room, and a "More" menu with the others. */
export function CollectionList({collections}: {collections: Array<{name: string; slug: string}>}) {
    const t = useTranslations('Navigation');
    const list = useRef<HTMLUListElement>(null);
    // The server does not know the widths, so it renders all of them and no menu
    const [fitting, setFitting] = useState(collections.length);

    useLayoutEffect(() => fitItems(list.current!, setFitting), [collections]);

    return (
        <NavigationMenuList ref={list} className="h-11 flex-wrap content-start justify-start gap-y-4 overflow-clip p-1">
            {collections.map((collection) => (
                <NavigationMenuItem key={collection.slug}>
                    <NavbarLink href={`/collection/${collection.slug}`}>
                        {collection.name}
                    </NavbarLink>
                </NavigationMenuItem>
            ))}
            <NavigationMenuItem hidden>
                <DropdownMenu>
                    <DropdownMenuTrigger render={<Button variant="ghost" className="px-2.5 2xl:px-4" />}>
                        {t('more')}
                        <ChevronDown aria-hidden="true" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        className="w-auto max-w-80"
                        // The list around the menu moves its own focus with these keys
                        onKeyDown={(event) => {
                            if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') event.stopPropagation();
                        }}
                    >
                        {collections.slice(fitting).map((collection) => (
                            <DropdownMenuItem
                                key={collection.slug}
                                render={<Link href={`/collection/${collection.slug}`} />}
                            >
                                {collection.name}
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuContent>
                </DropdownMenu>
            </NavigationMenuItem>
        </NavigationMenuList>
    );
}
