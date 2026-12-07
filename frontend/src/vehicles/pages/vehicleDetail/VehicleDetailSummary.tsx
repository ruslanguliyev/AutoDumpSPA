import { useTranslation } from 'react-i18next';

import {
  formatEngineDisplacement,
  formatHorsepower,
  formatMileage,
  formatPrice,
  formatYear,
  intlLocale,
} from '@/lib/format';
import { splitEngineSummary, translateVehicleEnum } from '@/lib/vehicleEnumLabels';
import { Badge } from '@/shared/ui/Badge';

const BARTER_SURCHARGES = ['none', 'seller', 'buyer', 'either'] as const;

type Props = {
  title: string;
  year?: number | string | null;
  mileage?: number | null;
  fuel?: string | null;
  transmission?: string | null;
  engine?: string | null;
  engineVolume?: number | null;
  power?: number | null;
  price?: number | null;
  currency?: string;
  priceSuffix?: string;
  /** Seller marks on a car for sale; rentals never carry them. */
  isUrgent?: boolean;
  isBarterAvailable?: boolean;
  barterWish?: string | null;
  barterSurcharge?: string | null;
};

export function VehicleDetailSummary({
  title,
  year,
  mileage,
  fuel,
  transmission,
  engine,
  engineVolume,
  power,
  price,
  currency = 'AZN',
  priceSuffix,
  isUrgent = false,
  isBarterAvailable = false,
  barterWish,
  barterSurcharge,
}: Props) {
  const { t, i18n } = useTranslation('vehicle');
  const locale = intlLocale(i18n.language);

  const fuelLabel = translateVehicleEnum(t, 'fuel', fuel);
  const transmissionLabel = translateVehicleEnum(t, 'transmission', transmission);
  const engineBits = [
    formatEngineDisplacement(engineVolume, locale),
    formatHorsepower(power, locale),
  ].filter(Boolean);
  const subtitle = [
    ...(engineBits.length ? engineBits : splitEngineSummary(engine)),
    transmissionLabel,
  ]
    .filter(Boolean)
    .join(' · ');

  const tiles = [
    { label: t('summary.year'), value: formatYear(year) },
    { label: t('summary.mileage'), value: mileage != null ? formatMileage(mileage, locale) : null },
    { label: t('summary.fuelType'), value: fuelLabel },
    { label: t('summary.transmission'), value: transmissionLabel },
  ].filter((tile) => tile.value != null && String(tile.value).trim() !== '' && tile.value !== '—');

  const surcharge = BARTER_SURCHARGES.find((value) => value === barterSurcharge);
  const barterLine = isBarterAvailable
    ? [
        barterWish?.trim() ? t('details.barterWish', { wish: barterWish.trim() }) : null,
        surcharge ? t(`details.surcharge.${surcharge}`) : null,
      ]
        .filter(Boolean)
        .join(' · ')
    : '';

  return (
    <article className="rounded-2xl border border-border bg-card p-4 shadow-[var(--shadow-card)] sm:p-5 [overflow-wrap:anywhere]">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <h1 className="text-[22px] font-semibold tracking-tight text-foreground md:text-[30px]">{title}</h1>
          {subtitle ? <p className="mt-1 text-[15px] text-muted-foreground">{subtitle}</p> : null}
          {isUrgent || isBarterAvailable ? (
            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              {isUrgent ? <Badge variant="urgent">{t('card.urgent')}</Badge> : null}
              {isBarterAvailable ? <Badge variant="barter">{t('details.barterTitle')}</Badge> : null}
            </div>
          ) : null}
          {barterLine ? <p className="mt-2 text-[14px] text-foreground">{barterLine}</p> : null}
        </div>
        <p className="shrink-0 text-[28px] font-bold leading-none text-primary-text md:text-[30px]">
          {formatPrice(price, currency, locale)}
          {priceSuffix ? (
            <span className="ml-1 text-[15px] font-medium text-muted-foreground">{priceSuffix}</span>
          ) : null}
        </p>
      </header>

      {tiles.length > 0 ? (
        <dl className="mt-5 grid grid-cols-2 gap-2 lg:grid-cols-4">
          {tiles.map((tile) => (
            <div
              key={tile.label}
              className="flex min-h-11 flex-col justify-center rounded-[var(--radius)] border border-dashed border-border-strong px-3 py-2 dark:border-border"
            >
              <dt className="text-[12px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                {tile.label}
              </dt>
              <dd className="mt-1 text-[15px] font-semibold text-foreground">{tile.value}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </article>
  );
}

export default VehicleDetailSummary;
