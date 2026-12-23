import assert from 'node:assert/strict';
import { after, before, beforeEach, mock, test } from 'node:test';

import type { Flat, Mine, NewFlat, Session } from '@walktolet/core/api';
import postgres from 'postgres';

// A database and an index of their own, so a run never touches sample data.
const SERVER = 'postgres://walktolet:walktolet@127.0.0.1:5434';
const setup = postgres(`${SERVER}/walktolet`, { onnotice: () => {} });
await setup`drop database if exists walktolet_test with (force)`;
await setup`create database walktolet_test`;
await setup.end();
Object.assign(process.env, {
  DATABASE_URL: `${SERVER}/walktolet_test`,
  SEARCH_INDEX: 'walktolet-test',
  GOOGLE_CLIENT_IDS: 'our-app',
});

const { app } = await import('../src/app');
const { migrate, sql } = await import('../src/db');
const { config } = await import('../src/config');
const { hashPassword } = await import('../src/passwords');
const { catchUp, elastic, INDEX } = await import('../src/search');

before(async () => {
  await migrate();
  await elastic('DELETE', `${INDEX}?ignore_unavailable=true`);
  await catchUp();
});

beforeEach(async () => {
  await sql`truncate accounts, admin_actions cascade`;
  await sql`insert into search_queue select id from listings on conflict do nothing`;
  await elastic('POST', `${INDEX}/_delete_by_query?refresh=true&conflicts=proceed`, { query: { match_all: {} } });
});

after(async () => {
  await elastic('DELETE', INDEX);
  await sql.end();
});

async function call<T>(method: string, path: string, { token, body }: { token?: string; body?: unknown } = {}) {
  const response = await app.request(path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await response.text();
  return { status: response.status, data: (text ? JSON.parse(text) : null) as T, headers: response.headers };
}

const PASSWORD = 'correct horse';
const join = async (name: string) =>
  (await call<Session>('POST', '/auth/sign-up', { body: { name, email: `${name}@example.com`, password: PASSWORD } })).data;

const FLAT: NewFlat = {
  title: 'Two rooms and a balcony',
  area: 'Mirpur 10',
  rent: 18000,
  beds: 2,
  baths: 1,
  sizeSqft: 750,
  tenantType: 'family',
  availableFrom: '2027-01-01',
  contact: '01711000006',
  lat: 23.8069,
  lng: 90.3687,
  advanceMonths: 2,
  serviceCharge: 1200,
  floor: '6th',
};

async function list(token: string, patch: Partial<NewFlat> = {}) {
  const { status, data } = await call<{ id: string }>('POST', '/flats', { token, body: { ...FLAT, ...patch } });
  assert.equal(status, 201);
  return data.id;
}

async function makeAdmin(name = 'boss') {
  await sql`insert into accounts (email, name, password_hash, is_admin)
            values (${`${name}@example.com`}, ${name}, ${await hashPassword(PASSWORD)}, true)`;
  const { data } = await call<Session>('POST', '/admin/sign-in', { body: { email: `${name}@example.com`, password: PASSWORD } });
  return data.token;
}

const titles = async (query: string) =>
  (await call<Flat[]>('GET', `/flats?${query}`)).data.map(({ title }) => title);

test('an account can be made, used and signed out of', async () => {
  const { token, account } = await join('rina');
  assert.equal(account.email, 'rina@example.com');
  assert.equal((await call('GET', '/me', { token })).status, 200);

  await call('POST', '/auth/sign-out', { token });
  assert.equal((await call('GET', '/me', { token })).status, 401);
  assert.equal((await call('GET', '/me')).status, 401);
});

test('sign-in refuses a wrong password and a stranger with the same words', async () => {
  await join('rina');
  const wrong = await call('POST', '/auth/sign-in', { body: { email: 'rina@example.com', password: 'nope nope' } });
  const nobody = await call('POST', '/auth/sign-in', { body: { email: 'who@example.com', password: 'nope nope' } });
  assert.equal(wrong.status, 401);
  assert.deepEqual(wrong.data, nobody.data);

  const right = await call('POST', '/auth/sign-in', { body: { email: ' Rina@Example.com ', password: PASSWORD } });
  assert.equal(right.status, 200);
});

test('guessing at one address is cut off', async () => {
  const guess = () => call('POST', '/auth/sign-in', { body: { email: 'target@example.com', password: 'guess guess' } });
  for (let n = 0; n < 10; n += 1) assert.equal((await guess()).status, 401);
  assert.equal((await guess()).status, 429);
});

test('passwords and session tokens are not stored', async () => {
  const { token } = await join('rina');
  const everything = JSON.stringify([await sql`select * from accounts`, await sql`select encode(token_hash, 'escape') from sessions`]);
  assert.ok(!everything.includes(PASSWORD));
  assert.ok(!everything.includes(token));
});

test('a flat comes back the way it was listed', async () => {
  const { token, account } = await join('owner');
  const id = await list(token);
  const { data } = await call<Flat>('GET', `/flats/${id}`);
  const { confirmedAt, createdAt, ...rest } = data;
  assert.deepEqual(rest, { ...FLAT, id, ownerId: account.id, status: 'available' });
  assert.ok(confirmedAt && createdAt);
});

test('two flats at one gate share a building', async () => {
  const { token } = await join('owner');
  await list(token);
  await list(token, { title: 'Upstairs flat', lat: FLAT.lat + 0.00001 });
  await list(token, { title: 'Across the road', lat: FLAT.lat + 0.001 });
  assert.equal((await sql`select 1 from buildings`).length, 2);
});

test('nonsense is refused', async () => {
  const { token } = await join('owner');
  for (const patch of [{ rent: 27 }, { rent: 18000.5 }, { contact: '+8801711000006' }, { beds: 0 }, { lat: 123 }, { title: 'x' }]) {
    assert.equal((await call('POST', '/flats', { token, body: { ...FLAT, ...patch } })).status, 400, JSON.stringify(patch));
  }
  assert.equal((await call('POST', '/flats', { body: FLAT })).status, 401);
  assert.equal((await call('GET', '/flats/not-an-id')).status, 404);
  assert.equal((await call('GET', '/flats?maxRent=cheap')).status, 400);
  assert.equal((await call('GET', '/nowhere')).status, 404);
});

test('only its owner can change or remove a flat', async () => {
  const owner = await join('owner');
  const other = await join('other');
  const id = await list(owner.token);

  assert.equal((await call('PATCH', `/flats/${id}`, { token: other.token, body: { change: 'rented' } })).status, 404);
  assert.equal((await call('DELETE', `/flats/${id}`, { token: other.token })).status, 404);
  assert.equal((await call('POST', `/flats/${id}/photos/sign`, { token: other.token })).status, 404);

  assert.equal((await call('PATCH', `/flats/${id}`, { token: owner.token, body: { change: 'rented' } })).status, 204);
  assert.equal((await call('GET', `/flats/${id}`)).status, 404);
  assert.equal((await call('GET', `/flats/${id}`, { token: owner.token })).status, 200);
  assert.deepEqual(await titles(''), []);

  assert.equal((await call('DELETE', `/flats/${id}`, { token: owner.token })).status, 204);
  assert.equal((await call('GET', `/flats/${id}`, { token: owner.token })).status, 404);
});

test('a photo must belong to the flat it is added to', async () => {
  const { token } = await join('owner');
  const [mine, elsewhere] = [await list(token), '00000000-0000-4000-8000-000000000000'];
  const add = (id: string) =>
    call('POST', `/flats/${mine}/photos`, { token, body: { objectKey: `listings/${id}/a.jpg`, thumbKey: `listings/${id}/a_thumb.jpg` } });
  assert.equal((await add(elsewhere)).status, 400);
  assert.equal((await add(mine)).status, 204);

  config.photosUrl = 'https://photos.test';
  const { data } = await call<Flat>('GET', `/flats/${mine}`);
  config.photosUrl = undefined;
  assert.equal(data.photo?.thumb, `https://photos.test/listings/${mine}/a_thumb.jpg`);
});

test('search understands typing slips, half words, both scripts and synonyms', async () => {
  const { token } = await join('owner');
  await list(token);
  await list(token, { title: 'Lake view flat', area: 'Dhanmondi 27', beds: 3, rent: 42000, lat: 23.7461, lng: 90.3742 });
  await list(token, { title: 'Mess seat', area: 'Mirpur 12', beds: 1, rent: 5500, tenantType: 'bachelor', lat: 23.8223, lng: 90.3654 });

  assert.deepEqual(await titles('q=mirpur+10'), [FLAT.title]);
  assert.deepEqual(await titles('q=dhanmndi'), ['Lake view flat']);
  assert.deepEqual(await titles('q=dhan'), ['Lake view flat']);
  assert.deepEqual(await titles(`q=${encodeURIComponent('ধানমন্ডি ২৭')}`), ['Lake view flat']);
  assert.deepEqual(await titles(`q=${encodeURIComponent('মিরপুর ব্যাচেলর')}`), ['Mess seat']);
  assert.deepEqual(await titles('q=2+bedroom+mirpur'), [FLAT.title]);
  // The two examples the website suggests.
  assert.deepEqual(await titles('q=2+bed+in+Mirpur'), [FLAT.title]);
  assert.deepEqual(await titles(`q=${encodeURIComponent('মিরপুরে ২ বেড')}`), [FLAT.title]);
  assert.deepEqual(await titles('q=banani'), []);
});

test('filters and distance, with and without Elasticsearch', async () => {
  const { token } = await join('owner');
  await list(token);
  await list(token, { title: 'Lake view flat', area: 'Dhanmondi 27', beds: 3, rent: 42000, advanceMonths: 1, lat: 23.7461, lng: 90.3742 });
  await list(token, { title: 'Mess seat', area: 'Mirpur 12', beds: 1, rent: 5500, tenantType: 'any', lat: 23.8223, lng: 90.3654 });

  const check = async () => {
    assert.deepEqual((await titles('maxRent=20000')).sort(), ['Mess seat', FLAT.title]);
    assert.deepEqual(await titles('minBeds=3'), ['Lake view flat']);
    assert.deepEqual(await titles('tenantType=bachelor'), ['Mess seat']);
    assert.deepEqual(await titles('lowAdvance=true'), ['Lake view flat']);
    assert.deepEqual(await titles('lat=23.8069&lng=90.3687&km=5'), [FLAT.title, 'Mess seat']);
    assert.deepEqual(await titles('q=dhanmondi'), ['Lake view flat']);
    assert.deepEqual(await titles('q=2+bed+in+Mirpur'), [FLAT.title]);
  };
  await check();

  const [url, warn] = [config.elasticUrl, mock.method(console, 'warn', () => {})];
  config.elasticUrl = 'http://127.0.0.1:1';
  try {
    await check();
    // What is listed while search is away turns up once it is back.
    await list(token, { title: 'Listed in the dark', area: 'Banani 11', lat: 23.7937, lng: 90.4043 });
  } finally {
    config.elasticUrl = url;
    warn.mock.restore();
  }
  await catchUp();
  assert.deepEqual(await titles('q=banni'), ['Listed in the dark']);
});

test('saved flats and alerts belong to one person', async () => {
  const [owner, renter] = [await join('owner'), await join('renter')];
  const id = await list(owner.token);
  await call('PUT', `/me/saved/${id}`, { token: renter.token });
  await call('PUT', `/me/saved/${id}`, { token: renter.token });
  const alert = { label: 'Work', lat: 23.79, lng: 90.4, radiusM: 2000, maxRent: 20000 };
  const { data: made } = await call<{ id: string }>('POST', '/me/alerts', { token: renter.token, body: alert });

  await call('DELETE', `/me/alerts/${made.id}`, { token: owner.token });
  const { data: mine } = await call<Mine>('GET', '/me', { token: renter.token });
  assert.deepEqual(mine.saved, [id]);
  assert.equal(mine.alerts[0].maxRent, 20000);
  assert.deepEqual((await call<Mine>('GET', '/me', { token: owner.token })).data.alerts, []);

  await call('DELETE', `/me/saved/${id}`, { token: renter.token });
  await call('DELETE', `/me/alerts/${made.id}`, { token: renter.token });
  const { data: after } = await call<Mine>('GET', '/me', { token: renter.token });
  assert.deepEqual([after.saved, after.alerts], [[], []]);
});

test('a phone number belongs to one account', async () => {
  const [a, b] = [await join('first'), await join('second')];
  assert.equal((await call('PATCH', '/me', { token: a.token, body: { phone: '01711000001' } })).status, 200);
  assert.equal((await call('PATCH', '/me', { token: b.token, body: { phone: '01711000001' } })).status, 409);
  assert.equal((await call('PATCH', '/me', { token: b.token, body: { phone: '' } })).status, 200);
});

test('the dashboard is for admins who signed in there', async () => {
  const owner = await join('owner');
  const id = await list(owner.token);
  const paths = [['GET', '/admin/flats'], ['GET', '/admin/owners'], ['GET', '/admin/record'], ['POST', `/admin/flats/${id}`]];
  const boss = await makeAdmin();
  const { data: phone } = await call<Session>('POST', '/auth/sign-in', { body: { email: 'boss@example.com', password: PASSWORD } });

  for (const [method, path] of paths) {
    const body = method === 'POST' ? { change: 'removed' } : undefined;
    assert.equal((await call(method, path, { body })).status, 401);
    assert.equal((await call(method, path, { body, token: owner.token })).status, 403);
    assert.equal((await call(method, path, { body, token: phone.token })).status, 403);
  }
  assert.equal((await call('GET', `/flats/${id}`)).status, 200);
  assert.equal((await call('POST', '/admin/sign-in', { body: { email: 'owner@example.com', password: PASSWORD } })).status, 403);

  // Taken off the list, out at once.
  assert.equal((await call('GET', '/admin/flats', { token: boss })).status, 200);
  await sql`update accounts set is_admin = false`;
  assert.equal((await call('GET', '/admin/flats', { token: boss })).status, 403);
});

test('what an admin does is done and written down', async () => {
  const owner = await join('owner');
  const id = await list(owner.token);
  const token = await makeAdmin();
  await sql`update listings set confirmed_at = now() - interval '40 days'`;

  for (const change of ['confirmed', 'rented', 'available', 'removed']) {
    assert.equal((await call('POST', `/admin/flats/${id}`, { token, body: { change } })).status, 204);
  }
  assert.equal((await call('POST', `/admin/flats/${id}`, { token, body: { change: 'removed' } })).status, 404);

  const { data } = await call<{ change: string; by: string; title: string }[]>('GET', '/admin/record', { token });
  assert.deepEqual(data.map(({ change }) => change), ['removed', 'available', 'rented', 'confirmed']);
  assert.deepEqual([data[0].by, data[0].title], ['boss@example.com', FLAT.title]);
  assert.deepEqual((await call('GET', '/admin/owners', { token })).data, []);
});

test('Google sign-in trusts only what Google says about this app', async () => {
  // Somebody signed up with an address that is not theirs, to wait for its owner.
  const squatter = await join('rina');
  const says = { aud: 'our-app', sub: 'g-1', email: 'Rina@example.com', email_verified: 'true' };
  let token: object = { ...says, aud: 'another-app' };
  const real = globalThis.fetch;
  const google = mock.method(globalThis, 'fetch', async (url: string, options: RequestInit) => {
    if (String(url).includes('tokeninfo')) return Response.json(token);
    if (String(url).includes('userinfo')) return Response.json({ name: 'Rina Akter' });
    return real(url, options);
  });
  const enter = () => call<Session>('POST', '/auth/google', { body: { accessToken: 'a-google-token' } });
  try {
    assert.equal((await enter()).status, 401);
    token = { ...says, email_verified: 'false' };
    assert.equal((await enter()).status, 401);

    token = says;
    const { status, data } = await enter();
    assert.equal(status, 200);
    assert.equal(data.account.provider, 'google');
    assert.equal((await enter()).data.account.id, data.account.id);
  } finally {
    google.mock.restore();
  }
  assert.equal((await call('GET', '/me', { token: squatter.token })).status, 401);
  const old = await call('POST', '/auth/sign-in', { body: { email: 'rina@example.com', password: PASSWORD } });
  assert.equal(old.status, 401);
});
