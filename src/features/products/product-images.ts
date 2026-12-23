interface Image {
    id: string;
    preview: string;
}

interface VariantWithImages<TImage extends Image> {
    featuredAsset: TImage | null;
    assets: TImage[];
}

/** The images of the product, followed by those of its variants. Each image appears once. */
export function getGalleryImages<TImage extends Image>(product: {
    assets: TImage[];
    variants: Array<VariantWithImages<TImage>>;
}): TImage[] {
    const images = [
        ...product.assets,
        ...product.variants.flatMap(({featuredAsset, assets}) => (featuredAsset ? [featuredAsset, ...assets] : assets)),
    ];
    return [...new Map(images.map(image => [image.id, image])).values()];
}

/**
 * The ID of the featured image which all variants with the selected options share. So a color shows its image before the
 * customer chooses a size. Undefined if the variants have different images, or one of them has none.
 */
export function getSelectedImageId(
    variants: Array<{featuredAsset: {id: string} | null; options: Array<{id: string}>}>,
    selectedOptionIds: string[],
): string | undefined {
    // Nothing is chosen yet
    if (variants.length > 1 && selectedOptionIds.length === 0) return undefined;

    const matches = variants.filter(({options}) =>
        selectedOptionIds.every(selectedId => options.some(({id}) => id === selectedId)),
    );
    const imageId = matches[0]?.featuredAsset?.id;
    return matches.every(({featuredAsset}) => featuredAsset?.id === imageId) ? imageId : undefined;
}

/** The image of a variant in the cart or an order. A variant without one has the image of its product. */
export function getVariantImage<TImage>(variant: {
    featuredAsset?: TImage | null;
    product: {featuredAsset?: TImage | null};
}): TImage | null {
    return variant.featuredAsset ?? variant.product.featuredAsset ?? null;
}
