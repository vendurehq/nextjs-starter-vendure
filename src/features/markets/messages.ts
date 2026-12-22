import type {MessageLoaders} from '@/platform/i18n/messages';

export const marketsMessageLoaders: MessageLoaders = {
    en: () => import('./messages/en.json'),
    de: () => import('./messages/de.json'),
};
