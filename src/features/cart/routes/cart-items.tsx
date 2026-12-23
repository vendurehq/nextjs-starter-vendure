import Image from 'next/image';
import { Link } from '@/platform/i18n/navigation';
import {Button} from '@/components/ui/button';
import {X} from 'lucide-react';
import {Price} from '@/features/pricing/price';
import {removeFromCart} from './actions';
import {QuantityForm} from './quantity-form';
import {getTranslations} from 'next-intl/server';
import {getVariantImage} from '@/features/products/product-images';

type ActiveOrder = {
    id: string;
    currencyCode: string;
    lines: Array<{
        id: string;
        quantity: number;
        unitPriceWithTax: number;
        linePriceWithTax: number;
        notPurchasableReason?: 'UNAVAILABLE' | 'PRICE_ON_REQUEST' | 'OUT_OF_STOCK' | null;
        productVariant: {
            id: string;
            name: string;
            sku: string;
            featuredAsset?: {
                preview: string;
            } | null;
            product: {
                name: string;
                slug: string;
                featuredAsset?: {
                    preview: string;
                } | null;
            };
        };
    }>;
};

export async function CartItems({activeOrder}: { activeOrder: ActiveOrder | null }) {
    const t = await getTranslations('Cart');
    if (!activeOrder || activeOrder.lines.length === 0) {
        return (
            <div className="container mx-auto px-4 py-16">
                <div className="text-center">
                    <h1 className="text-3xl font-bold mb-4">{t('empty')}</h1>
                    <p className="text-muted-foreground mb-8">
                        {t('emptyMessage')}
                    </p>
                    <Button render={<Link href="/" />} nativeButton={false}>{t('continueShopping')}</Button>
                </div>
            </div>
        );
    }

    return (
        <div className="lg:col-span-2 divide-y divide-border">
            {activeOrder.lines.map((line) => {
                const image = getVariantImage(line.productVariant);
                return (
                    <div
                        key={line.id}
                        className="flex flex-col sm:flex-row gap-4 p-4 first:rounded-t-xl last:rounded-b-xl border-x first:border-t last:border-b bg-card transition-colors duration-200 hover:bg-muted/30"
                    >
                        {image && (
                            <Link
                                href={`/product/${line.productVariant.product.slug}`}
                                className="flex-shrink-0"
                            >
                                <Image
                                    src={image.preview}
                                    alt={line.productVariant.name}
                                    width={120}
                                    height={120}
                                    className="rounded-xl object-cover w-full sm:w-[120px] h-[120px]"
                                />
                            </Link>
                        )}

                        <div className="flex-grow min-w-0">
                            <Link
                                href={`/product/${line.productVariant.product.slug}`}
                                className="font-semibold hover:underline block"
                            >
                                {line.productVariant.product.name}
                            </Link>
                            {line.productVariant.name !== line.productVariant.product.name && (
                                <p className="text-sm text-muted-foreground mt-1">
                                    {line.productVariant.name}
                                </p>
                            )}
                            <p className="text-sm text-muted-foreground mt-1">
                                {t('sku', {sku: line.productVariant.sku})}
                            </p>
                            {line.notPurchasableReason && (
                                <p className="text-sm font-medium text-destructive mt-1">
                                    {t(`notPurchasable.${line.notPurchasableReason}`)}
                                </p>
                            )}
                            <p className="text-sm text-muted-foreground mt-2 sm:hidden">
                                <Price value={line.unitPriceWithTax} currencyCode={activeOrder.currencyCode}/> {t('each')}
                            </p>

                            <div className="flex items-center gap-3 mt-4">
                                <QuantityForm lineId={line.id} quantity={line.quantity}/>

                                <form
                                    action={async () => {
                                        'use server';
                                        await removeFromCart(line.id);
                                    }}
                                >
                                    <Button
                                        type="submit"
                                        variant="ghost"
                                        size="icon"
                                        className="h-9 w-9 rounded-full text-destructive hover:text-destructive hover:bg-destructive/10 transition-colors duration-200"
                                    >
                                        <X className="h-5 w-5"/>
                                    </Button>
                                </form>

                                <div className="sm:hidden ml-auto">
                                    <p className="font-semibold text-lg">
                                        <Price value={line.linePriceWithTax}
                                               currencyCode={activeOrder.currencyCode}/>
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="hidden sm:block text-right flex-shrink-0">
                            <p className="font-semibold text-lg">
                                <Price value={line.linePriceWithTax} currencyCode={activeOrder.currencyCode}/>
                            </p>
                            <p className="text-sm text-muted-foreground mt-1">
                                <Price value={line.unitPriceWithTax} currencyCode={activeOrder.currencyCode}/> {t('each')}
                            </p>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
