'use client';

import { useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {useTranslations} from 'next-intl';

interface ProductImageCarouselProps {
    productName: string;
    images: Array<{
        id: string;
        preview: string;
        source: string;
    }>;
    /** The image of the selected options. The gallery goes to it when it changes. */
    selectedImageId?: string;
}

export function ProductImageCarousel({ productName, images, selectedImageId }: ProductImageCarouselProps) {
    const t = useTranslations('Product');
    const selectedIndex = images.findIndex(({ id }) => id === selectedImageId);
    const [currentIndex, setCurrentIndex] = useState(Math.max(selectedIndex, 0));
    const [previousImageId, setPreviousImageId] = useState(selectedImageId);
    if (selectedImageId !== previousImageId) {
        setPreviousImageId(selectedImageId);
        // Options without an image of their own keep the current one
        if (selectedIndex !== -1) setCurrentIndex(selectedIndex);
    }

    if (!images || images.length === 0) {
        return (
            <div className="aspect-square bg-muted rounded-xl flex items-center justify-center">
                <span className="text-muted-foreground">{t('noImage')}</span>
            </div>
        );
    }

    const goToPrevious = () => {
        setCurrentIndex((prev) => (prev === 0 ? images.length - 1 : prev - 1));
    };

    const goToNext = () => {
        setCurrentIndex((prev) => (prev === images.length - 1 ? 0 : prev + 1));
    };

    return (
        <div className="space-y-4">
            {/* Main Image */}
            <div className="relative aspect-square bg-muted rounded-xl overflow-hidden group cursor-crosshair">
                <Image
                    src={images[currentIndex].source}
                    alt={t('image', { name: productName, number: currentIndex + 1 })}
                    fill
                    className="object-cover hover:scale-105 transition-transform duration-500"
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    priority
                />

                {/* Navigation Arrows */}
                {images.length > 1 && (
                    <>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="absolute left-3 top-1/2 -translate-y-1/2 active:-translate-y-1/2 bg-background/80 hover:bg-background shadow-sm opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100 transition-opacity rounded-full"
                            aria-label={t('previousImage')}
                            onClick={goToPrevious}
                        >
                            <ChevronLeft className="h-5 w-5" />
                        </Button>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="absolute right-3 top-1/2 -translate-y-1/2 active:-translate-y-1/2 bg-background/80 hover:bg-background shadow-sm opacity-0 group-hover:opacity-100 focus-visible:opacity-100 pointer-coarse:opacity-100 transition-opacity rounded-full"
                            aria-label={t('nextImage')}
                            onClick={goToNext}
                        >
                            <ChevronRight className="h-5 w-5" />
                        </Button>
                    </>
                )}

                {/* Image Counter */}
                {images.length > 1 && (
                    <div className="absolute bottom-4 left-1/2 -translate-x-1/2 bg-background/80 backdrop-blur-sm px-3 py-1 rounded-full text-xs font-medium">
                        {currentIndex + 1} / {images.length}
                    </div>
                )}
            </div>

            {/* Thumbnail Grid */}
            {images.length > 1 && (
                <div className="grid grid-cols-4 gap-3">
                    {images.map((image, index) => (
                        <button
                            type="button"
                            key={image.id}
                            aria-label={t('showImage', { number: index + 1 })}
                            aria-current={index === currentIndex}
                            onClick={() => setCurrentIndex(index)}
                            className={`aspect-square relative rounded-lg overflow-hidden transition-all duration-200 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                                index === currentIndex
                                    ? 'ring-2 ring-primary ring-offset-2 scale-105'
                                    : 'ring-1 ring-border hover:ring-muted-foreground opacity-70 hover:opacity-100'
                            }`}
                        >
                            <Image
                                src={image.preview}
                                alt=""
                                fill
                                className="object-cover"
                                sizes="25vw"
                            />
                        </button>
                    ))}
                </div>
            )}
        </div>
    );
}
