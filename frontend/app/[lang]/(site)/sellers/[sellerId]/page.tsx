import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { hasPublicSellerPage, normalizeSellerType } from '@/shared/utils/sellerType';
import { JsonLd } from '@/ssr/JsonLd';
import { isMissing, loadQuery, Prefetched, prefetchQueries } from '@/ssr/prefetch';
import { sellerPartsQuery, sellerQuery, sellerVehiclesQuery } from '@/ssr/queries';
import { absoluteUrl, addressLd, breadcrumbLd, fill, pageMetadata, ratingLd, seoStrings } from '@/ssr/seo';

import View from './view';

type Params = { params: Promise<{ lang: string; sellerId: string }> };

type Seller = {
  id: string;
  type?: string;
  name?: string;
  city?: string | null;
  phone?: string | null;
  rating?: number | null;
  reviewsCount?: number | null;
  listingsCount?: number | null;
};

// /dealers/<id> shows the same page; both point search engines to /sellers/<id>.
export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { lang, sellerId } = await params;
  const seller = await loadQuery<Seller>(sellerQuery(sellerId));
  if (!seller) return {};
  const strings = await seoStrings(lang);
  const description = fill((strings.seller as { description: string }).description, {
    title: seller.name,
    city: seller.city,
    listings: seller.listingsCount ?? null,
  });
  return pageMetadata({
    lang,
    path: `/sellers/${sellerId}`,
    title: seller.name,
    description,
    // A private seller has no public profile: keep it out of search results.
    noindex: !hasPublicSellerPage(seller.type),
  });
}

export default async function Page({ params }: Params) {
  const { lang, sellerId } = await params;
  const client = await prefetchQueries([sellerQuery(sellerId), sellerVehiclesQuery(sellerId), sellerPartsQuery(sellerId)]);

  if (isMissing(client, sellerQuery(sellerId))) notFound();

  const seller = client.getQueryData(sellerQuery(sellerId).queryKey) as Seller | null;
  const strings = await seoStrings(lang);
  const path = `/${lang}/sellers/${sellerId}`;
  const isPublic = Boolean(seller && hasPublicSellerPage(seller.type));

  return (
    <Prefetched client={client}>
      {seller && isPublic ? (
        <JsonLd
          data={[
            {
              '@context': 'https://schema.org',
              '@type': normalizeSellerType(seller.type) === 'parts' ? 'AutoPartsStore' : 'AutoDealer',
              name: seller.name,
              telephone: seller.phone ?? undefined,
              address: addressLd(seller.city),
              aggregateRating: ratingLd(seller.rating, seller.reviewsCount),
              url: absoluteUrl(path),
            },
            breadcrumbLd([
              { name: (strings.home as { title: string }).title, path: `/${lang}` },
              { name: (strings.sellers as { title: string }).title, path: `/${lang}/sellers` },
              { name: seller.name ?? '', path },
            ]),
          ]}
        />
      ) : null}
      <View />
    </Prefetched>
  );
}
