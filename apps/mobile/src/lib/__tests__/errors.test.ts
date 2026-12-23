import { readableError } from '@/lib/errors';
import { applyLanguage } from '@/lib/i18n';

const OFFLINE = 'Can’t reach the server. Check your connection and try again.';

describe('readableError', () => {
  it('hides platform connection errors, including the hostname', () => {
    for (const reason of [
      'Network request failed',
      'Error: fetch failed: java.net.UnknownHostException: Unable to resolve host "api.example.com"',
      'A server with the specified hostname could not be found.',
      'The request timed out.',
      'Aborted',
    ]) {
      expect(readableError(new Error(reason))).toBe(OFFLINE);
    }
  });

  it('keeps what the server said', () => {
    expect(readableError({ message: 'Sign in first.' })).toBe('Sign in first.');
    applyLanguage('bn');
    expect(readableError({ message: 'Sign in first.' })).toBe('আগে সাইন ইন করুন।');
    applyLanguage('en');
  });

  it('falls back when there is no reason', () => {
    expect(readableError(undefined, 'Not saved.')).toBe('Not saved.');
    expect(readableError(null)).toBe('Something went wrong. Try again.');
  });
});
