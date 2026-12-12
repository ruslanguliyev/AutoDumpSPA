/** Next.js imports images as `{ src, width, height }`; components want the URL. */
export const assetUrl = (asset: string | { src: string }): string =>
  typeof asset === 'string' ? asset : asset.src;
