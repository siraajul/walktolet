import type { ContentfulStatusCode } from 'hono/utils/http-status';

/** A failure to tell the caller about, in words they can act on. */
export class Problem extends Error {
  constructor(
    readonly status: ContentfulStatusCode,
    message: string
  ) {
    super(message);
  }
}
