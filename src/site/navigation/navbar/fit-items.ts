/**
 * Hides the items of a wrapping list which do not fit in its first row. The last item of the list
 * is the "More" menu, which is shown only if it takes the place of others. `onFit` gets the number
 * of items which stay. The width of the list must not depend on its items.
 */
export function fitItems(list: HTMLUListElement, onFit: (count: number) => void) {
    let active = true;
    const update = () => {
        if (!active) return;
        const items = Array.from(list.children) as HTMLElement[];
        const more = items.pop()!;
        for (const item of items) item.hidden = false;
        more.hidden = true;
        const wraps = (item: HTMLElement) => item.offsetTop >= items[0].offsetTop + items[0].offsetHeight;
        let count = items.length;
        if (items.some(wraps)) {
            more.hidden = false;
            while (count > 0 && (wraps(more) || wraps(items[count - 1]))) items[--count].hidden = true;
        }
        onFit(count);
    };
    const observer = new ResizeObserver(update);
    observer.observe(list);
    // A font which loads late changes the widths of the items, but not of the list
    void document.fonts.ready.then(update);
    update();
    return () => {
        active = false;
        observer.disconnect();
    };
}
