// Uses disposable PostgreSQL in memory; no cloud or data/local-postgres access.
import assert from 'node:assert/strict';
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {PGlite} from '@electric-sql/pglite';
import {migrationFingerprint} from './migration-fingerprint.mjs';
const root=resolve('data/pilot'),hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const manifest=JSON.parse(await readFile(resolve(root,'manifest.json'),'utf8'));
const reportPath=resolve(root,'validation.json');
await writeFile(reportPath,JSON.stringify({status:'running',realSupabaseTested:false}));
const db=new PGlite();
try{
  assert.ok(['prepared','pending_pdf'].includes(manifest.status),'Regenerar paquete: preparación incompleta');
  const names=(await readdir('supabase/migrations')).filter(name=>/^\d+_.+\.sql$/.test(name)).sort();
  assert.deepEqual(manifest.migrations.map(item=>item.name),names,'El paquete debe contener todas las migraciones vigentes');
  assert.deepEqual((await readdir(resolve(root,'migrations'))).filter(name=>name.endsWith('.sql')).sort(),names,'Revisar migraciones extra o faltantes en el paquete');
  for(const item of manifest.artifacts)assert.equal(hash(await readFile(resolve(root,item.name))),item.sha256,'Archivo de carga alterado: '+item.name);
  await db.exec(`create role anon;create role authenticated;create schema auth;create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
    grant usage on schema auth to authenticated;grant execute on function auth.uid() to authenticated;
    create schema storage;create table storage.buckets(id text primary key,name text,public boolean);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text);
    alter table storage.objects enable row level security;grant usage on schema storage to authenticated;grant select on storage.objects to authenticated;`);
  for(const item of manifest.migrations){
    const sql=await readFile(resolve(root,'migrations',item.name));
    assert.equal(hash(sql),item.sha256,'Migración de paquete alterada: '+item.name);
    assert.equal(migrationFingerprint(await readFile(resolve('supabase/migrations',item.name),'utf8')),item.normalizedSha256,'Migración fuente cambió: regenerar paquete');
    await db.exec(sql.toString('utf8'));
  }
  const seed=await readFile(resolve(root,'catalog-seed.sql'),'utf8');
  await db.exec(seed);await db.exec(seed);
  const catalogs=JSON.parse(await readFile(resolve(root,'generated/catalog.json'),'utf8'));
  for(const catalog of catalogs){
    const expected=catalog.part_occurrences;
    const columns=Object.keys(expected[0]).map(key=>'"'+key+'"').join(',');
    const actual=(await db.query(`select ${columns} from public.part_occurrences where manual_id=$1 order by id`,[catalog.manual.id])).rows;
    const comparable=row=>({...row,quantity_numeric:row.quantity_numeric===null?null:String(row.quantity_numeric)});
    assert.deepEqual(actual.map(comparable),[...expected].sort((a,b)=>a.id.localeCompare(b.id)).map(comparable),'Verificar todo el contenido de las apariciones importadas');
  }
  const scalar=async(sql,args=[])=>Object.values((await db.query(sql,args)).rows[0])[0];
  // Query all public tables rather than assuming internal lease-table names.
  const relations=(await db.query(`select c.relname,c.relrowsecurity from pg_class c join pg_namespace n on n.oid=c.relnamespace
    where n.nspname='public' and c.relkind='r'`)).rows;
  for(const relation of relations){
    assert.equal(relation.relrowsecurity,true,'RLS no habilitada: '+relation.relname);
    assert.equal(await scalar(`select has_table_privilege('anon',$1,'SELECT')`,['public.'+relation.relname]),false,'Acceso anónimo a '+relation.relname);
    for(const privilege of ['INSERT','UPDATE','DELETE'])assert.equal(await scalar(`select has_table_privilege('authenticated',$1,$2)`,['public.'+relation.relname,privilege]),false,'Escritura directa: '+relation.relname);
  }
  for(const expected of manifest.counts){
    assert.equal(await scalar('select count(*)::int from public.manuals where id=$1 and is_current',[expected.id]),1);
    for(const [table,key]of [['sections','sections'],['part_occurrences','parts'],['manual_supplementary_data','supplementary']])assert.equal(await scalar(`select count(*)::int from public.${table} where manual_id=$1`,[expected.id]),expected[key],expected.code+'/'+table);
    assert.equal(await scalar('select count(*)::int from public.section_pages p join public.sections s on s.id=p.section_id where s.manual_id=$1',[expected.id]),expected.pages);
    assert.equal(await scalar('select pdf_page_count from public.manuals where id=$1',[expected.id]),expected.catalogPages);
    assert.equal(await scalar('select coalesce(pdf_available_page_count,pdf_page_count) from public.manuals where id=$1',[expected.id]),expected.availablePdfPages);
    assert.equal(await scalar('select count(*)::int from public.part_occurrences where manual_id=$1 and pdf_page>$2',[expected.id,expected.availablePdfPages]),expected.unavailablePdfReferences,'Conservar repuestos sin página de demostración');
  }
  assert.equal(await scalar('select count(*)::int from public.manuals'),manifest.counts.length,'No duplicar manuales al reimportar');
  for(const table of ['auth.users','public.profiles','public.quotation_lists','public.quotation_list_items'])assert.equal(await scalar(`select count(*)::int from ${table}`),0,'El paquete no debe incluir cuentas o listas locales');
  assert.equal(await scalar("select public from storage.buckets where id='manuals'"),false,'Bucket debe ser privado');
  const rpcs=(await db.query(`select p.oid,p.proname from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' and p.proname in
    ('create_quotation_list','acquire_list_lease','renew_list_lease','release_list_lease','save_quotation_list','delete_quotation_list','export_quotation_list')`)).rows;
  assert.equal(new Set(rpcs.map(item=>item.proname)).size,7);
  for(const rpc of rpcs){assert.equal(await scalar("select has_function_privilege('anon',$1::oid,'EXECUTE')",[rpc.oid]),false,rpc.proname);assert.equal(await scalar("select has_function_privilege('authenticated',$1::oid,'EXECUTE')",[rpc.oid]),true,rpc.proname);}
  const uploads=JSON.parse(await readFile(resolve(root,'upload-manifest.json'),'utf8'));
  for(const item of uploads)assert.equal(hash(await readFile(item.sourceFile)),item.sha256,'PDF cambió: regenerar '+item.code);
  const report={status:'passed',checkedAt:new Date().toISOString(),environment:'PGlite in memory; simulated Auth/Storage contracts',realSupabaseTested:false,
    checks:['All migrations in chronological order','Seed repeated without duplicates','Exact occurrence content round trip','Expected catalog counts','RLS enabled and direct writes denied','RPC grants','Private PDF bucket','No local users or quotations','Artifact and PDF hashes'],
    migrations:names.length,manuals:manifest.counts.length,blockers:manifest.blockers,readyForFreeUpload:manifest.blockers.length===0};
  await writeFile(reportPath,JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2));
}catch(error){await writeFile(reportPath,JSON.stringify({status:'failed',error:error.message,realSupabaseTested:false},null,2));throw error;}
finally{await db.close();}
