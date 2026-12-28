
import { useEffect } from 'react';
import { useEngineStore } from '../store/engineStore';
import { collectHelpIds } from '../utils/helpUtils';
import { getLoadedHelpTopics, loadHelpTopics } from '../data/help/registry';

/** Fields whose own menu (paste, spelling) is worth more than a help page. */
const TEXT_FIELD = 'textarea, [contenteditable="true"], input:not([type]), input[type="text"], input[type="search"], input[type="number"], input[type="url"], input[type="email"], input[type="password"]';

/** Right-click help for everything that carries a `data-help-id` and has no menu of its own. Mount
 *  it once per app; without it such a control gets the browser's menu. */
export const useGlobalContextMenu = () => {
    const openMenu = useEngineStore(s => s.openContextMenu);

    useEffect(() => {
        const handleContextMenu = (e: MouseEvent) => {
            // Check if the event was already prevented (handled by a specific component like Canvas)
            if (e.defaultPrevented) return;
            if (e.target instanceof Element && e.target.closest(TEXT_FIELD)) return;

            // Traverse DOM to find ALL data-help-ids in ancestry
            const ids = collectHelpIds(e.target);

            // An id this app has no page for would open an empty menu.
            const topics = getLoadedHelpTopics();
            if (!topics) void loadHelpTopics();

            if (ids.length > 0 && (!topics || ids.some((id) => topics[id]))) {
                e.preventDefault();
                // Pass empty items list, only help will be shown unless extended later
                openMenu(e.clientX, e.clientY, [], ids);
            }
        };

        window.addEventListener('contextmenu', handleContextMenu);
        return () => window.removeEventListener('contextmenu', handleContextMenu);
    }, [openMenu]);
};
