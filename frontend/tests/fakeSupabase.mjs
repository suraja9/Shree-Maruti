// A stand-in for @supabase/supabase-js in tests: the app's calls run as SQL on a real Postgres
// engine (PGlite) holding backend/schema.sql, as the signed-in person, under row-level security.
// It covers only the calls the app makes.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';

// The few Supabase pieces the schema relies on.
const SUPABASE_BASICS = `
  create role anon nologin;
  create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as
    $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
  grant usage on schema auth to anon, authenticated;
  -- Supabase grants both roles everything in public by default; the schema must take it back.
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
  alter default privileges in schema public grant all on sequences to anon, authenticated;
`;

export async function startDatabase() {
  const db = new PGlite();
  await db.exec(SUPABASE_BASICS);
  await db.exec(readFileSync(new URL('../../backend/schema.sql', import.meta.url), 'utf8'));
  return db;
}

// Adds a login, as the owner does under Authentication > Users. Returns its id.
export async function addUser(db, email, password = 'secret123') {
  const id = (await db.query('insert into auth.users (email) values ($1) returning id', [email])).rows[0].id;
  (globalThis.fakePasswords ??= new Map()).set(email, password);
  return id;
}

// One request as Supabase runs it (signed out when userId is null). Rows come back as JSON.
export async function runAs(db, userId, sql, params = []) {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${userId ? 'authenticated' : 'anon'}`);
    await tx.query(`select set_config('request.jwt.claims', $1, true)`, [
      JSON.stringify(userId ? { sub: userId, role: 'authenticated' } : { role: 'anon' }),
    ]);
    return (await tx.query(sql, params)).rows.map((r) => r.row ?? r);
  });
}

class Query {
  constructor(client, table) {
    Object.assign(this, { client, table, op: 'select', filters: [], orders: [] });
  }
  select(columns = '*') {
    this.columns = columns;
    this.returning = true;
    return this;
  }
  // Rows travel as JSON, as with the real client: fields that are undefined are left out.
  insert(row) {
    return Object.assign(this, { op: 'insert', row: JSON.parse(JSON.stringify(row)) });
  }
  update(row) {
    return Object.assign(this, { op: 'update', row: JSON.parse(JSON.stringify(row)) });
  }
  delete() {
    return Object.assign(this, { op: 'delete' });
  }
  eq(column, value) {
    this.filters.push([column, value]);
    return this;
  }
  order(column, { ascending = true } = {}) {
    this.orders.push(`${column} ${ascending ? 'asc' : 'desc'}`);
    return this;
  }
  range(from, to) {
    return Object.assign(this, { offset: from, limit: to - from + 1 });
  }
  single() {
    return Object.assign(this, { mode: 'single' });
  }
  maybeSingle() {
    return Object.assign(this, { mode: 'maybe' });
  }
  then(resolve, reject) {
    return this.run().then(resolve, reject);
  }
  async run() {
    const params = [];
    const p = (v) => {
      params.push(v !== null && typeof v === 'object' ? JSON.stringify(v) : v);
      return `$${params.length}`;
    };
    const where = this.filters.length ? ` where ${this.filters.map(([c, v]) => `${c} = ${p(v)}`).join(' and ')}` : '';
    const cols =
      !this.columns || this.columns === '*'
        ? 'to_jsonb(t)'
        : `jsonb_build_object(${this.columns.split(',').map((c) => `'${c.trim()}', t.${c.trim()}`)})`;
    const table = `public.${this.table}`;
    let sql;
    if (this.op === 'select') {
      sql = `select ${cols} as row from ${table} t${where}`;
      if (this.orders.length) sql += ` order by ${this.orders}`;
      if (this.limit) sql += ` offset ${this.offset} limit ${this.limit}`;
    } else {
      const keys = Object.keys(this.row || {});
      if (this.op === 'insert') sql = `insert into ${table} as t (${keys}) values (${keys.map((k) => p(this.row[k]))})`;
      if (this.op === 'update') sql = `update ${table} as t set ${keys.map((k) => `${k} = ${p(this.row[k])}`)}${where}`;
      if (this.op === 'delete') sql = `delete from ${table} as t${where}`;
      if (this.returning) sql += ` returning ${cols} as row`;
    }
    try {
      let data = await runAs(this.client.db, this.client.session?.user.id ?? null, sql, params);
      if (this.op !== 'select' && !this.returning) data = null;
      if (this.mode === 'maybe') data = data[0] ?? null;
      if (this.mode === 'single') {
        if (data.length !== 1) {
          return { data: null, error: { code: 'PGRST116', message: 'JSON object requested, multiple (or no) rows returned' } };
        }
        data = data[0];
      }
      return { data, error: null };
    } catch (e) {
      return { data: null, error: { code: e.code, message: e.message } };
    }
  }
}

export function createClient() {
  const client = { db: globalThis.fakeDb, session: null };
  const listeners = new Set();
  const emit = (event) => listeners.forEach((fn) => fn(event, client.session));
  client.from = (table) => new Query(client, table);
  client.auth = {
    async signInWithPassword({ email, password }) {
      const row = (await client.db.query('select id from auth.users where email = $1', [email])).rows[0];
      if (!row || globalThis.fakePasswords.get(email) !== password) {
        return { data: { user: null, session: null }, error: { message: 'Invalid login credentials' } };
      }
      client.session = { user: { id: row.id, email } };
      emit('SIGNED_IN');
      return { data: { user: client.session.user, session: client.session }, error: null };
    },
    async getSession() {
      return { data: { session: client.session }, error: null };
    },
    async signOut() {
      client.session = null;
      emit('SIGNED_OUT');
      return { error: null };
    },
    async updateUser({ password }) {
      globalThis.fakePasswords.set(client.session.user.email, password);
      return { data: { user: client.session.user }, error: null };
    },
    onAuthStateChange(fn) {
      listeners.add(fn);
      return { data: { subscription: { unsubscribe: () => listeners.delete(fn) } } };
    },
    startAutoRefresh() {},
    stopAutoRefresh() {},
  };
  return client;
}
