/**
 * The sky photos GMT ships (public/skies: a 1-1.7 MB .hdr, fetched when picked, and a thumbnail). A scene
 * carries the short address, not the picture: the texture pipeline fetches and decodes it in the worker.
 */
export const SKY_PHOTOS = [
    { id: 'sky-cloudy', name: 'Field' },
    { id: 'studio-natural', name: 'Room' },
    { id: 'studio-softbox', name: 'Softbox' },
    { id: 'studio-window', name: 'Window' },
] as const;

const url = (id: string) => `/skies/${id}.hdr`;

/** Whether `image` (materials.envMapData) is this photo. */
export const isSkyPhoto = (image: unknown, id: string): boolean => image === url(id);

/** The materials patch that shows a photo. Its values are linear. */
export const skyPhotoPatch = (id: string) => ({ envSource: 0, envMapData: url(id), useEnvMap: true, envMapColorSpace: 1 });

/** A picture of `image` for a button: its photo's thumbnail, a loaded picture itself, else the first photo's. */
export const skyThumb = (image: unknown): string => {
    const photo = SKY_PHOTOS.find((p) => isSkyPhoto(image, p.id));
    // Not a big one: a stylesheet is no place for megabytes.
    if (!photo && typeof image === 'string' && image.length < 2_000_000 && /^data:image\/(png|jpe?g|webp)/.test(image)) return image;
    return `/skies/${(photo ?? SKY_PHOTOS[0]).id}.thumb.jpg`;
};
