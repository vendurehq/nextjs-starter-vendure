/**
 * A ref for a list which clips the items that wrap to a second row. It makes those items
 * inert, so that the keyboard does not reach links which nobody can see.
 */
export function skipWrappedItems(list: HTMLUListElement | null) {
    if (!list) return;
    const update = () => {
        const items = Array.from(list.children) as HTMLElement[];
        for (const item of items) item.inert = item.offsetTop > items[0].offsetTop;
    };
    const observer = new ResizeObserver(update);
    observer.observe(list);
    return () => observer.disconnect();
}
