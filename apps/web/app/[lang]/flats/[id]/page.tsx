import { fairness } from '@walktolet/core/fairness';
import { isDirectFromOwner } from '@walktolet/core/listings';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import { Photo, Tenant } from '@/components/flat-card';
import { FlatMap } from '@/components/flat-map';
import { Receipt } from '@/components/receipt';
import { area, copyIn, dateIn, freshness, isLanguage, taka } from '@/lib/copy';
import { getFlats } from '@/lib/listings';
import { inBothLanguages, preview } from '@/lib/site';

import styles from './flat.module.css';

export async function generateMetadata({ params }: PageProps<'/[lang]/flats/[id]'>): Promise<Metadata> {
  const { lang, id } = await params;
  const flat = (await getFlats()).flats.find((candidate) => candidate.id === id);
  if (!flat || !isLanguage(lang)) return {};
  const copy = copyIn(lang);
  const place = area(lang, flat.area);
  const title = `${copy.beds(flat.beds)}, ${place}, ${taka(lang, flat.rent)}`;
  return {
    title,
    description: `${flat.title}. ${copy.beds(flat.beds)}, ${copy.baths(flat.baths)}, ${place}.`,
    alternates: inBothLanguages(lang, `/flats/${id}`),
    openGraph: { title, images: [flat.photo?.full ?? preview] },
  };
}

export default async function FlatPage({ params }: PageProps<'/[lang]/flats/[id]'>) {
  const { lang, id } = await params;
  if (!isLanguage(lang)) notFound();
  const copy = copyIn(lang);
  const { flats, source } = await getFlats();
  const flat = flats.find((candidate) => candidate.id === id);

  if (!flat) {
    // Not loaded is not the same as rented out.
    if (source !== 'down') notFound();
    return (
      <div className={`wrap ${styles.down}`}>
        <h1>{copy.downTitle}</h1>
        <p className="muted">{copy.downBody}</p>
      </div>
    );
  }

  const place = area(lang, flat.area);
  const fresh = freshness(copy, flat);
  const fair = fairness(flat, flats);
  const beds = copy.beds(flat.beds);

  return (
    <article className={`wrap ${styles.page}`}>
      <Link href={`/${lang}/flats`} className={styles.back}>
        {copy.back}
      </Link>
      <div className={styles.main}>
        <div className={styles.photo}>
          <Photo flat={flat} size="full" />
        </div>
        <header className={styles.head}>
          <p className={styles.rent}>
            {taka(lang, flat.rent)} <span>{copy.aMonth}</span>
          </p>
          <h1>{flat.title}</h1>
          <p className="muted">{place}</p>
          <p className={styles.tags}>
            <Tenant flat={flat} language={lang} />
            {isDirectFromOwner(flat) ? <span>{copy.noBroker}</span> : null}
          </p>
        </header>

        <ul className={styles.facts}>
          <li>{beds}</li>
          <li>{copy.baths(flat.baths)}</li>
          {flat.sizeSqft ? <li>{copy.sqft(taka(lang, flat.sizeSqft).slice(1))}</li> : null}
          {flat.floor ? <li>{copy.floor(flat.floor)}</li> : null}
          {flat.availableFrom && new Date(flat.availableFrom) > new Date() ? (
            <li>{copy.from(dateIn(lang, flat.availableFrom))}</li>
          ) : null}
        </ul>

        {fair ? (
          <section className={styles.fair}>
            {/* Judged only against its own area. Across the city it is a fact, not a verdict. */}
            <h2 data-verdict={fair.area ? fair.verdict : 'usual'}>
              {fair.verdict === 'usual'
                ? copy.fairUsual
                : (fair.verdict === 'below' ? copy.fairBelow : copy.fairAbove)(taka(lang, fair.gap))}
            </h2>
            <p className="muted">
              {fair.area
                ? copy.fairNear(fair.range.count, beds, area(lang, fair.area), taka(lang, fair.range.typical))
                : copy.fairCity(fair.range.count, beds, taka(lang, fair.range.typical))}
            </p>
          </section>
        ) : null}

        <section>
          <h2 className={styles.title}>{copy.whereTitle}</h2>
          <div className={styles.map}>
            <FlatMap
              label={copy.whereTitle}
              pins={[{ id, lat: flat.lat, lng: flat.lng, label: taka(lang, flat.rent), name: place }]}
            />
          </div>
        </section>
      </div>

      <aside className={styles.side}>
        <Receipt listing={flat} language={lang} title={copy.moveIn} />
        <p className={fresh.fresh ? styles.fresh : styles.stale}>{fresh.text}</p>
        {source === 'sample' ? (
          <p className="notice">{copy.callSample}</p>
        ) : (
          <a className="button" href={`tel:${flat.contact}`}>
            {copy.call}
          </a>
        )}
        <div className={styles.more}>
          <a
            className="button quiet"
            href={`https://www.google.com/maps/dir/?api=1&destination=${flat.lat},${flat.lng}&travelmode=walking`}>
            {copy.walk}
          </a>
          <a className="button quiet" href={`walktolet://listing/${flat.id}`}>
            {copy.openApp}
          </a>
        </div>
      </aside>
    </article>
  );
}
