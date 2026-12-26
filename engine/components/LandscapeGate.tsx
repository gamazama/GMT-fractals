/**
 * Full-screen "rotate device" overlay shown when a mobile device is
 * held in portrait. Apps target landscape-only on a phone; from 768 px wide (a tablet
 * held upright) the whole interface fits, so the gate hides itself there (`md:hidden`).
 *
 * Caller controls when to mount — typically gated on "loading screen
 * finished" so the prompt doesn't stack over the splash:
 *
 *   {!isLoadingVisible && <LandscapeGate />}
 */

import React from 'react';
import { useMobileLayout } from '../../hooks/useMobileLayout';
import { SmartphoneRotateIcon } from '../../components/Icons';
import { Layer } from '../../components/ui';

/**
 * @assumption Consumes raw `isDeviceMobile`, NOT the preference-aware
 *   `isMobile`. Force-Mobile-on-desktop must NOT trigger the rotate
 *   prompt — telling a desktop user with a portrait window to rotate
 *   is nonsensical. Asymmetric gating policy is load-bearing across
 *   the three mobile-layout primitives (Gate / Intro / Shell). See
 *   ADR-0038.
 */
export const LandscapeGate: React.FC = () => {
    // Real-device only: telling a desktop user with a portrait window
    // to "rotate your device" is nonsensical.
    const { isDeviceMobile, isPortrait } = useMobileLayout();
    if (!isDeviceMobile || !isPortrait) return null;

    return (
        <Layer tier="deviceGate" className="inset-0 bg-surface flex md:hidden flex-col items-center justify-center p-10 text-center text-fg">
            <div className="text-accent-400 mb-6 animate-bounce"><SmartphoneRotateIcon /></div>
            <h2 className="text-2xl font-bold tracking-tight mb-2">Landscape Recommended</h2>
            <p className="text-fg-dim text-sm font-mono">Rotate device to access controls.</p>
        </Layer>
    );
};
