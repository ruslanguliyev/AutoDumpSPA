import { useTranslation } from 'react-i18next';

import { useAddItemStore } from '@/features/addItem/store/useAddItemStore';
import { WizardMarketPrice } from '@/features/priceEstimate/WizardMarketPrice';

const BARTER_SURCHARGES = ['none', 'seller', 'buyer', 'either'] as const;

const inputClass =
  'w-full rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

const PricingStep = () => {
  const { t } = useTranslation('addItem');
  const draft = useAddItemStore((state) => state.draft);
  const setPricingField = useAddItemStore((state) => state.setPricingField);
  const setVehicleField = useAddItemStore((state) => state.setVehicleField);

  if (!draft) return null;

  // Barter and "urgent" are marks on a car for sale; rentals and parts do not have them.
  const vehicle = draft.type === 'vehicle' && draft.purpose !== 'RENT' ? draft.vehicle : undefined;

  return (
    <div className="rounded-2xl border border-border bg-card p-6 shadow-[var(--shadow-card)]">
      <div className="mb-4">
        <h2 className="text-lg font-semibold text-foreground">{t('form.pricingTitle')}</h2>
        <p className="text-sm text-muted-foreground">
          {t('form.pricingHint')}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            {draft.purpose === 'RENT' ? t('form.pricePerDay') : t('form.price')}
          </label>
          <input
            className={inputClass}
            type="number"
            min="0"
            placeholder="0"
            value={draft.common.pricing.price ?? ''}
            onChange={(event) =>
              setPricingField(
                'price',
                event.target.value === '' ? null : Number(event.target.value)
              )
            }
          />
        </div>
        <div>
          <label className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
            {t('form.currency')}
          </label>
          <select
            className={inputClass}
            value={draft.common.pricing.currency}
            onChange={(event) => setPricingField('currency', event.target.value)}
          >
            <option value="AZN">AZN</option>
            <option value="USD">USD</option>
            <option value="EUR">EUR</option>
            <option value="GBP">GBP</option>
          </select>
        </div>
      </div>

      <WizardMarketPrice draft={draft} />

      <div className={`mt-4 grid gap-4 md:grid-cols-2 ${draft.purpose === 'RENT' ? 'hidden' : ''}`}>
        <label className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 px-3 py-3 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 accent-primary"
            checked={draft.common.pricing.negotiable}
            onChange={(event) => setPricingField('negotiable', event.target.checked)}
          />
          {t('form.negotiablePricing')}
        </label>
        <label className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 px-3 py-3 text-sm">
          <input
            type="checkbox"
            className="h-4 w-4 accent-primary"
            checked={draft.common.pricing.vatIncluded}
            onChange={(event) => setPricingField('vatIncluded', event.target.checked)}
          />
          {t('form.vatIncluded')}
        </label>
      </div>

      {vehicle ? (
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-border bg-muted/30 px-3 py-3 text-sm">
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                className="h-4 w-4 accent-primary"
                checked={Boolean(vehicle.barter)}
                onChange={(event) => setVehicleField('barter', event.target.checked)}
              />
              {t('form.barter')}
            </label>
            {vehicle.barter ? (
              <div className="mt-3 grid gap-3">
                <div>
                  <label
                    htmlFor="barter-wish"
                    className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground"
                  >
                    {t('form.barterWish')}
                  </label>
                  <input
                    id="barter-wish"
                    className={inputClass}
                    maxLength={120}
                    placeholder={t('form.barterWishPlaceholder')}
                    value={vehicle.barterWish ?? ''}
                    onChange={(event) => setVehicleField('barterWish', event.target.value)}
                  />
                </div>
                <div>
                  <label
                    htmlFor="barter-surcharge"
                    className="mb-2 block text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground"
                  >
                    {t('form.barterSurcharge')}
                  </label>
                  <select
                    id="barter-surcharge"
                    className={inputClass}
                    value={vehicle.barterSurcharge ?? ''}
                    onChange={(event) => setVehicleField('barterSurcharge', event.target.value)}
                  >
                    <option value="">{t('form.barterSurchargeAny')}</option>
                    {BARTER_SURCHARGES.map((value) => (
                      <option key={value} value={value}>
                        {t(`form.barterSurchargeOptions.${value}`)}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : null}
          </div>
          <div className="rounded-xl border border-border bg-muted/30 px-3 py-3 text-sm">
            <label className="flex min-h-11 items-center gap-3">
              <input
                type="checkbox"
                className="h-4 w-4 accent-primary"
                checked={Boolean(vehicle.urgent)}
                onChange={(event) => setVehicleField('urgent', event.target.checked)}
              />
              {t('form.urgent')}
            </label>
            <p className="mt-1 text-xs text-muted-foreground">{t('form.urgentHint')}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
};

export default PricingStep;
