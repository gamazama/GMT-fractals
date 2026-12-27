import React, { useEffect, useRef, useState } from 'react';
import { useEngineStore } from '../../store/engineStore';
import { SKY_PHOTOS, isSkyPhoto, skyPhotoPatch } from '../features/sunsky/skyPhotos';

/**
 * SkyLibrary — the Image environment's one row: the four photos GMT ships, the user's own, then Load
 * and the image's colour profile (`materials.envMapData`, whose param is `hidden`: this is its control).
 *
 *  - A shipped photo is set by its short address, so a scene carries a string, not a picture
 *    (features/sunsky/skyPhotos.ts).
 *  - An image the user loads is kept in this browser (IndexedDB 'gmt-sky-library') and shown here, with
 *    a button to take it off the row. Stored as dataURLs (HDRs are megabytes: IndexedDB, never
 *    localStorage). A scene still embeds the image it uses; the row is a convenience, not a format.
 *
 * Registered as 'sky-library' (app-gmt/registerFeatures.ts), a widget of ENVIRONMENT_ITEMS
 * (engine-gmt/panels.ts) while the environment, or the Ground under a Sky, is an Image.
 */

type UserSky = { id: string; name: string; data: string; colorSpace: number };

// ── Tiny IndexedDB shelf (no deps; first IDB use in the app) ────────────────
const DB_NAME = 'gmt-sky-library';
const STORE = 'skies';
// Skip persisting monster files (~18 MB binary as dataURL) — the sky still
// LOADS into the scene; it just doesn't join the local shelf.
const MAX_SAVE_CHARS = 24_000_000;

const openDb = (): Promise<IDBDatabase> => new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id' });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
});
const idbAll = async (): Promise<UserSky[]> => {
    const db = await openDb();
    return new Promise((resolve, reject) => {
        const req = db.transaction(STORE).objectStore(STORE).getAll();
        req.onsuccess = () => resolve(req.result as UserSky[]);
        req.onerror = () => reject(req.error);
    });
};
const idbPut = async (sky: UserSky): Promise<void> => {
    const db = await openDb();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).put(sky);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
};
const idbDelete = async (id: string): Promise<void> => {
    const db = await openDb();
    return new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, 'readwrite');
        tx.objectStore(STORE).delete(id);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
    });
};

const PROFILE_LABELS: Record<number, string> = { 0: 'sRGB', 1: 'LIN', 2: 'ACES' };

// Cheap active-check for megabyte dataURLs: length + prefix, no full compare.
const sameData = (a?: string | null, b?: string | null) =>
    !!a && !!b && a.length === b.length && a.slice(0, 64) === b.slice(0, 64);

export const SkyLibrary: React.FC = () => {
    const current = useEngineStore((s) => s.materials?.envMapData as string | null | undefined);
    const colorSpace = useEngineStore((s) => s.materials?.envMapColorSpace ?? 0);

    const [userSkies, setUserSkies] = useState<UserSky[]>([]);
    const fileRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        idbAll().then(setUserSkies).catch(() => setUserSkies([]));
    }, []);

    const applySky = (image: Record<string, unknown>) => {
        const s = useEngineStore.getState(), m = s.materials;
        s.handleInteractionStart('param');
        s.setMaterials({ ...image,
            // A freshly loaded sky lights nothing at Strength 0 and is unseen at Visible 0: the load would
            // look like a no-op. Lift each that is 0 to 1 (as turning the Sky on does, sunsky/skyTurnOn.ts).
            // Values above 0 are the user's and are left alone. Lifting Strength from 0 keeps the
            // backdrop as it was (features/envLevels.ts: Strength 0 reads as 1).
            ...((m?.envIntensity ?? 1) > 0 ? {} : { envIntensity: 1 }),
            ...((m?.envVisible ?? 1) > 0 ? {} : { envVisible: 1 }) });
        s.handleInteractionEnd();
    };
    const own = (data: string, profile: number) => ({ envMapData: data, useEnvMap: true, envMapColorSpace: profile });

    const handleFile = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;
        // HDR/EXR payloads are linear; plain images default to sRGB. The chip
        // stays live for overrides.
        const cs = /\.(hdr|exr)$/i.test(file.name) ? 1 : 0;
        const reader = new FileReader();
        reader.onload = async (ev) => {
            const data = ev.target?.result as string;
            if (!data) return;
            applySky(own(data, cs));
            // Auto-save to the local shelf (owner spec). Oversize skies still
            // load — they just don't persist.
            if (data.length <= MAX_SAVE_CHARS) {
                const sky: UserSky = { id: `user-${Date.now()}`, name: file.name.replace(/\.[^.]+$/, ''), data, colorSpace: cs };
                try {
                    await idbPut(sky);
                    setUserSkies((prev) => [...prev, sky]);
                } catch (err) {
                    console.warn('[SkyLibrary] could not persist sky:', err);
                }
            } else {
                console.warn('[SkyLibrary] sky too large to persist locally (loads anyway):', file.name);
            }
        };
        reader.readAsDataURL(file);
        e.target.value = ''; // allow re-selecting the same file
    };

    const removeSky = (id: string) => {
        idbDelete(id).catch(() => {});
        setUserSkies((prev) => prev.filter((s) => s.id !== id));
    };

    const cycleProfile = () => {
        const s = useEngineStore.getState();
        s.handleInteractionStart('param');
        s.setMaterials({ envMapColorSpace: (colorSpace + 1) % 3 });
        s.handleInteractionEnd();
    };

    const tile = (active: boolean) => `relative shrink-0 w-14 h-10 rounded-[5px] overflow-hidden border transition-colors ${active ? 'border-accent-400 shadow-[0_0_0_1px_rgb(var(--accent-400))]' : 'border-line/20 hover:border-line/60'}`;
    return (
        <div className="flex gap-1.5 px-2 py-2 bg-surface-raised">
            <div className="flex gap-1.5 min-w-0 flex-1 overflow-x-auto custom-scroll p-px">
                {SKY_PHOTOS.map((p) => (
                    <button key={p.id} type="button" title={p.name} aria-label={p.name} aria-pressed={isSkyPhoto(current, p.id)}
                        onClick={() => applySky(skyPhotoPatch(p.id))} className={tile(isSkyPhoto(current, p.id))}>
                        <img src={`/skies/${p.id}.thumb.jpg`} alt="" draggable={false} className="w-full h-full object-cover" />
                    </button>
                ))}
                {userSkies.map((sky) => (
                    <div key={sky.id} className={`group ${tile(sameData(current, sky.data))}`}>
                        <button type="button" title={sky.name} onClick={() => applySky(own(sky.data, sky.colorSpace))}
                            className="w-full h-full px-1 text-[9px] leading-tight text-fg-muted hover:text-fg break-all bg-surface-section">{sky.name}</button>
                        <button type="button" title="Remove from this row" aria-label={`Remove ${sky.name}`} onClick={() => removeSky(sky.id)}
                            className="absolute top-0 right-0 px-1 text-[10px] leading-3 bg-black/60 text-fg-muted hover:text-danger opacity-0 group-hover:opacity-100 focus:opacity-100">×</button>
                    </div>
                ))}
            </div>
            <input ref={fileRef} type="file" accept="image/*,.hdr,.exr" onChange={handleFile} className="hidden" />
            <div className="shrink-0 w-12 flex flex-col gap-px">
                <button type="button" onClick={() => fileRef.current?.click()} title="Load a panorama from your computer: HDR, EXR, JPG or PNG"
                    className="flex-1 rounded-t-[5px] bg-accent-900/40 hover:bg-accent-800/60 text-accent-300 text-[11px] font-bold transition-colors">Load…</button>
                <button type="button" onClick={cycleProfile} title="The image's colour profile: sRGB, Linear or ACES"
                    className="h-4 rounded-b-[5px] bg-line/10 text-[9px] text-fg-muted hover:text-fg transition-colors">{PROFILE_LABELS[colorSpace] ?? 'sRGB'}</button>
            </div>
        </div>
    );
};

export default SkyLibrary;
