import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import { fetchParts } from '@/parts/api/parts.api';
import { PARTS_DEFAULT_FILTER } from '@/parts/utils/parts.constants';
import PartCard from '@/parts/components/PartCard/PartCard';
import SectionHeader from '@/shared/ui/SectionHeader';
import Skeleton from '@/shared/ui/Skeleton';

/** Parts lead the home page with masters: two rows on desktop, a swipe row on phones. */
const RECOMMENDED_LIMIT = 8;

const useRecommendedParts = () => {
  return useQuery({
    queryKey: ['parts', 'recommended'],
    queryFn: () => fetchParts({ ...PARTS_DEFAULT_FILTER, limit: 50 }),
    staleTime: 60_000,
  });
};

const YouMayAlsoLike = () => {
  const { t } = useTranslation('home');
  const { data, isLoading } = useRecommendedParts();

  const recommendedParts = useMemo(() => {
    const items = data?.items ?? [];
    const sorted = [...items].sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0));
    return sorted.slice(0, RECOMMENDED_LIMIT);
  }, [data?.items]);

  if (isLoading) {
    return (
      <section className="py-8">
        <SectionHeader title={t('sections.parts', 'Parts')} />
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-[320px] w-full" />
          ))}
        </div>
      </section>
    );
  }

  if (recommendedParts.length === 0) {
    return null;
  }

  return (
    <section className="py-8">
      <SectionHeader
        title={t('sections.parts', 'Parts')}
        linkText={t('common.allParts', 'All parts')}
        linkHref="/parts"
      />
      <div className="flex snap-x snap-mandatory gap-4 overflow-x-auto pb-2 [scrollbar-width:none] sm:grid sm:overflow-visible sm:pb-0 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
        {recommendedParts.map((part) => (
          <div key={part.id} className="w-[62%] shrink-0 snap-start sm:w-auto">
            <PartCard part={part} />
          </div>
        ))}
      </div>
    </section>
  );
};

export default YouMayAlsoLike;
