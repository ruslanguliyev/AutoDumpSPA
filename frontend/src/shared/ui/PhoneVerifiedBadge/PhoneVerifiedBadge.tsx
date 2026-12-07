import { PhoneCall } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/shared/ui/Badge';

/** "Номер подтверждён": the seller's shown phone was confirmed by an SMS code. */
export function PhoneVerifiedBadge({ className }: { className?: string }) {
  const { t } = useTranslation('common');
  return (
    <Badge
      variant="verified"
      className={className}
      icon={<PhoneCall size={12} strokeWidth={2} aria-hidden="true" />}
    >
      {t('seller.phoneVerified')}
    </Badge>
  );
}

export default PhoneVerifiedBadge;
