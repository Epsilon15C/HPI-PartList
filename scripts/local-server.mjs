// Development-only adapter. Never imported by the production application.
import { PGlite } from '@electric-sql/pglite';
import { readFile, stat, mkdir } from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import { resolve } from 'node:path';
import { migrationFingerprint, matchesMigrationFingerprint } from './migration-fingerprint.mjs';

export const localUsers = [
  { id: '10000000-0000-4000-8000-000000000001', name: 'Ana · pruebas' },
  { id: '10000000-0000-4000-8000-000000000002', name: 'Luis · pruebas' },
];

export async function openLocalDb(directory = 'data/local-postgres') {
  await mkdir(directory, { recursive: true });
  const db = new PGlite(directory);
  try {
  await db.exec(`create schema if not exists private;
    create table if not exists private.local_migrations(name text primary key, sha text not null);`);
  const applied = (await db.query('select * from private.local_migrations')).rows;
  if (!applied.length) {
    await db.exec(`create role anon; create role authenticated;
      create schema auth; create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
      grant usage on schema auth to authenticated;
      grant execute on function auth.uid() to authenticated;
      create schema storage;
      create table storage.buckets(id text primary key, name text, public boolean);
      create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text);
      alter table storage.objects enable row level security;
      grant usage on schema storage to authenticated;
      grant select on storage.objects to authenticated;`);
  }
  for (const name of ['202610260001_catalog.sql', '202610260002_lists.sql', '202610260003_export.sql', '202610260004_part_order.sql', '202610260005_list_codes.sql', '202610260006_list_code_prefix.sql', '202610260007_list_ot.sql', '202610260008_item_categories.sql', '202610270009_manual_library.sql', '202610280010_demo_pdf.sql']) {
    const sql = await readFile(resolve('supabase/migrations', name), 'utf8');
    const sha = migrationFingerprint(sql);
    const old = applied.find(row => row.name === name);
    if (old && !matchesMigrationFingerprint(sql, old.sha)) throw new Error(`La migración ${name} cambió. Usa una nueva migración; no modifiques una aplicada.`);
    if (!old) {
      await db.exec(sql);
      await db.query('insert into private.local_migrations values ($1,$2)', [name, sha]);
    }
  }
  await db.exec(await readFile('data/generated/seed.sql', 'utf8'));
  for (const user of localUsers) {
    await db.query('insert into auth.users values ($1) on conflict do nothing', [user.id]);
    await db.query(`insert into public.profiles(id,display_name,enabled) values($1,$2,true)
      on conflict(id) do update set enabled=true`, [user.id, user.name]);
  }
  return db;
  } catch(error) {
    await db.close();
    throw error;
  }
}

const rpcs = {
  create_quotation_list: ['p_id', 'p_title'],
  acquire_list_lease: ['p_list', 'p_session'],
  renew_list_lease: ['p_list', 'p_session', 'p_token'],
  release_list_lease: ['p_list', 'p_session', 'p_token'],
  save_quotation_list: ['p_list', 'p_session', 'p_token', 'p_revision', 'p_title', 'p_reference', 'p_notes', 'p_items', 'p_ot'],
  delete_quotation_list: ['p_list', 'p_session', 'p_token'],
  export_quotation_list: ['p_list'],
};

async function body(req) {
  let text = '';
  for await (const chunk of req) {
    text += chunk;
    if (text.length > 1_000_000) throw new Error('Solicitud demasiado grande');
  }
  return JSON.parse(text);
}

export function localDevelopmentPlugin() {
  let dbPromise;
  return {
    name: 'private-local-development',
    async configureServer(server) {
      dbPromise = openLocalDb();
      // Attach a rejection handler before the first request arrives.
      dbPromise.catch(error => server.config.logger.error(error.message));
      server.httpServer?.once('close', () => { void dbPromise.then(db => db.close()).catch(() => {}); });
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/__local/')) return next();
        const origin = req.headers.origin;
        if (origin && !/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(origin)) {
          res.writeHead(403); res.end(); return;
        }
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('X-Content-Type-Options', 'nosniff');
        try {
          const url = new URL(req.url, 'http://localhost');
          if (url.pathname.startsWith('/__local/pdf/')) {
            const code = decodeURIComponent(url.pathname.slice('/__local/pdf/'.length));
            const sources = JSON.parse(await readFile('sources.local.json', 'utf8')).manuals;
            const source = sources.find(s => s.code === code);
            if (!source) { res.writeHead(404); res.end(); return; }
            const { size } = await stat(source.pdf);
            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('Accept-Ranges', 'bytes');
            const range = req.headers.range;
            let start = 0, end = size - 1, status = 200;
            if (range) {
              const match = /^bytes=(\d+)-(\d*)$/.exec(range);
              if (!match) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); res.end(); return; }
              start = Number(match[1]); end = match[2] ? Math.min(Number(match[2]), size - 1) : end;
              if (start > end || start >= size) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); res.end(); return; }
              status = 206;
              res.setHeader('Content-Range', `bytes ${start}-${end}/${size}`);
            }
            res.setHeader('Content-Length', end - start + 1);
            res.writeHead(status);
            if (req.method === 'HEAD') { res.end(); return; }
            const stream = createReadStream(source.pdf, { start, end });
            stream.on('error', () => res.destroy());
            res.once('close', () => stream.destroy());
            stream.pipe(res);
            return;
          }
          const user = localUsers.find(u => u.id === req.headers['x-local-user']);
          if (!user) { res.writeHead(401); res.end(); return; }
          const db = await dbPromise;
          const result = await db.transaction(async tx => {
            await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [user.id]);
            await tx.exec('set local role authenticated');
            if (req.method === 'POST' && url.pathname.startsWith('/__local/rpc/')) {
              const name = url.pathname.split('/').at(-1);
              const fields = rpcs[name];
              if (!fields) throw new Error('Operación no disponible');
              const params = await body(req);
              const args = fields.map(f => f === 'p_items' ? JSON.stringify(params[f]) : f === 'p_ot' ? params[f]??null : params[f]);
              return (await tx.query(`select public.${name}(${args.map((_, i) => `$${i+1}`).join(',')}) as data`, args)).rows[0].data;
            }
            if (req.method !== 'GET') throw new Error('Método no disponible');
            const params = url.searchParams;
            switch (url.pathname) {
              case '/__local/manuals': return (await tx.query('select * from public.manuals where is_current order by title')).rows;
              case '/__local/sections': return (await tx.query(`select s.*,array(select p.pdf_page from public.section_pages p where p.section_id=s.id order by p.pdf_page) as pdf_pages
                from public.sections s where s.manual_id=$1 order by s.sort_order`, [params.get('manual')])).rows;
              case '/__local/lists': return (await tx.query('select * from public.quotation_lists order by updated_at desc')).rows;
              case '/__local/quote': return (await tx.query('select * from public.quotation_lists where list_code=$1',[params.get('code')])).rows[0]||null;
              case '/__local/items': return (await tx.query('select * from public.quotation_list_items where list_id=$1 order by sort_order', [params.get('list')])).rows;
              case '/__local/parts': {
                const pageSize=Number(params.get('pageSize')??10);
                const page=Number(params.get('page')??0);
                if(![10,20,40].includes(pageSize)||!Number.isSafeInteger(page)||page<0)throw new Error('Paginación inválida');
                const values = [params.get('manual')];
                const where = ['manual_id=$1'];
                if (params.get('section')) { values.push(params.get('section')); where.push(`section_id=$${values.length}`); }
                if (params.get('group')) {
                  values.push(params.get('group'));
                  where.push(`exists(select 1 from public.sections s where s.id=part_occurrences.section_id
                    and s.manual_id=part_occurrences.manual_id and (s.parent_id=$${values.length} or s.id=$${values.length}))`);
                }
                if (params.get('q')) {
                  values.push(params.get('q'));
                  where.push(`(strpos(lower(part_number),lower($${values.length}))>0 or strpos(lower(description),lower($${values.length}))>0
                    or exists (select 1 from public.sections s where s.id=part_occurrences.section_id
                      and s.manual_id=part_occurrences.manual_id and s.kind='subgroup'
                      and strpos(lower(s.title),lower($${values.length}))>0))`);
                }
                const clause = where.join(' and ');
                const count = (await tx.query(`select count(*)::int as n from public.part_occurrences where ${clause}`, values)).rows[0].n;
                values.push(pageSize,page*pageSize);
                const data = (await tx.query(`select * from public.part_occurrences where ${clause} order by pdf_page,position_sort_key nulls last,source_sort_order nulls last,id limit $${values.length-1} offset $${values.length}`, values)).rows;
                return { data, count };
              }
              default: throw new Error('Ruta no disponible');
            }
          });
          res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify(result));
        } catch (error) {
          res.writeHead(400, { 'Content-Type': 'application/json; charset=utf-8' });
          res.end(JSON.stringify({ error: error.message }));
        }
      });
    },
  };
}
