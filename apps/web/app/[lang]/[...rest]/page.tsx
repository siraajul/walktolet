import { notFound } from 'next/navigation';

/** Gives an unknown address the site's own "come down" page. */
export default function Unknown() {
  notFound();
}
