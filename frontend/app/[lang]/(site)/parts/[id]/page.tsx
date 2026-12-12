import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { localizeText } from '@/lib/localizeText';
import { idFromSlug, partPath } from '@/lib/slug';
import { JsonLd } from '@/ssr/JsonLd';
import { isMissing, loadQuery, Prefetched, prefetchQueries } from '@/ssr/prefetch';
import { partDetailQuery } from '@/ssr/queries';
import { absoluteUrl, breadcrumbLd, fill, offerLd, pageMetadata, priceText, seoStrings } from '@/ssr/seo';

import View from './view';

type Params = { params: Promise<{ lang: string; id: string }> };

type Part = {
  id: string;
  name?: string;
  brand?: string;
  description?: string;
  price?: number;
  currency?: string;
  oemCode?: string;
  condition?: string;
  location?: string;
  image?: string[];
  translations?: unknown;
};

const nameOf = (part: Part, lang: string) => localizeText(part.translations, lang, 'name', part.name);
const cityOf = (part: Part) => (part.location && part.location !== 'N/A' ? part.location : null);

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { lang, id: param } = await params;
  const id = idFromSlug(param);
  const part = await loadQuery<Part>(partDetailQuery(id));
  if (!part) return {};
  const strings = await seoStrings(lang);
  const description = fill((strings.part as { description: string }).description, {
    title: nameOf(part, lang),
    price: priceText(part.price, part.currency, lang),
    city: cityOf(part),
  });
  const text = localizeText(part.translations, lang, 'description', part.description);
  return pageMetadata({
    lang,
    path: partPath(part),
    title: nameOf(part, lang),
    description: text ? `${description}. ${text}` : description,
    images: part.image,
    type: 'article',
  });
}

export default async function Page({ params }: Params) {
  const { lang, id: param } = await params;
  const id = idFromSlug(param);
  const client = await prefetchQueries([partDetailQuery(id)]);

  // A listing that does not exist is a real 404 for search engines.
  if (isMissing(client, partDetailQuery(id))) notFound();

  const part = client.getQueryData(partDetailQuery(id).queryKey) as Part | null;
  const strings = await seoStrings(lang);
  const path = `/${lang}${part ? partPath(part) : `/parts/${id}`}`;

  return (
    <Prefetched client={client}>
      {part ? (
        <JsonLd
          data={[
            {
              '@context': 'https://schema.org',
              '@type': 'Product',
              name: nameOf(part, lang),
              brand: part.brand && part.brand !== 'Unknown' ? { '@type': 'Brand', name: part.brand } : undefined,
              mpn: part.oemCode || undefined,
              description: localizeText(part.translations, lang, 'description', part.description) || undefined,
              image: part.image?.length ? part.image.map(absoluteUrl) : undefined,
              itemCondition:
                part.condition === 'new' ? 'https://schema.org/NewCondition' : part.condition === 'used' ? 'https://schema.org/UsedCondition' : undefined,
              url: absoluteUrl(path),
              offers: offerLd(part.price, part.currency, path),
            },
            breadcrumbLd([
              { name: (strings.home as { title: string }).title, path: `/${lang}` },
              { name: (strings.parts as { title: string }).title, path: `/${lang}/parts` },
              { name: nameOf(part, lang), path },
            ]),
          ]}
        />
      ) : null}
      <View />
    </Prefetched>
  );
}
