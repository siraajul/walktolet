import Link from 'next/link';

import { area, copyIn, freshness, type Language, taka } from '@/lib/copy';
import type { Flat } from '@/lib/listings';

import { Facade } from './facade';
import styles from './flat-card.module.css';

export function Photo({ flat, size }: { flat: Flat; size: 'full' | 'thumb' }) {
  if (!flat.photo) return <Facade id={flat.id} />;
  // Already resized by the phone that uploaded it, so it is served as it is.
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={flat.photo[size]} alt="" loading={size === 'thumb' ? 'lazy' : 'eager'} decoding="async" />;
}

export function Tenant({ flat, language }: { flat: Flat; language: Language }) {
  const copy = copyIn(language);
  if (flat.tenantType === 'any') return null;
  return <span className={`${styles.tag} ${styles[flat.tenantType]}`}>{copy[flat.tenantType]}</span>;
}

export function FlatCard({ flat, language }: { flat: Flat; language: Language }) {
  const copy = copyIn(language);
  const fresh = freshness(copy, flat);
  return (
    <article className={styles.card}>
      <div className={styles.photo}>
        <Photo flat={flat} size="thumb" />
      </div>
      <div className={styles.body}>
        <p className={styles.rent}>
          {taka(language, flat.rent)} <span>{copy.aMonth}</span>
        </p>
        <h3 className={styles.place}>
          <Link href={`/${language}/flats/${flat.id}`}>{area(language, flat.area)}</Link>
        </h3>
        <p className={styles.facts}>
          {copy.beds(flat.beds)} · {copy.baths(flat.baths)}
          {flat.sizeSqft ? ` · ${copy.sqft(taka(language, flat.sizeSqft).slice(1))}` : null}
        </p>
        <p className={styles.foot}>
          <Tenant flat={flat} language={language} />
          {fresh.fresh ? <span className={styles.fresh}>{fresh.text}</span> : null}
        </p>
      </div>
    </article>
  );
}
