import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

const alice = '10000000-0000-4000-8000-000000000001';
const bob = '10000000-0000-4000-8000-000000000002';
const disabled = '10000000-0000-4000-8000-000000000003';
const list = '20000000-0000-4000-8000-000000000001';
const tabA = '30000000-0000-4000-8000-000000000001';
const tabB = '30000000-0000-4000-8000-000000000002';
const itemId = '40000000-0000-4000-8000-000000000001';

test('migrations, real imports, access policies and list lease lifecycle', async (t) => {
  const db = new PGlite();
  try {
    // Minimal Supabase contracts. Production Auth and Storage are not emulated.
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key);
      create function auth.uid() returns uuid language sql stable as
        $$select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid$$;
      grant usage on schema auth to authenticated;
      grant execute on function auth.uid() to authenticated;
      create schema storage;
      create table storage.buckets(id text primary key, name text, public boolean);
      create table storage.objects(id uuid primary key default gen_random_uuid(), bucket_id text, name text);
      alter table storage.objects enable row level security;
      grant usage on schema storage to authenticated;
      grant select on storage.objects to authenticated;
    `);
    for (const file of ['202610260001_catalog.sql', '202610260002_lists.sql', '202610260003_export.sql', '202610260004_part_order.sql','202610270009_manual_library.sql','202610280010_demo_pdf.sql']) {
      await db.exec(await readFile(new URL(`../supabase/migrations/${file}`, import.meta.url), 'utf8'));
    }
    const seed = await readFile(new URL('../data/generated/seed.sql', import.meta.url), 'utf8');
    const catalog = JSON.parse(await readFile(new URL('../data/generated/catalog.json', import.meta.url), 'utf8'));
    const realPart = catalog[0].part_occurrences.find(p => p.classification === 'part');
    const reference = catalog[0].part_occurrences.find(p => p.classification === 'reference');
    const scalar = async (sql, args = []) => Object.values((await db.query(sql, args)).rows[0])[0];
    const asUser = async (id) => {
      await db.exec('reset role');
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [id]);
      await db.exec('set role authenticated');
    };
    await t.test('existing lists receive chronological codes without changing UUIDs or their items', async () => {
      await db.exec(seed);
      const legacyUser='50000000-0000-4000-8000-000000000001';
      const first='60000000-0000-4000-8000-000000000001';
      const second='60000000-0000-4000-8000-000000000002';
      await db.query('insert into auth.users values($1)',[legacyUser]);
      await db.query(`insert into public.quotation_lists(id,title,created_by,updated_by,created_at)
        values($1,'Same name',$3,$3,'2026-01-02'),($2,'Same name',$3,$3,'2026-01-01')`,[second,first,legacyUser]);
      await db.query(`insert into public.quotation_list_items(id,list_id,occurrence_id,sort_order,quantity,part_number,description,unit,manual_title,pdf_page)
        values($1,$2,$3,0,2,'001-A','Preserved','EA','Test',1)`,[legacyUser,first,realPart.id]);
      await db.exec(await readFile(new URL('../supabase/migrations/202610260005_list_codes.sql',import.meta.url),'utf8'));
      assert.deepEqual((await db.query('select id,list_code from public.quotation_lists order by list_number')).rows,
        [{id:first,list_code:'LIS0001'},{id:second,list_code:'LIS0002'}]);
      await db.exec(await readFile(new URL('../supabase/migrations/202610260006_list_code_prefix.sql',import.meta.url),'utf8'));
      await db.exec(await readFile(new URL('../supabase/migrations/202610260007_list_ot.sql',import.meta.url),'utf8'));
      await db.exec(await readFile(new URL('../supabase/migrations/202610260008_item_categories.sql',import.meta.url),'utf8'));
      assert.deepEqual((await db.query('select id,list_number::int,list_code from public.quotation_lists order by list_number')).rows,
        [{id:first,list_number:1,list_code:'LISREP0001'},{id:second,list_number:2,list_code:'LISREP0002'}]);
      assert.equal(await scalar('select list_id from public.quotation_list_items'),first);
      await db.query('delete from public.quotation_lists where created_by=$1',[legacyUser]);
      await db.query('delete from auth.users where id=$1',[legacyUser]);
    });
    await t.test('real imports reconcile all source catalogs and repeating the seed is idempotent', async () => {
      await db.exec(seed);
      await db.exec(seed);
      assert.equal(await scalar('select count(*)::int from public.manuals'), catalog.length);
      assert.equal(await scalar('select count(*)::int from public.sections'), catalog.reduce((n,c)=>n+c.sections.length,0));
      assert.equal(await scalar('select count(*)::int from public.part_occurrences'), catalog.reduce((n,c)=>n+c.part_occurrences.length,0));
      assert.equal(await scalar('select count(*)::int from public.manual_supplementary_data'), catalog.reduce((n,c)=>n+c.supplementary.length,0));
      assert.equal(await scalar('select count(*)::int from public.manuals where is_current'), catalog.length);
    });
    await t.test('positions sort numerically, including suffixes, before pagination', async () => {
      const sorted = await db.query(`select position from unnest($1::text[]) as p(position)
        order by private.natural_position_key(position) collate "C" nulls last`,
        [['10','3.10','2','35B','35A','3.2','1A','1','3.1','REF',null]]);
      assert.deepEqual(sorted.rows.map(row => row.position), ['1','1A','2','3.1','3.2','3.10','10','35A','35B','REF',null]);
      const first = await db.query(`select position from public.part_occurrences where manual_id=$1
        order by pdf_page,position_sort_key nulls last,source_sort_order nulls last,id limit 20`, [catalog[0].manual.id]);
      assert.deepEqual(first.rows.map(row => row.position), Array.from({length:20},(_,index)=>String(index+1)));
    });
    await db.query('insert into auth.users(id) values ($1),($2),($3)', [alice, bob, disabled]);
    await db.query(`insert into public.profiles(id, display_name, enabled)
      values ($1,'Ana',true),($2,'Luis',true),($3,'Pendiente',false)`, [alice, bob, disabled]);
    await db.exec("insert into storage.objects(bucket_id,name) values ('manuals','example.pdf'),('other','other.pdf')");
    await t.test('anonymous and disabled users cannot access the catalog or create lists', async () => {
      await db.exec('set role anon');
      await assert.rejects(db.query('select * from public.manuals'), /permission denied/i);
      await db.exec('reset role');
      await asUser(disabled);
      assert.equal(await scalar('select count(*)::int from public.manuals'), 0);
      await assert.rejects(db.query('select public.create_quotation_list($1,$2)', [list, 'Prueba']), /no habilitado/i);
    });
    let initialCode;
    await t.test('enabled users read shared data but cannot write directly or expose leases', async () => {
      await asUser(alice);
      assert.equal(await scalar('select count(*)::int from public.manuals'), catalog.length);
      assert.equal(await scalar('select count(*)::int from storage.objects'), 1);
      await assert.rejects(db.query("update public.part_occurrences set description='tampered'"), /permission denied/i);
      await assert.rejects(db.query('update public.profiles set enabled=true'), /permission denied/i);
      await assert.rejects(db.query('select * from public.list_edit_leases'), /permission denied/i);
      await scalar('select public.create_quotation_list($1,$2)', [list, 'Cotización inicial']);
      await scalar('select public.create_quotation_list($1,$2)', [list, 'Retry']);
      assert.equal(await scalar('select count(*)::int from public.quotation_lists'), 1);
      initialCode=await scalar('select list_code from public.quotation_lists');
      assert.equal(initialCode,'LISREP0003');
      await assert.rejects(db.query("update public.quotation_lists set title='bypass'"), /permission denied/i);
    });
    let leaseA;
    await t.test('only one editing session acquires a live lease; retries preserve its token', async () => {
      leaseA = await scalar('select public.acquire_list_lease($1,$2)', [list, tabA]);
      assert.equal(leaseA.acquired, true);
      const retry = await scalar('select public.acquire_list_lease($1,$2)', [list, tabA]);
      assert.equal(retry.token, leaseA.token);
      const otherTab = await scalar('select public.acquire_list_lease($1,$2)', [list, tabB]);
      assert.equal(otherTab.acquired, false);
      assert.equal('token' in otherTab, false);
      await asUser(bob);
      const otherUser = await scalar('select public.acquire_list_lease($1,$2)', [list, tabB]);
      assert.equal(otherUser.acquired, false);
      assert.equal(otherUser.editor, 'Ana');
      await assert.rejects(db.query('select public.renew_list_lease($1,$2,$3)', [list, tabA, leaseA.token]), /permiso de edición/i);
      await asUser(alice);
      await scalar('select public.renew_list_lease($1,$2,$3)', [list, tabA, leaseA.token]);
    });
    const items = [{ id: itemId, occurrence_id: realPart.id, quantity: 3, notes: 'Prioridad',category:'original' }];
    const save = (revision, entries, title = 'Solicitud de repuestos') => db.query(
      'select public.save_quotation_list($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9)',
      [list, tabA, leaseA.token, revision, title, 'EQ-001', '', JSON.stringify(entries),'OT-001']);
    await t.test('save copies source data and changing requested quantity preserves the manual', async () => {
      await save(0, items);
      const stored = (await db.query('select * from public.quotation_list_items')).rows[0];
      assert.equal(stored.part_number, realPart.part_number);
      assert.equal(Number(stored.quantity), 3);
      assert.equal(await scalar('select quantity_text from public.part_occurrences where id=$1', [realPart.id]), realPart.quantity_text);
      await assert.rejects(save(0, items), /La lista cambió/);
      assert.equal(await scalar('select count(*)::int from public.quotation_list_items'), 1);
      const snapshot = await scalar('select public.export_quotation_list($1)', [list]);
      assert.equal(Number(snapshot.quote.revision), 1);
      assert.equal(snapshot.quote.list_code,initialCode);
      assert.equal(snapshot.quote.ot,'OT-001');
      assert.equal(snapshot.items.length, 1);
      assert.equal(Number(snapshot.items[0].quantity), 3);
      assert.equal(snapshot.items[0].category,'original');
    });
    await t.test('all five categories and clearing are saved, invalid categories rollback the whole list',async()=>{
      for(const category of ['original','alternative','third_party','local_purchase','internal_work',null]){
        await db.exec('begin');
        try{
          await save(1,[{...items[0],category}]);
          assert.equal(await scalar('select category from public.quotation_list_items'),category);
        }finally{await db.exec('rollback');}
      }
      await assert.rejects(save(1,[{...items[0],quantity:9,category:'invalid'}]),/check constraint/i);
      assert.equal(Number(await scalar('select revision from public.quotation_lists')),1);
      assert.equal(Number(await scalar('select quantity from public.quotation_list_items')),3);
      assert.equal(await scalar('select category from public.quotation_list_items'),'original');
    });
    await t.test('invalid quantity, reference rows, duplicate ids and invalid titles rollback atomically', async () => {
      for (const quantity of [0, -1, 'NaN', 'Infinity']) {
        await assert.rejects(save(1, [{ ...items[0], quantity }]), /check constraint/i);
      }
      await assert.rejects(save(1, [{ ...items[0], id: tabB, occurrence_id: reference.id }]), /no es una pieza cotizable/i);
      await assert.rejects(save(1, [items[0], items[0]]), /repetidos/i);
      await assert.rejects(save(1, [{ ...items[0], quantity: 9 }], ''), /check constraint/i);
      assert.equal(Number(await scalar('select quantity from public.quotation_list_items')), 3);
      assert.equal(Number(await scalar('select revision from public.quotation_lists')), 1);
    });
    await t.test('reimport preserves list snapshots and does not duplicate rows', async () => {
      await db.exec('reset role');
      await db.exec(seed);
      await asUser(alice);
      assert.equal(await scalar('select count(*)::int from public.part_occurrences'), catalog.reduce((n,c)=>n+c.part_occurrences.length,0));
      assert.equal(await scalar('select count(*)::int from public.quotation_list_items'), 1);
    });
    let leaseB;
    await t.test('expired lease can be acquired by another user and stale token is rejected', async () => {
      await db.exec('reset role');
      await db.query("update public.list_edit_leases set expires_at=clock_timestamp()-interval '1 second' where list_id=$1", [list]);
      await asUser(bob);
      leaseB = await scalar('select public.acquire_list_lease($1,$2)', [list, tabB]);
      assert.equal(leaseB.acquired, true);
      assert.notEqual(leaseB.token, leaseA.token);
      await asUser(alice);
      await assert.rejects(save(1, []), /permiso de edición/i);
      await scalar('select public.release_list_lease($1,$2,$3)', [list, tabA, leaseA.token]);
      // A delayed release cannot delete a replacement lease.
      await asUser(bob);
      await scalar('select public.renew_list_lease($1,$2,$3)', [list, tabB, leaseB.token]);
    });
    await t.test('another user can edit an earlier shared list and delete it with the current lease', async () => {
      await db.query('select public.save_quotation_list($1,$2,$3,$4,$5,$6,$7,$8::jsonb)',
        [list, tabB, leaseB.token, 1, 'Editada por Luis', '', '', JSON.stringify([{...items[0],quantity:5,category:undefined}])]);
      assert.equal(await scalar('select updated_by from public.quotation_lists'), bob);
      assert.equal(await scalar('select created_by from public.quotation_lists'), alice);
      assert.equal(await scalar('select ot from public.quotation_lists'),'OT-001');
      assert.equal(await scalar('select category from public.quotation_list_items'),'original');
      assert.equal(await scalar('select list_code from public.quotation_lists'),initialCode);
      await scalar('select public.delete_quotation_list($1,$2,$3)', [list, tabB, leaseB.token]);
      assert.equal(await scalar('select count(*)::int from public.quotation_list_items'), 0);
    });
    await t.test('deleted codes are never reused and numbers above 9999 are not truncated',async()=>{
      await asUser(alice);
      await scalar('select public.create_quotation_list($1,$2)',[tabA,'New list']);
      const number=Number(await scalar('select list_number from public.quotation_lists'));
      assert.ok(number>3);
      await db.exec('reset role');
      await db.exec("select setval('private.quotation_list_number_seq',9999,false)");
      await asUser(alice);
      await scalar('select public.create_quotation_list($1,$2)',[tabB,'Boundary']);
      await scalar('select public.create_quotation_list($1,$2)',[itemId,'Beyond boundary']);
      assert.equal(await scalar('select list_code from public.quotation_lists where id=$1',[tabB]),'LISREP9999');
      assert.equal(await scalar('select list_code from public.quotation_lists where id=$1',[itemId]),'LISREP10000');
    });
  } finally {
    await db.close();
  }
});
