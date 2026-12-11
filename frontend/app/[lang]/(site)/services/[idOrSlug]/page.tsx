import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { localizeText } from '@/lib/localizeText';
import { JsonLd } from '@/ssr/JsonLd';
import { isMissing, loadQuery, Prefetched, prefetchQueries } from '@/ssr/prefetch';
import { serviceQuery } from '@/ssr/queries';
import { absoluteUrl, addressLd, breadcrumbLd, fill, pageMetadata, ratingLd, seoStrings } from '@/ssr/seo';

import View from './view';

type Params = { params: Promise<{ lang: string; idOrSlug: string }> };

type ServiceCenter = {
  id: string;
  name?: string;
  description?: string | null;
  translations?: unknown;
  location?: { city?: string | null; address?: string | null } | null;
  rating?: number | null;
  reviewsCount?: number | null;
  phone?: string | null;
  website?: string | null;
  media?: { logo?: string | null; cover?: string | null; gallery?: string[] } | null;
};

const keyOf = (idOrSlug: string) => decodeURIComponent(idOrSlug);

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { lang, idOrSlug } = await params;
  const service = await loadQuery<ServiceCenter>(serviceQuery(keyOf(idOrSlug)));
  if (!service) return {};
  const strings = await seoStrings(lang);
  const description = fill((strings.service as { description: string }).description, {
    title: service.name,
    city: service.location?.city,
    rating: service.rating ? service.rating.toFixed(1) : null,
    reviews: service.reviewsCount || null,
  });
  const text = localizeText(service.translations, lang, 'description', service.description);
  return pageMetadata({
    lang,
    path: `/services/${idOrSlug}`,
    title: service.name,
    description: text ? `${description}. ${text}` : description,
    images: [service.media?.cover, service.media?.logo, ...(service.media?.gallery ?? [])],
  });
}

export default async function Page({ params }: Params) {
  const { lang, idOrSlug } = await params;
  const query = serviceQuery(keyOf(idOrSlug));
  const client = await prefetchQueries([query]);

  // A listing that does not exist is a real 404 for search engines.
  if (isMissing(client, query)) notFound();

  const service = client.getQueryData(query.queryKey) as ServiceCenter | null;
  const strings = await seoStrings(lang);
  const path = `/${lang}/services/${idOrSlug}`;

  return (
    <Prefetched client={client}>
      {service ? (
        <JsonLd
          data={[
            {
              '@context': 'https://schema.org',
              '@type': 'AutoRepair',
              name: service.name,
              description: localizeText(service.translations, lang, 'description', service.description) || undefined,
              image: service.media?.cover || service.media?.logo ? absoluteUrl((service.media?.cover || service.media?.logo) as string) : undefined,
              telephone: service.phone ?? undefined,
              sameAs: service.website ?? undefined,
              address: addressLd(service.location?.city, service.location?.address),
              aggregateRating: ratingLd(service.rating, service.reviewsCount),
              url: absoluteUrl(path),
            },
            breadcrumbLd([
              { name: (strings.home as { title: string }).title, path: `/${lang}` },
              { name: (strings.services as { title: string }).title, path: `/${lang}/services` },
              { name: service.name ?? '', path },
            ]),
          ]}
        />
      ) : null}
      <View />
    </Prefetched>
  );
}
