/**
 * isolate — keeps the speed test and the visitor's own GMT apart. The page runs the real app
 * (see runner.ts) on the same address as the GMT they use, so without this it would time THEIR
 * saved settings and write the test's settings over them.
 *
 * Must be the first import of `main.tsx`: the app's stores read storage while they load.
 *
 * - localStorage and sessionStorage are replaced by empty in-memory ones for this page.
 * - The app never asks "Leave site?": the test changes the scene, and there is nothing to lose.
 * - A key pressed outside the card never reaches the app: W would fly the camera mid-measurement.
 */

class MemoryStorage implements Storage {
    private readonly map = new Map<string, string>();
    get length(): number { return this.map.size; }
    clear(): void { this.map.clear(); }
    getItem(key: string): string | null { return this.map.get(String(key)) ?? null; }
    key(index: number): string | null { return [...this.map.keys()][index] ?? null; }
    removeItem(key: string): void { this.map.delete(String(key)); }
    setItem(key: string, value: string): void { this.map.set(String(key), String(value)); }
}

for (const name of ['localStorage', 'sessionStorage'] as const) {
    Object.defineProperty(window, name, { value: new MemoryStorage(), configurable: true });
}

window.localStorage.setItem('gmt-firstrun-dismissed', '1'); // the "New here?" hint (FirstRunHint)

// Registered before the app loads, so these run before any listener of its own.
window.addEventListener('beforeunload', (e) => e.stopImmediatePropagation(), true);
for (const type of ['keydown', 'keyup'] as const) {
    window.addEventListener(type, (e) => {
        if (!(e.target instanceof Element && e.target.closest('#speed-test'))) e.stopImmediatePropagation();
    }, true);
}

export {};
