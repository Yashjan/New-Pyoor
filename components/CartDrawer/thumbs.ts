import type { CartLine } from '@/lib/commerce';

/** Line thumbnails: the products section's studio stills (the pouch's for a pouch line). */
export const THUMBS: Record<string, string> = {
  'herbal-black-salt': '/images/renders/black-shop.webp',
  'natural-lake-salt': '/images/renders/lake-shop.webp',
  'the-sambhar-pair': '/images/renders/pair-studio.webp',
  'pink-rock-salt': '/images/renders/pink-shop.webp',
};
export const POUCH_THUMBS: Record<string, string> = {
  'herbal-black-salt': '/images/renders/black-pouch-shop.webp',
  'natural-lake-salt': '/images/renders/lake-pouch-shop.webp',
  'pink-rock-salt': '/images/renders/pink-pouch-shop.webp',
};
/** A salt's refill pouch variant id from its jar's (local-data.ts). */
export const isPouch = (variantId: string) => variantId.endsWith('-pouch-1kg');
export const pouchOf = (jarVariantId: string) => jarVariantId.replace(/-1kg$/, '-pouch-1kg');
export const thumbOf = (line: CartLine) => {
  const h = line.merchandise.product.handle;
  return (isPouch(line.merchandise.variantId) && POUCH_THUMBS[h]) || THUMBS[h];
};
