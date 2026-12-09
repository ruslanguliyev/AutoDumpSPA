import { useEffect, useMemo, useState } from 'react';

import type { ListingDraft } from '@/features/addItem/store/useAddItemStore';
import { parseEngineVolume } from '@/features/addItem/utils/validateDraft';

import { MarketPrice } from './MarketPrice';
import { useDraftPriceEstimate, type DraftCar } from './priceEstimate.api';

/** Waits until the seller stops typing before asking again. */
function useDebounced<T>(value: T, ms: number): T {
  const [current, setCurrent] = useState(value);
  useEffect(() => {
    const timer = window.setTimeout(() => setCurrent(value), ms);
    return () => window.clearTimeout(timer);
  }, [value, ms]);
  return current;
}

const int = (value: string | undefined) => {
  const parsed = parseInt(String(value ?? '').replace(/\s/g, ''), 10);
  return Number.isFinite(parsed) ? parsed : null;
};

/** Market price hint on the price step of a car for sale. */
export function WizardMarketPrice({ draft }: { draft: ListingDraft }) {
  const vehicle = draft.vehicle;
  const isCarForSale = draft.type === 'vehicle' && draft.purpose !== 'RENT';
  const price = draft.common.pricing.price;
  const currency = draft.common.pricing.currency;

  const car = useMemo<DraftCar | null>(() => {
    if (!isCarForSale || !vehicle) return null;
    const year = int(vehicle.year);
    if (!vehicle.brand.trim() || !vehicle.model.trim() || !year) return null;
    return {
      brand: vehicle.brand.trim(),
      model: vehicle.model.trim(),
      year,
      mileage: int(vehicle.mileage),
      fuel: vehicle.fuel || null,
      transmission: vehicle.transmission || null,
      engineVolume: parseEngineVolume(vehicle.displacement) ?? null,
      price: price != null && price > 0 ? price : null,
      currency: currency || 'AZN',
    };
  }, [isCarForSale, vehicle, price, currency]);

  const debounced = useDebounced(car, 500);
  const { data } = useDraftPriceEstimate(debounced);

  if (!debounced) return null;
  return <MarketPrice className="mt-4" estimate={data} source={{ car: debounced }} audience="seller" />;
}

export default WizardMarketPrice;
