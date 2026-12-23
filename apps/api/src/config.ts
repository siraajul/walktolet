const env = process.env;
const production = env.NODE_ENV === 'production';

/** Local defaults are for a laptop. A server that forgot a setting must stop. */
function setting(name: string, local: string): string {
  const value = env[name];
  if (value) return value;
  if (production) throw new Error(`${name} is not set`);
  return local;
}

const { R2_ACCOUNT_ID, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = env;

export const config = {
  production,
  port: Number(env.PORT ?? 4000),
  trustProxy: env.TRUST_PROXY === '1',
  databaseUrl: setting('DATABASE_URL', 'postgres://walktolet:walktolet@127.0.0.1:5434/walktolet'),
  elasticUrl: setting('ELASTICSEARCH_URL', 'http://127.0.0.1:9201').replace(/\/$/, ''),
  elasticKey: env.ELASTICSEARCH_API_KEY,
  indexPrefix: env.SEARCH_INDEX ?? 'walktolet-flats',
  googleClientIds: (env.GOOGLE_CLIENT_IDS ?? '').split(',').map((id) => id.trim()).filter(Boolean),
  photosUrl: env.R2_PUBLIC_URL?.replace(/\/$/, ''),
  r2:
    R2_ACCOUNT_ID && R2_BUCKET && R2_ACCESS_KEY_ID && R2_SECRET_ACCESS_KEY
      ? {
          bucketUrl: `https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${R2_BUCKET}`,
          accessKeyId: R2_ACCESS_KEY_ID,
          secretAccessKey: R2_SECRET_ACCESS_KEY,
        }
      : null,
};
