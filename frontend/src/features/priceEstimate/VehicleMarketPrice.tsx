import { MarketPrice } from './MarketPrice';
import { useVehiclePriceEstimate } from './priceEstimate.api';

/** Market price block on a car-for-sale page. Hidden while loading and when there is no estimate. */
export function VehicleMarketPrice({ vehicleId }: { vehicleId: string }) {
  const { data } = useVehiclePriceEstimate(vehicleId);
  if (!data) return null;
  return <MarketPrice estimate={data} source={{ vehicleId }} audience="buyer" />;
}

export default VehicleMarketPrice;
