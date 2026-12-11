import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { localizeText } from '@/lib/localizeText';
import { JsonLd } from '@/ssr/JsonLd';
import { isMissing, loadQuery, Prefetched, prefetchQueries } from '@/ssr/prefetch';
import { specialistQuery } from '@/ssr/queries';
import { absoluteUrl, addressLd, breadcrumbLd, fill, pageMetadata, ratingLd, seoStrings } from '@/ssr/seo';

import View from './view';

type Params = { params: Promise<{ lang: string; slug: string }> };

type Specialist = {
  id: string;
  name?: string;
  description?: string | null;
  translations?: unknown;
  location?: string | null;
  rating?: number | null;
  reviewsCount?: number | null;
  avatarUrl?: string | null;
  avatar?: string | null;
  coverImage?: string | null;
  specializations?: string[];
};

const keyOf = (slug: string) => decodeURIComponent(slug);

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { lang, slug } = await params;
  const specialist = await loadQuery<Specialist>(specialistQuery(keyOf(slug)));
  if (!specialist) return {};
  const strings = await seoStrings(lang);
  const description = fill((strings.specialist as { description: string }).description, {
    title: specialist.name,
    city: specialist.location,
    rating: specialist.rating ? specialist.rating.toFixed(1) : null,
    reviews: specialist.reviewsCount || null,
  });
  const text = localizeText(specialist.translations, lang, 'bio', specialist.description);
  return pageMetadata({
    lang,
    path: `/specialists/${slug}`,
    title: specialist.name,
    description: text ? `${description}. ${text}` : description,
    images: [specialist.coverImage, specialist.avatarUrl ?? specialist.avatar],
  });
}

export default async function Page({ params }: Params) {
  const { lang, slug } = await params;
  const query = specialistQuery(keyOf(slug));
  const client = await prefetchQueries([query]);

  // A profile that does not exist is a real 404 for search engines.
  if (isMissing(client, query)) notFound();

  const specialist = client.getQueryData(query.queryKey) as Specialist | null;
  const strings = await seoStrings(lang);
  const path = `/${lang}/specialists/${slug}`;

  return (
    <Prefetched client={client}>
      {specialist ? (
        <JsonLd
          data={[
            {
              '@context': 'https://schema.org',
              '@type': 'AutoRepair',
              name: specialist.name,
              description: localizeText(specialist.translations, lang, 'bio', specialist.description) || undefined,
              image: specialist.avatarUrl || specialist.avatar ? absoluteUrl((specialist.avatarUrl || specialist.avatar) as string) : undefined,
              address: addressLd(specialist.location),
              aggregateRating: ratingLd(specialist.rating, specialist.reviewsCount),
              knowsAbout: specialist.specializations?.length ? specialist.specializations : undefined,
              url: absoluteUrl(path),
            },
            breadcrumbLd([
              { name: (strings.home as { title: string }).title, path: `/${lang}` },
              { name: (strings.specialists as { title: string }).title, path: `/${lang}/specialists` },
              { name: specialist.name ?? '', path },
            ]),
          ]}
        />
      ) : null}
      <View />
    </Prefetched>
  );
}
