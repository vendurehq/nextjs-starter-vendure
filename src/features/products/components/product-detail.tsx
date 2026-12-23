'use client';

import {type ComponentProps, useState} from 'react';
import {ProductImageCarousel} from '@/features/products/components/product-image-carousel';
import {ProductInfo} from '@/features/products/components/product-info';
import {getGalleryImages, getSelectedImageId} from '@/features/products/product-images';

type ProductOfInfo = ComponentProps<typeof ProductInfo>['product'];
type Image = ComponentProps<typeof ProductImageCarousel>['images'][number];

interface ProductDetailProps {
    product: ProductOfInfo & {
        assets: Image[];
        variants: Array<ProductOfInfo['variants'][number] & {featuredAsset: Image | null; assets: Image[]}>;
    };
    searchParams: { [key: string]: string | string[] | undefined };
}

/** The images and the options of a product. The images follow the selected options. */
export function ProductDetail({product, searchParams}: ProductDetailProps) {
    // Initialize selected options from URL
    const [selectedOptions, setSelectedOptions] = useState<Record<string, string>>(() => {
        const initialOptions: Record<string, string> = {};

        // Load from URL search params
        product.optionGroups.forEach((group) => {
            const paramValue = searchParams[group.code];
            if (typeof paramValue === 'string') {
                // Find the option by code
                const option = group.options.find((opt) => opt.code === paramValue);
                if (option) {
                    initialOptions[group.id] = option.id;
                }
            }
        });

        return initialOptions;
    });

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12">
            {/* Left Column: Image Carousel */}
            <div className="lg:sticky lg:top-20 lg:self-start">
                <ProductImageCarousel
                    productName={product.name}
                    images={getGalleryImages(product)}
                    selectedImageId={getSelectedImageId(product.variants, Object.values(selectedOptions))}
                />
            </div>

            {/* Right Column: Product Info */}
            <div>
                <ProductInfo
                    product={product}
                    selectedOptions={selectedOptions}
                    onSelectedOptionsChange={setSelectedOptions}
                />
            </div>
        </div>
    );
}
