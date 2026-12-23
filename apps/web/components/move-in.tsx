'use client';

import { useId, useState } from 'react';

import { copyIn, type Language, taka } from '@/lib/copy';

import styles from './move-in.module.css';
import { Receipt } from './receipt';

const MONTHS = [1, 2, 3];
const SERVICE = 1200;

/** Somebody's own numbers, on the slip every flat comes with. */
export function MoveIn({ language, className }: { language: Language; className: string }) {
  const copy = copyIn(language);
  const [rent, setRent] = useState(18000);
  const [advanceMonths, setMonths] = useState(2);
  const id = useId();
  return (
    <>
      <div className={styles.controls}>
        <label className={styles.rent}>
          <span>{copy.rentInMind}</span>
          <output htmlFor={id}>{taka(language, rent)}</output>
          <input
            id={id}
            type="range"
            min={5000}
            max={80000}
            step={1000}
            value={rent}
            aria-valuetext={taka(language, rent)}
            onChange={(event) => setRent(Number(event.target.value))}
          />
        </label>
        <fieldset className={styles.months}>
          <legend>{copy.advanceAsked}</legend>
          {MONTHS.map((n) => (
            <label key={n}>
              <input type="radio" name={id} checked={n === advanceMonths} onChange={() => setMonths(n)} />
              <span>{copy.months(n)}</span>
            </label>
          ))}
        </fieldset>
      </div>
      <div className={className}>
        <Receipt language={language} title={copy.costExample} listing={{ rent, advanceMonths, serviceCharge: SERVICE }} />
      </div>
    </>
  );
}
