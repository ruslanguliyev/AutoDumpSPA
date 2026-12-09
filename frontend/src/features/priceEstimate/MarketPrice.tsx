import { Equal, TrendingDown, TrendingUp } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { aiErrorCode, useAiEnabled, type AiLanguageCode } from '@/features/ai/ai.api';
import { AiSparkle } from '@/shared/ui/AiSparkle/AiSparkle';
import { Badge } from '@/shared/ui/Badge';
import Button from '@/shared/ui/button';
import { formatNumber, intlLocale } from '@/lib/format';

import { explainPriceEstimate, type DraftCar, type PriceEstimate, type PriceVerdict } from './priceEstimate.api';

const uiLanguage = (language: string): AiLanguageCode => {
  if (language.startsWith('en')) return 'EN';
  if (language.startsWith('ru')) return 'RU';
  return 'AZ';
};

// Neutral on purpose: red is for errors only, and promo colours are for paid placement.
const verdictClass: Record<PriceVerdict, string> = {
  BELOW: 'border-success bg-card text-success',
  FAIR: 'border-border bg-card text-foreground',
  ABOVE: 'border-border bg-card text-foreground',
};

const verdictIcon: Record<PriceVerdict, typeof Equal> = {
  BELOW: TrendingDown,
  FAIR: Equal,
  ABOVE: TrendingUp,
};

/** "Below / within / above market" as a pill; nothing when the estimate has no verdict. */
export function PriceVerdictBadge({ verdict }: { verdict: PriceVerdict | null | undefined }) {
  const { t } = useTranslation('price');
  if (!verdict) return null;
  const Icon = verdictIcon[verdict];
  return (
    <Badge className={verdictClass[verdict]} icon={<Icon size={12} strokeWidth={1.75} aria-hidden="true" />}>
      {t(`verdict.${verdict}`)}
    </Badge>
  );
}

type Props = {
  estimate: PriceEstimate | null | undefined;
  /** What the AI explanation is about: a listed car or the wizard draft. */
  source: { vehicleId: string } | { car: DraftCar } | null;
  /** The wizard speaks to the seller, the listing page to the buyer. */
  audience: 'buyer' | 'seller';
  className?: string;
};

/** Market price range from similar cars, the verdict, and an optional short AI explanation. */
export function MarketPrice({ estimate, source, audience, className = '' }: Props) {
  const { t, i18n } = useTranslation('price');
  const locale = intlLocale(i18n.language);
  const aiEnabled = useAiEnabled();
  const [explanation, setExplanation] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const key = JSON.stringify([source, estimate?.median, estimate?.verdict]);
  useEffect(() => {
    setExplanation(null);
    setError(null);
  }, [key, i18n.language]);

  if (!estimate) return null;

  if (estimate.status !== 'OK' || estimate.low == null || estimate.high == null) {
    return (
      <section className={`rounded-2xl border border-border bg-card p-4 ${className}`.trim()}>
        <h2 className="text-sm font-semibold text-foreground">{t('title')}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t('notEnoughData')}</p>
      </section>
    );
  }

  const explain = async () => {
    if (!source) return;
    setLoading(true);
    setError(null);
    try {
      setExplanation(await explainPriceEstimate(source, uiLanguage(i18n.language)));
    } catch (failure) {
      const code = aiErrorCode(failure);
      setError(t(code === 'RATE_LIMITED' || code === 'DAILY_LIMIT' || code === 'PAUSED' ? 'explainLimit' : 'explainFailed'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className={`rounded-2xl border border-border bg-card p-4 ${className}`.trim()} aria-live="polite">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">{t('title')}</h2>
        <PriceVerdictBadge verdict={estimate.verdict} />
      </div>
      <p className="mt-2 text-[15px] font-semibold text-foreground">
        {t('range', {
          low: formatNumber(estimate.low, locale),
          high: formatNumber(estimate.high, locale),
          currency: estimate.currency,
        })}
      </p>
      <p className="mt-1 text-[13px] text-muted-foreground">
        {t('basis', { count: estimate.sampleSize })}
        {audience === 'seller' ? ` ${t('sellerHint')}` : ''}
      </p>

      {explanation ? (
        <p className="mt-3 flex gap-2 rounded-xl bg-muted/40 p-3 text-sm text-foreground">
          <AiSparkle size={14} className="mt-0.5 shrink-0 text-primary-text" />
          <span>{explanation}</span>
        </p>
      ) : aiEnabled && source ? (
        <Button variant="ghost" size="sm" className="mt-2 min-h-11 gap-2 px-2" onClick={explain} disabled={loading}>
          <AiSparkle size={14} className="text-primary-text" />
          {loading ? t('explaining') : t('explain')}
        </Button>
      ) : null}
      {error ? <p className="mt-2 text-[13px] text-muted-foreground">{error}</p> : null}
    </section>
  );
}

export default MarketPrice;
