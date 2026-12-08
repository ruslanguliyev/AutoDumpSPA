import { useQuery } from '@tanstack/react-query';

import type { AiLanguageCode } from '@/features/ai/ai.api';
import { gqlRequest } from '@/lib/graphql';

export type PriceVerdict = 'BELOW' | 'FAIR' | 'ABOVE';

export type PriceEstimate = {
  status: 'OK' | 'NOT_ENOUGH_DATA';
  sampleSize: number;
  currency: string;
  median: number | null;
  low: number | null;
  high: number | null;
  verdict: PriceVerdict | null;
};

export type DraftCar = {
  brand: string;
  model: string;
  year: number;
  mileage?: number | null;
  fuel?: string | null;
  transmission?: string | null;
  engineVolume?: number | null;
  price?: number | null;
  currency?: string | null;
};

const FIELDS = 'status sampleSize currency median low high verdict';

const DRAFT_QUERY = `query PriceEstimate($input: PriceEstimateInput!) { priceEstimate(input: $input) { ${FIELDS} } }`;
const VEHICLE_QUERY = `query VehiclePriceEstimate($id: String!) { vehiclePriceEstimate(vehicleId: $id) { ${FIELDS} } }`;
const EXPLAIN_MUTATION = `mutation ExplainPriceEstimate($input: ExplainPriceInput!) { explainPriceEstimate(input: $input) }`;

/** Market price for a listed car for sale; null for rentals. */
export function useVehiclePriceEstimate(vehicleId: string | null | undefined) {
  return useQuery({
    queryKey: ['priceEstimate', 'vehicle', vehicleId],
    enabled: Boolean(vehicleId),
    staleTime: 10 * 60 * 1000,
    queryFn: async () =>
      (await gqlRequest<{ vehiclePriceEstimate: PriceEstimate | null }>(VEHICLE_QUERY, { id: vehicleId }))
        .vehiclePriceEstimate,
  });
}

/** Market price for a car in the add-listing wizard; runs once brand, model and year are known. */
export function useDraftPriceEstimate(car: DraftCar | null) {
  return useQuery({
    queryKey: ['priceEstimate', 'draft', car],
    enabled: Boolean(car),
    staleTime: 5 * 60 * 1000,
    placeholderData: (previous) => previous,
    queryFn: async () => (await gqlRequest<{ priceEstimate: PriceEstimate }>(DRAFT_QUERY, { input: car })).priceEstimate,
  });
}

export async function explainPriceEstimate(
  source: { vehicleId: string } | { car: DraftCar },
  language: AiLanguageCode,
): Promise<string> {
  const data = await gqlRequest<{ explainPriceEstimate: string }>(EXPLAIN_MUTATION, {
    input: { ...source, language },
  });
  return data.explainPriceEstimate;
}
