/** FavientsIcon — the mark of My Gradients in every app: the ♥ that keeps a gradient, in its gold. */
import React from 'react';
import { Icon } from '../../components/ui/Icon';

export const FavientsIcon: React.FC<{ size?: number; className?: string }> = ({ size = 13, className = '' }) => (
  <Icon name="heart" size={size} className={`text-kept ${className}`} />
);

export default FavientsIcon;
