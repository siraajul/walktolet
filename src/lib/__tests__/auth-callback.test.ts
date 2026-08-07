import { parseAuthTokens } from '@/lib/auth-callback';

/**
 * The link that arrives from a confirmation email is the only thing standing
 * between a new account and a usable session, and it is awkward to exercise by
 * hand — it needs a real inbox. These pin the parsing.
 */
describe('parseAuthTokens', () => {
  it('reads tokens from the URL fragment', () => {
    const tokens = parseAuthTokens(
      'walktolet://auth-callback#access_token=abc.def&refresh_token=xyz&token_type=bearer'
    );

    expect(tokens).toEqual({ access: 'abc.def', refresh: 'xyz' });
  });

  it('accepts them in the query string too', () => {
    // Not every provider uses a fragment, and a link that silently does
    // nothing is indistinguishable from a broken one.
    const tokens = parseAuthTokens(
      'walktolet://auth-callback?access_token=abc&refresh_token=xyz'
    );

    expect(tokens).toEqual({ access: 'abc', refresh: 'xyz' });
  });

  it('ignores a link with no tokens', () => {
    expect(parseAuthTokens('walktolet://listing/123')).toBeNull();
  });

  it('ignores a half-complete link rather than setting a broken session', () => {
    expect(parseAuthTokens('walktolet://auth-callback#access_token=abc')).toBeNull();
  });

  it('survives an error redirect', () => {
    expect(
      parseAuthTokens('walktolet://auth-callback#error=access_denied&error_code=otp_expired')
    ).toBeNull();
  });
});
