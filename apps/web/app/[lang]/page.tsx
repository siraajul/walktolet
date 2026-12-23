import { AREAS } from '@walktolet/core/areas';
import { ENOUGH_FOR_TYPICAL, rentsByNeighbourhood } from '@walktolet/core/rents';
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';

import count from '@/art/count.webp';
import crow from '@/art/crow.webp';
import keys from '@/art/keys.webp';
import kite from '@/art/kite.webp';
import look from '@/art/look.webp';
import owner from '@/art/owner.webp';
import rickshaw from '@/art/rickshaw.webp';
import snap from '@/art/snap.webp';
import street from '@/art/street.webp';
import tea from '@/art/tea.webp';
import { FlatCard } from '@/components/flat-card';
import { MoveIn } from '@/components/move-in';
import { QuickSearch } from '@/components/search-form';
import { Lettering } from '@/components/sign';
import { sceneOf } from '@/lib/area-art';
import { area, copyIn, isLanguage, taka } from '@/lib/copy';
import { getFlats } from '@/lib/listings';
import { inBothLanguages } from '@/lib/site';

import styles from './home.module.css';

export const revalidate = 300;

export async function generateMetadata({ params }: PageProps<'/[lang]'>): Promise<Metadata> {
  return { alternates: inBothLanguages((await params).lang) };
}

/** One picture for each step, in the order the copy tells them. */
const PANELS = [look, count, keys];

/** Two cords from one hook, to the corners of whatever hangs below. */
const Cords = () => (
  <svg className={styles.cords} viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    <path d="M50 0 L12 100 M50 0 L88 100" />
  </svg>
);

export default async function Home({ params }: PageProps<'/[lang]'>) {
  const { lang } = await params;
  if (!isLanguage(lang)) notFound();
  const copy = copyIn(lang);
  const { flats, source } = await getFlats();
  const rents = rentsByNeighbourhood(flats);
  const highest = Math.max(...rents.map(({ range }) => range.high.rent));
  const share = (rent: number) => `${(rent / highest) * 100}%`;
  // The next few after the row below, and only when they can really be rented.
  const onTheStreet = source === 'live' ? flats.slice(4, 8) : [];

  return (
    <>
      <section className={styles.hero} data-hero>
        <div className={styles.scene}>
          <Image src={street} alt="" sizes="(width < 52rem) 215vw, 100vw" preload fetchPriority="high" />
          {onTheStreet.length ? (
            <ul className={styles.boards}>
              {onTheStreet.map((flat) => (
                <li key={flat.id}>
                  <Cords />
                  <Link href={`/${lang}/flats/${flat.id}`}>
                    <strong>{taka(lang, flat.rent)}</strong> {area(lang, flat.area)}
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
        <Image src={kite} alt="" sizes="9rem" className={styles.kite} />
        <div className={styles.opening}>
          <h1>{copy.heroTitle}</h1>
          <p>{copy.heroBody}</p>
          <div className={styles.search}>
            <Image src={crow} alt="" sizes="5rem" className={styles.crow} />
            <QuickSearch language={lang} />
          </div>
        </div>
        <div className={styles.road}>
          <div className={styles.ride}>
            <Image src={rickshaw} alt="" sizes="16rem" className={styles.rickshaw} />
          </div>
        </div>
      </section>

      <section className={styles.free}>
        <div className={`wrap ${styles.head}`}>
          <h2>{source === 'down' ? copy.downTitle : copy.latestTitle}</h2>
          {flats.length ? <Link href={`/${lang}/flats`}>{copy.seeAll}</Link> : null}
        </div>
        {source === 'sample' ? <p className="wrap notice">{copy.sampleNotice}</p> : null}
        {source === 'down' ? <p className="wrap muted">{copy.downBody}</p> : null}
        {source === 'live' && !flats.length ? <p className="wrap muted">{copy.noneTitle}</p> : null}
        {flats.length ? (
          <div className={styles.line}>
            <ul>
              {flats.slice(0, 4).map((flat) => (
                <li key={flat.id}>
                  <Cords />
                  <FlatCard flat={flat} language={lang} />
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <section className={styles.story}>
        <h2 className="wrap">{copy.stepsTitle}</h2>
        <ol>
          {copy.steps.map(([title, body], n) => (
            <li key={title}>
              <div className={styles.panel}>
                <Image src={PANELS[n]} alt="" sizes="(width < 52rem) 100vw, 34vw" />
              </div>
              <div className={styles.caption}>
                <h3>{title}</h3>
                <p>{body}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className={styles.cost}>
        <div className={`wrap ${styles.till}`}>
          <div className={styles.words}>
            <h2>{copy.costTitle}</h2>
            <p>{copy.costBody}</p>
          </div>
          <MoveIn language={lang} className={styles.slip} />
        </div>
      </section>

      <section className={`wrap ${styles.gate}`}>
        <div className={styles.snap}>
          <Image src={snap} alt="" sizes="(width < 52rem) 100vw, 46rem" />
          <div className={styles.words}>
            <h2>{copy.snapTitle}</h2>
            <p>{copy.snapBody}</p>
            <p className={styles.where}>{copy.inTheApp}</p>
          </div>
        </div>
        <div className={styles.fresh}>
          <Image src={crow} alt="" sizes="10rem" />
          <div>
            <h2>{copy.freshTitle}</h2>
            <p>{copy.freshBody}</p>
          </div>
        </div>
      </section>

      {rents.length ? (
        <section id="rents" className={`wrap ${styles.rents}`}>
          <div className={styles.words}>
            <h2>{copy.rentsTitle}</h2>
            <p>{copy.rentsBody}</p>
          </div>
          <ul>
            {rents.map(({ key, range }) => {
              const name = area(lang, key.label);
              return (
                <li key={key.label}>
                  <div className={styles.view}>
                    <Image src={sceneOf(key.label)} alt="" sizes="(width < 40rem) 50vw, 19rem" />
                  </div>
                  <h3>
                    {AREAS.some((known) => known.name === key.label) ? (
                      <Link href={`/${lang}/flats?area=${encodeURIComponent(key.label)}`}>{name}</Link>
                    ) : (
                      name
                    )}
                  </h3>
                  <p className={styles.range}>
                    {taka(lang, range.low.rent)}
                    {range.high.rent > range.low.rent ? ` – ${taka(lang, range.high.rent)}` : null}
                  </p>
                  <span className={styles.track} aria-hidden="true">
                    <span
                      style={{ insetInlineStart: share(range.low.rent), inlineSize: share(range.high.rent - range.low.rent) }}
                    />
                  </span>
                  <p className={styles.tally}>
                    {copy.flats(range.count)}
                    {range.count >= ENOUGH_FOR_TYPICAL ? `, ${copy.typical(taka(lang, range.typical))}` : null}
                  </p>
                </li>
              );
            })}
          </ul>
        </section>
      ) : null}

      <section className={styles.asked}>
        <div className="wrap">
          <h2>{copy.askTitle}</h2>
          <div className={styles.answers}>
            {copy.answers.map(([question, answer], n) => (
              <details key={question} name="asked" open={n === 0}>
                <summary>{question}</summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
          <Image src={tea} alt="" sizes="(width < 52rem) 100vw, 44rem" />
        </div>
      </section>

      <section id="owners" className={styles.owners}>
        <div className="wrap">
          <div className={styles.words}>
            <h2>{copy.ownersTitle}</h2>
            <p>{copy.ownersBody}</p>
            <p className={styles.where}>{copy.ownersNote}</p>
            <dl className={styles.phones}>
              {[copy.android, copy.iphone].map((phone) => (
                <div key={phone}>
                  <dt>{phone}</dt>
                  <dd>{copy.soon}</dd>
                </div>
              ))}
            </dl>
          </div>
          <div className={styles.house}>
            <Image src={owner} alt="" sizes="(width < 52rem) 100vw, 46rem" />
            <div className={styles.banner}>
              <Lettering />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
