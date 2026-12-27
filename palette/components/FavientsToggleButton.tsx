/**
 * FavientsToggleButton — My Gradients in an app's top bar (Fluid Toy, Deep Zoom): the gradient window
 * on its Presets, and away again. GMT has it in the System menu.
 */
import React from 'react';
import { FavientsIcon } from './FavientsIcon';
import { toggleMyGradients, useStudioWindowOpen } from '../store/gradientStudio';
import { TopBarToggle } from '../../components/TopBarToggle';

export const FavientsToggleButton: React.FC = () => (
  <TopBarToggle
    active={useStudioWindowOpen()}
    onClick={toggleMyGradients}
    title="Your saved gradients, in the gradient window"
    icon={<FavientsIcon />}
    label="My Gradients"
    activeClassName="text-accent-300 bg-line/10"
    inactiveClassName="text-fg-muted hover:text-fg hover:bg-line/10"
  />
);

export default FavientsToggleButton;
