import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { Repeat, Timer } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { getAutos } from '@/vehicles/api/autos';
import AutoCard from '@/vehicles/components/AutoCardComponent/AutoCard';
import { ROUTES, withLang } from '@/shared/constants/routes';
import { useLanguageSync } from '@/shared/hooks/useLanguageSync';
import { Chip } from '@/shared/ui/Chip';
import SectionHeader from '@/shared/ui/SectionHeader';
import Skeleton from '@/shared/ui/Skeleton';

const VEHICLES_LIMIT = 4;

const useFeaturedVehicles = () => {
  return useQuery({
    queryKey: ['autos', 'featured'],
    queryFn: getAutos,
    staleTime: 30_000,
  });
};

const FeaturedVehicles = () => {
  const { t } = useTranslation('home');
  const { language } = useLanguageSync();
  const { data, isLoading } = useFeaturedVehicles();
  const navigate = useNavigate();
  const carsPath = withLang(ROUTES.cars, language);

  const featuredVehicles = useMemo(() => {
    const autos = data ?? [];
    return autos.slice(0, VEHICLES_LIMIT);
  }, [data]);

  if (isLoading) {
    return (
      <section className="py-8">
        <SectionHeader title={t('sections.featuredVehicles', 'Featured Vehicles')} />
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: VEHICLES_LIMIT }).map((_, i) => (
            <Skeleton key={i} className="h-[340px] w-full" />
          ))}
        </div>
      </section>
    );
  }

  if (featuredVehicles.length === 0) {
    return null;
  }

  return (
    <section className="py-8">
      <SectionHeader
        title={t('sections.featuredVehicles', 'Featured Vehicles')}
        linkText={t('common.viewInventory', 'View Inventory')}
        linkHref={carsPath}
      />
      <div className="mb-5 flex flex-wrap gap-2">
        <Chip onClick={() => navigate(`${carsPath}?urgent=1`)}>
          <Timer size={16} strokeWidth={2} aria-hidden="true" />
          {t('quick.urgent')}
        </Chip>
        <Chip onClick={() => navigate(`${carsPath}?barter=1`)}>
          <Repeat size={16} strokeWidth={2} aria-hidden="true" />
          {t('quick.barter')}
        </Chip>
      </div>
      <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {featuredVehicles.map((car) => (
          <AutoCard key={car.id} car={car} />
        ))}
      </div>
    </section>
  );
};

export default FeaturedVehicles;
