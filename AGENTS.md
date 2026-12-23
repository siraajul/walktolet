# WalkToLet

npm workspaces: `apps/{mobile,web,admin,api}` and `packages/core`. See README.md.

- **No Supabase.** The backend is `apps/api`: our own PostgreSQL and Elasticsearch.
- **Kiri, not Docker.** `kiri compose …`, or `npm run services`.
- `packages/core/src/api.ts` is the contract. Change it first, and the type check
  finds every client that has to follow.
- The API is the only thing that touches the database, and it checks who is
  asking on every route. Clients never decide what somebody may see.
- Every sentence exists in English and Bangla: `apps/web/lib/copy.ts`, and
  `apps/mobile/src/lib/bn.ts`, which also covers what the API says. The dashboard
  is English only.
- `apps/mobile/AGENTS.md` applies in that folder.
