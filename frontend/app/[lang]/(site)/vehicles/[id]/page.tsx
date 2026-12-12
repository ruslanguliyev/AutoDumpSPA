import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { localizeText } from '@/lib/localizeText';
import { idFromSlug, vehiclePath } from '@/lib/slug';
import { JsonLd } from '@/ssr/JsonLd';
import { isMissing, loadQuery, Prefetched, prefetchQueries } from '@/ssr/prefetch';
import { autoDetailQuery } from '@/ssr/queries';
import { absoluteUrl, breadcrumbLd, fill, kmText, offerLd, pageMetadata, priceText, seoStrings } from '@/ssr/seo';

import View from './view';

type Params = { params: Promise<{ lang: string; id: string }> };

type Vehicle = {
  id: string;
  brand?: string;
  model?: string;
  version?: string | null;
  year?: number;
  mileage?: number | null;
  price?: number | null;
  currency?: string;
  location?: string | null;
  description?: string | null;
  translations?: unknown;
  imageUrls?: string[];
  purpose?: string;
  fuel?: string | null;
  transmission?: string | null;
  color?: string | null;
  bodyType?: string | null;
  vin?: string | null;
  condition?: string | null;
  seller?: { name?: string | null } | null;
};

const titleOf = (car: Vehicle) => [car.brand, car.model, car.year].filter(Boolean).join(' ');

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { lang, id: param } = await params;
  const id = idFromSlug(param);
  const car = await loadQuery<Vehicle>(autoDetailQuery(id));
  if (!car) return {};
  const strings = await seoStrings(lang);
  const isRent = car.purpose === 'RENT';
  const template = (strings[isRent ? 'rental' : 'vehicle'] as { description: string }).description;
  const description = fill(template, {
    title: [car.brand, car.model, car.version].filter(Boolean).join(' '),
    year: car.year,
    mileage: kmText(car.mileage, lang),
    price: priceText(car.price, car.currency, lang),
    city: car.location,
  });
  const text = localizeText(car.translations, lang, 'description', car.description);
  return pageMetadata({
    lang,
    path: vehiclePath(car),
    title: titleOf(car),
    description: text ? `${description}. ${text}` : description,
    images: car.imageUrls,
    type: 'article',
  });
}

export default async function Page({ params }: Params) {
  const { lang, id: param } = await params;
  const id = idFromSlug(param);
  const client = await prefetchQueries([autoDetailQuery(id)]);

  // A listing that does not exist is a real 404 for search engines.
  if (isMissing(client, autoDetailQuery(id))) notFound();

  const car = client.getQueryData(autoDetailQuery(id).queryKey) as Vehicle | null;
  const strings = await seoStrings(lang);
  const section = car?.purpose === 'RENT' ? 'rent' : 'cars';
  const path = `/${lang}${car ? vehiclePath(car) : `/vehicles/${id}`}`;

  return (
    <Prefetched client={client}>
      {car ? (
        <JsonLd
          data={[
            {
              '@context': 'https://schema.org',
              '@type': 'Car',
              name: titleOf(car),
              brand: car.brand ? { '@type': 'Brand', name: car.brand } : undefined,
              model: car.model,
              vehicleModelDate: car.year ? String(car.year) : undefined,
              mileageFromOdometer:
                car.mileage != null ? { '@type': 'QuantitativeValue', value: car.mileage, unitCode: 'KMT' } : undefined,
              fuelType: car.fuel ?? undefined,
              vehicleTransmission: car.transmission ?? undefined,
              color: car.color ?? undefined,
              bodyType: car.bodyType ?? undefined,
              vehicleIdentificationNumber: car.vin ?? undefined,
              itemCondition:
                car.condition === 'new' ? 'https://schema.org/NewCondition' : 'https://schema.org/UsedCondition',
              description: localizeText(car.translations, lang, 'description', car.description) || undefined,
              image: car.imageUrls?.length ? car.imageUrls.map(absoluteUrl) : undefined,
              url: absoluteUrl(path),
              offers: car.purpose === 'RENT' ? undefined : offerLd(car.price, car.currency, path),
            },
            breadcrumbLd([
              { name: (strings.home as { title: string }).title, path: `/${lang}` },
              { name: (strings[section] as { title: string }).title, path: `/${lang}/${section === 'rent' ? 'rent' : 'cars'}` },
              { name: titleOf(car), path },
            ]),
          ]}
        />
      ) : null}
      <View />
    </Prefetched>
  );
}
