import React from 'react';
import { MembershipUpgradeModal } from './MembershipUpgradeModal';

interface StripeSubscriptionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenKeyVault?: () => void;
}

export const StripeSubscriptionModal: React.FC<StripeSubscriptionModalProps> = ({
  isOpen,
  onClose,
  onOpenKeyVault,
}) => {
  return (
    <MembershipUpgradeModal
      isOpen={isOpen}
      onClose={onClose}
      onOpenKeyVault={onOpenKeyVault}
      initialTab="plans"
    />
  );
};
