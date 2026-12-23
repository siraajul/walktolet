# WalkToLet

**The To-Let sign, on a map.** Flats to rent in Dhaka, each pinned to the gate
its sign hangs on. In English and Bangla.

| | | Runs on |
| --- | --- | --- |
| [`apps/mobile`](apps/mobile) | The iPhone and Android app | Expo, React Native |
| [`apps/web`](apps/web) | The public website | Next.js, port 3000 |
| [`apps/admin`](apps/admin) | The dashboard for whoever keeps the map honest | Next.js, port 3001 |
| [`apps/api`](apps/api) | The one server all three talk to | Hono on Node, port 4000 |
| [`packages/core`](packages/core) | Rules and colours they share, and what the API says and hears | TypeScript |

Data lives in **PostgreSQL**. **Elasticsearch** does the searching: "2 bed in
Mirpur", "মিরপুরে ২ বেড" and "bannani" all find what was meant. It holds only a
copy. If it goes away the API searches PostgreSQL instead, and it catches up when
it comes back. Photos live in Cloudflare R2.

## Run it

You need Node 22 or newer and [Kiri](https://runkiri.com), which runs the
database and the search engine.

```bash
npm install
npm run services                       # PostgreSQL and Elasticsearch, in Kiri
npm run api                            # leave running; creates the tables itself
npm run seed                           # twelve sample flats, into an empty database
npm run web                            # http://localhost:3000
npm run admin                          # http://localhost:3001
npm run make-admin -- you@example.com  # a dashboard account, with its password
```

The phone app needs a development build first. See
[apps/mobile](apps/mobile/README.md).

`kiri compose stop` stops the services and keeps the data.

## Check it

```bash
npm run typecheck
npm run lint
npm test          # the API's tests need the services running; they use their own database
```

## Put it online

Nothing here deploys itself. Each program reads its settings from the
environment, described in its `.env.example`:

- **API**: `DATABASE_URL`, `ELASTICSEARCH_URL`, and optionally the photo bucket
  and Google sign-in. Tables are brought up to date each time it starts.
- **Website and dashboard**: `API_URL` and `SITE_URL`. Set them for the build too.
- **App**: `extra.apiUrl` in `apps/mobile/app.json`.

`compose.yml` is for your own computer: its password is public and Elasticsearch
has none.
