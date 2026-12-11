import type { Metadata } from 'next';

import { sectionMetadata } from '@/ssr/seo';

import View from './view';

type Params = { params: Promise<{ lang: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { lang } = await params;
  return sectionMetadata(lang, 'sellers', '/sellers');
}

export default function Page() {
  return <View />;
}
