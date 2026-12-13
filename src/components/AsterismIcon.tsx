import React from 'react';

export interface AsterismIconProps {
  size?: number;
  className?: string;
}

/**
 * Typographic Asterism (⁂) insignia representing The Archivist & The Oracle Salon.
 */
export const AsterismIcon: React.FC<AsterismIconProps> = ({
  size = 14,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.9"
    strokeLinecap="round"
    aria-hidden="true"
    className={className}
  >
    {/* Top star */}
    <path d="M12 2.7v6.2M9.3 4.25l5.4 3.1M14.7 4.25l-5.4 3.1" />
    {/* Bottom-left star */}
    <path d="M6.5 13.4v6.2M3.8 14.95l5.4 3.1M9.2 14.95l-5.4 3.1" />
    {/* Bottom-right star */}
    <path d="M17.5 13.4v6.2M14.8 14.95l5.4 3.1M20.2 14.95l-5.4 3.1" />
  </svg>
);
