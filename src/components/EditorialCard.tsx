import React from 'react';

interface EditorialCardProps {
  children: React.ReactNode;
  className?: string;
  variant?: 'elevated' | 'warm' | 'dashed' | 'modal';
  padding?: 'none' | 'compact' | 'normal' | 'spacious';
  onClick?: () => void;
}

export const EditorialCard: React.FC<EditorialCardProps> = ({
  children,
  className = '',
  variant = 'elevated',
  padding = 'normal',
  onClick,
}) => {
  const variantClasses = {
    elevated: 'bg-nous-surface border border-nous-border shadow-2xs',
    warm: 'bg-nous-panel border border-nous-border',
    dashed: 'bg-nous-surface border border-dashed border-nous-border',
    modal: 'bg-nous-surface border border-nous-text shadow-2xl',
  }[variant];

  const paddingClasses = {
    none: 'p-0',
    compact: 'p-3 sm:p-4',
    normal: 'p-5 sm:p-6',
    spacious: 'p-6 sm:p-8',
  }[padding];

  const Component = onClick ? 'button' : 'div';

  return (
    <Component
      onClick={onClick}
      className={`rounded-[22px] text-left transition-all ${variantClasses} ${paddingClasses} ${
        onClick ? 'hover:border-nous-text cursor-pointer' : ''
      } ${className}`}
    >
      {children}
    </Component>
  );
};
