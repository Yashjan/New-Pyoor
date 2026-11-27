'use client';

import Link from 'next/link';
import { useRef, useState } from 'react';
import { useCart } from '@/components/providers/CartProvider';
import { flyToBag } from '@/components/sections/Products/flyToBag';
import { SHOP_RENDERS } from '@/lib/commerce/shopRenders';
import { shopHref, shopStill, type ShopFormat, type ShopSalt } from '@/lib/commerce/shop';
import styles from './Shop.module.css';

/**
 * One variant in the shop (a salt's jar, or its pouch): its studio still (transparent, with a
 * soft contact shadow drawn in CSS), name, Hindi name, one line, the format ("1 kg jar"), price
 * and "Add to bag" (that variant; the fly-to-bag arc). The whole card links to the product page
 * with this format chosen (?format=pouch); the button sits above that link.
 */
export function ShopCard({
  salt,
  format,
  as: H = 'h2',
  hidden,
}: {
  salt: ShopSalt;
  format: ShopFormat;
  as?: 'h2' | 'h3';
  hidden?: boolean;
}) {
  const { add } = useCart();
  const [pending, setPending] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  const f = salt.formats[format]!;
  const r = SHOP_RENDERS[`${salt.key}${format === 'pouch' ? '-pouch' : ''}`];
  const id = `card-${salt.handle}-${format}`;

  const onAdd = async () => {
    if (!f.price || pending) return;
    setPending(true);
    flyToBag(img.current);
    try {
      await add(f.variantId, 1, `${salt.title}, ${f.size}`);
    } finally {
      setPending(false);
    }
  };

  return (
    <li className={styles.item} hidden={hidden} data-card={`${salt.key}-${format}`}>
      <article className={styles.card} aria-labelledby={id}>
        <div
          className={styles.media}
          data-format={format}
          style={{ aspectRatio: `${r.width} / ${r.height}` }}
        >
          <span className={styles.shadow} aria-hidden="true" />
          <picture className={styles.pic}>
            <source srcSet={shopStill(salt.key, format, 'avif')} type="image/avif" />
            <img
              ref={img}
              src={shopStill(salt.key, format, 'webp')}
              alt={f.render.alt}
              width={r.width}
              height={r.height}
              sizes="(min-width: 64rem) 30vw, (min-width: 40rem) 46vw, 92vw"
              loading="lazy"
              decoding="async"
            />
          </picture>
        </div>
        <H id={id} className={`py-display ${styles.name}`}>
          <Link className={styles.link} href={shopHref(salt.handle, format)}>
            <span className={styles.nameText}>{salt.title}</span>
            <span className="sr-only">, {f.size}</span>
          </Link>
        </H>
        {salt.hindi && (
          <p className={styles.hindi} lang="hi">
            {salt.hindi}
          </p>
        )}
        <p className={styles.line}>{salt.line}</p>
        <p className={styles.size}>{f.size}</p>
        <div className={styles.buy}>
          <p className={styles.price}>
            <span className="sr-only">Price </span>
            {f.price ?? 'Price coming soon'}
          </p>
          <button
            type="button"
            className={styles.add}
            onClick={onAdd}
            disabled={!f.price}
            aria-busy={pending}
          >
            {f.price ? 'Add to bag' : 'Price coming soon'}
            <span className="sr-only">
              : {salt.title}, {f.size}
            </span>
          </button>
        </div>
      </article>
    </li>
  );
}
