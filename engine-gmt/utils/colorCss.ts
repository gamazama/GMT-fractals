/** A colour param's value as CSS: a THREE.Color in the store, a hex string from a preset. */
export const colorCss = (v: unknown): string => {
    if (typeof v === 'string') return v;
    const c = v as { getHexString?: () => string } | null | undefined;
    return c?.getHexString ? `#${c.getHexString()}` : '#000000';
};
