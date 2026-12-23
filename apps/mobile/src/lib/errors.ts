import { t } from '@/lib/i18n';

/**
 * A failure in words the person holding the phone can act on.
 *
 * A dropped connection surfaces as a platform exception, hostname and all.
 * Anything the server itself said is passed on, in the reader's language: it is
 * written for them and there is nothing better to say.
 */
export function readableError(failure: unknown, fallback = t('Something went wrong. Try again.')): string {
  const reason =
    typeof failure === 'string'
      ? failure
      : typeof failure === 'object' && failure !== null && 'message' in failure
        ? String(failure.message)
        : '';

  if (!reason) return fallback;
  if (/network|fetch|abort|cancel|unknownhost|resolve host|hostname|timed? ?out|socket|offline/i.test(reason)) {
    return t('Can’t reach the server. Check your connection and try again.');
  }
  return t(reason);
}
