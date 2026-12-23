import type { ReactNode } from 'react';

import styles from './sign.module.css';

/** The To-Let board on its two cords. It swings in once, and when nudged. */
export function Sign({ children, tone = 'ink' }: { children: ReactNode; tone?: 'ink' | 'brand' }) {
  return (
    <div className={`${styles.sign} ${styles[tone]}`}>
      <svg className={styles.cords} viewBox="0 0 200 60" preserveAspectRatio="none" aria-hidden="true">
        <path d="M100 7 L32 60 M100 7 L168 60" />
      </svg>
      <span className={styles.nail} />
      <div className={styles.board}>{children}</div>
    </div>
  );
}

export function Lettering() {
  return (
    <span className={styles.lettering}>
      <span lang="en">TO-LET</span>
      <span lang="bn">ভাড়া হবে</span>
    </span>
  );
}
