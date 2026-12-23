import { type Listing, moveInCost } from '@walktolet/core/listings';

import { copyIn, type Language, taka } from '@/lib/copy';

import styles from './receipt.module.css';

/** What a renter hands over on the first day, line by line. */
export function Receipt({
  listing,
  language,
  title,
}: {
  listing: Pick<Listing, 'rent' | 'advanceMonths' | 'serviceCharge'>;
  language: Language;
  title: string;
}) {
  const copy = copyIn(language);
  const months = listing.advanceMonths ?? 0;
  return (
    <section className={styles.receipt}>
      <h2 className={styles.title}>{title}</h2>
      <dl>
        <div>
          <dt>{copy.firstMonth}</dt>
          <dd>{taka(language, listing.rent)}</dd>
        </div>
        {months ? (
          <div>
            <dt>{copy.advance(months)}</dt>
            <dd>{taka(language, months * listing.rent)}</dd>
          </div>
        ) : null}
        {listing.serviceCharge ? (
          <div>
            <dt>{copy.service}</dt>
            <dd>{taka(language, listing.serviceCharge)}</dd>
          </div>
        ) : null}
        <div className={styles.total}>
          <dt>{copy.total}</dt>
          <dd>{taka(language, moveInCost(listing))}</dd>
        </div>
      </dl>
      {months > 1 ? <p className={styles.note}>{copy.advanceLaw}</p> : null}
    </section>
  );
}
