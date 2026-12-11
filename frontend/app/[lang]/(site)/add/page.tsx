import { privateMetadata } from '@/ssr/seo';

import View from './view';

// Account and payment pages stay out of search results.
export const metadata = privateMetadata();

export default function Page() {
  return <View />;
}
