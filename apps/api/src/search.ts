import { createHash } from 'node:crypto';

import type { Flat, FlatSearch } from '@walktolet/core/api';
import { areaNameIn } from '@walktolet/core/format';

import { config } from './config';
import { sql } from './db';
import { openFlats } from './flats';

/**
 * Finding flats. Elasticsearch decides which ones and in what order; what is
 * sent back is then read from PostgreSQL, so a flat let a second ago is never
 * shown even if the index has not caught up.
 */

/** People write the same thing in two scripts and several spellings. */
const SYNONYMS = [
  'flat, apartment, apt, basa, basha, বাসা, ফ্ল্যাট',
  'bed, beds, bedroom, bedrooms, room, rooms, রুম, বেড',
  'family, ফ্যামিলি, পরিবার',
  'bachelor, bachelors, mess, ব্যাচেলর, মেস',
  'sublet, সাবলেট',
  'lift, elevator, লিফট',
  'parking, garage, গ্যারেজ, পার্কিং',
];

const SMALL_WORDS = 'a an and at by for in near of on or the to with এ তে ও'.split(' ');

const index = {
  settings: {
    number_of_shards: 1,
    number_of_replicas: 0,
    analysis: {
      filter: {
        same_thing: { type: 'synonym_graph', synonyms: SYNONYMS },
        // "2 bed in Mirpur" is about beds and Mirpur.
        small_words: { type: 'stop', stopwords: SMALL_WORDS },
      },
      analyzer: Object.fromEntries(
        [
          ['flat_text', []],
          ['flat_search', ['small_words', 'same_thing']],
        ].map(([name, extra]) => [
          name,
          {
            type: 'custom',
            tokenizer: 'standard',
            // decimal_digit makes ১০ and 10 one word.
            filter: ['lowercase', 'decimal_digit', 'indic_normalization', 'bengali_normalization', 'asciifolding', ...extra],
          },
        ])
      ),
    },
  },
  mappings: {
    dynamic: 'strict',
    properties: {
      words: { type: 'text', analyzer: 'flat_text', search_analyzer: 'flat_search' },
      area: { type: 'text', analyzer: 'flat_text', search_analyzer: 'flat_search' },
      tenantType: { type: 'keyword' },
      rent: { type: 'integer' },
      beds: { type: 'integer' },
      advanceMonths: { type: 'integer' },
      pin: { type: 'geo_point' },
      confirmedAt: { type: 'date' },
    },
  },
};

/** Named after what is in it, so changing the above builds a new index. */
export const INDEX = `${config.indexPrefix}-${createHash('sha256').update(JSON.stringify(index)).digest('hex').slice(0, 8)}`;

export async function elastic<T>(method: string, path: string, body?: unknown): Promise<T> {
  const response = await fetch(`${config.elasticUrl}/${path}`, {
    method,
    headers: {
      'Content-Type': typeof body === 'string' ? 'application/x-ndjson' : 'application/json',
      ...(config.elasticKey ? { Authorization: `ApiKey ${config.elasticKey}` } : {}),
    },
    body: body === undefined || typeof body === 'string' ? body : JSON.stringify(body),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw new Error(`Elasticsearch answered ${response.status}: ${(await response.text()).slice(0, 300)}`);
  return (await response.json()) as T;
}

let prepared = false;

/** Creates the index if it is not there, and queues every flat to fill it. */
async function prepare() {
  if (prepared) return;
  const there = await fetch(`${config.elasticUrl}/${INDEX}`, {
    method: 'HEAD',
    headers: config.elasticKey ? { Authorization: `ApiKey ${config.elasticKey}` } : {},
    signal: AbortSignal.timeout(5000),
  });
  if (there.status === 404) {
    // Queued first: if creating the index then fails, the queue simply waits.
    await sql`insert into search_queue (listing_id) select id from listings on conflict do nothing`;
    await elastic('PUT', INDEX, index);
  } else if (!there.ok) {
    throw new Error(`Elasticsearch answered ${there.status}`);
  }
  prepared = true;
}

const TENANTS = { family: 'family', bachelor: 'bachelor', any: 'family bachelor' };

const toDocument = (flat: Flat) => {
  const area = `${flat.area} ${areaNameIn('bn', flat.area) ?? ''}`;
  return {
    area,
    words: `${flat.title} ${area} ${flat.beds} bed ${TENANTS[flat.tenantType]}`,
    tenantType: flat.tenantType,
    rent: flat.rent,
    beds: flat.beds,
    advanceMonths: flat.advanceMonths,
    pin: { lat: flat.lat, lon: flat.lng },
    confirmedAt: flat.confirmedAt,
  };
};

/**
 * Copies queued changes into the index. A batch leaves the queue only if
 * Elasticsearch took it, and a second server skips the rows this one holds.
 */
export async function catchUp(): Promise<number> {
  await prepare();
  let total = 0;
  for (;;) {
    const done = await sql.begin(async (tx) => {
      const queued = await tx<{ listingId: string }[]>`
        delete from search_queue where listing_id in (
          select listing_id from search_queue order by queued_at limit 500 for update skip locked
        ) returning listing_id`;
      if (!queued.length) return 0;

      const ids = queued.map(({ listingId }) => listingId);
      const open = new Map((await openFlats(ids)).map((flat) => [flat.id, flat]));
      const lines = ids.flatMap((_id): object[] => {
        const flat = open.get(_id);
        return flat ? [{ index: { _id } }, toDocument(flat)] : [{ delete: { _id } }];
      });
      type Bulk = { items: Record<string, { status: number; error?: unknown }>[] };
      const { items } = await elastic<Bulk>(
        'POST',
        `${INDEX}/_bulk?refresh=true`,
        lines.map((line) => JSON.stringify(line)).join('\n') + '\n'
      );
      // Deleting what was never there answers 404, which is fine.
      const failed = items.flatMap((item) => Object.values(item)).find(({ error }) => error);
      if (failed) throw new Error(`Elasticsearch refused a flat: ${JSON.stringify(failed.error).slice(0, 300)}`);
      return ids.length;
    });
    total += done;
    if (!done) return total;
  }
}

let running: Promise<void> | null = null;
let again = false;

/** Called after every change and on a timer. Never fails the request it follows. */
export function catchUpSoon(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    do {
      again = false;
      await catchUp();
    } while (again);
  })()
    .catch((failure: unknown) => {
      prepared = false;
      console.warn('Search is behind:', failure instanceof Error ? failure.message : failure);
    })
    .finally(() => {
      running = null;
    });
  return running;
}

const MOST = 1000;

function toQuery(search: FlatSearch) {
  const filter: object[] = [];
  if (search.tenantType && search.tenantType !== 'any') filter.push({ terms: { tenantType: [search.tenantType, 'any'] } });
  if (search.maxRent) filter.push({ range: { rent: { lte: search.maxRent } } });
  if (search.minBeds) filter.push({ range: { beds: { gte: search.minBeds } } });
  if (search.lowAdvance) filter.push({ range: { advanceMonths: { lte: 1 } } });

  const near = search.lat !== undefined && search.lng !== undefined ? { lat: search.lat, lon: search.lng } : null;
  if (near && search.km) filter.push({ geo_distance: { distance: `${search.km}km`, pin: near } });

  const newest = { confirmedAt: 'desc' };
  return {
    size: Math.min(search.limit ?? MOST, MOST),
    _source: false,
    query: {
      bool: {
        filter,
        // Every word has to match. Either the last one is unfinished, or any of
        // them may hold a slip of the finger. The area counts for more.
        must: search.q
          ? [
              {
                dis_max: {
                  queries: [
                    { match_bool_prefix: { words: { query: search.q, operator: 'and' } } },
                    { match: { words: { query: search.q, operator: 'and', fuzziness: 'AUTO', prefix_length: 1 } } },
                  ],
                },
              },
            ]
          : [],
        should: search.q ? [{ match: { area: { query: search.q, boost: 2 } } }] : [],
      },
    },
    sort: near ? [{ _geo_distance: { pin: near, order: 'asc' } }] : search.q ? ['_score', newest] : [newest],
  };
}

/** Slower and stricter about spelling, for the minutes Elasticsearch is away. */
async function searchDatabase(search: FlatSearch): Promise<string[]> {
  // From the start of a word, and numbers whole: 2 is not in "Mirpur 12".
  const words = (search.q ?? '')
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word && !SMALL_WORDS.includes(word))
    .map((word) => (/^\d+$/.test(word) ? ` ${word} ` : ` ${word}`));
  const { lat, lng } = search;
  // Dhaka is small enough that a flat map is within metres.
  const metres =
    lat !== undefined && lng !== undefined
      ? sql`sqrt(power((b.lat - ${lat}) * 111320, 2) + power((b.lng - ${lng}) * 111320 * cos(radians(${lat})), 2))`
      : null;

  const rows = await sql<{ id: string }[]>`
    select l.id from listings l join buildings b on b.id = l.building_id
     where l.status = 'available'
       ${search.tenantType && search.tenantType !== 'any' ? sql`and l.tenant_type in (${search.tenantType}, 'any')` : sql``}
       ${search.maxRent ? sql`and l.rent <= ${search.maxRent}` : sql``}
       ${search.minBeds ? sql`and l.beds >= ${search.minBeds}` : sql``}
       ${search.lowAdvance ? sql`and l.advance_months <= 1` : sql``}
       ${metres && search.km ? sql`and ${metres} <= ${search.km * 1000}` : sql``}
       and not exists (
         select 1 from unnest(${words}::text[]) word
          where strpos(lower(concat_ws(' ', '', l.title, b.area, l.beds, 'bed', l.tenant_type, '')), word) = 0
       )
     order by ${metres ?? sql`l.confirmed_at desc`}
     limit ${Math.min(search.limit ?? MOST, MOST)}`;
  return rows.map(({ id }) => id);
}

export async function searchFlats(search: FlatSearch): Promise<Flat[]> {
  let ids: string[];
  try {
    const { hits } = await elastic<{ hits: { hits: { _id: string }[] } }>('POST', `${INDEX}/_search`, toQuery(search));
    ids = hits.hits.map(({ _id }) => _id);
  } catch (failure) {
    console.warn('Searching the database instead:', failure instanceof Error ? failure.message : failure);
    ids = await searchDatabase(search);
  }
  return openFlats(ids);
}
