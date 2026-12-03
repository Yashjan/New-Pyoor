import type { StripSalt } from '@/components/recipes/SaltStrip';
import { getProduct } from '@/lib/commerce';
import { formatPrice } from '@/lib/format';

/** The shop's crisp stills (tools/3d/render_shop.mjs): transparent, 1200 × 1600. */
const STILLS: Record<string, { url: string; alt: string }> = {
  'herbal-black-salt': {
    url: '/images/renders/black-shop.webp',
    alt: 'Pyoor Herbal Black Salt in its 1 kg jar',
  },
  'natural-lake-salt': {
    url: '/images/renders/lake-shop.webp',
    alt: 'Pyoor Natural Lake Salt in its 1 kg jar',
  },
  'pink-rock-salt': {
    url: '/images/renders/pink-shop.webp',
    alt: 'Pyoor Pink Rock Salt in its 1 kg jar',
  },
};

/**
 * The salts' rows for a SaltStrip: image (the shop's still; the product photo for a salt without
 * one), Jar · Pouch, price (null: not addable).
 */
export async function stripSalts(handles: readonly string[]): Promise<StripSalt[]> {
  const out: StripSalt[] = [];
  for (const handle of handles) {
    const p = await getProduct(handle);
    if (!p) continue;
    const fmt = (v: (typeof p.variants)[number]) => ({
      id: v.id,
      size: v.title,
      price: v.price && v.availableForSale ? formatPrice(v.price) : null,
    });
    const [jar, pouch] = p.variants;
    if (!jar) continue;
    out.push({
      handle,
      title: p.title,
      image: STILLS[handle] ?? {
        url: p.featuredImage?.url ?? '',
        alt: p.featuredImage?.alt ?? '',
      },
      jar: fmt(jar),
      pouch: pouch ? fmt(pouch) : undefined,
    });
  }
  return out;
}
