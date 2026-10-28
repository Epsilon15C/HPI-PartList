// Offline packaging only: never opens the local database or connects to Supabase.
import {readFile,writeFile,copyFile,mkdir,readdir,access} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import {migrationFingerprint} from './migration-fingerprint.mjs';
import assert from 'node:assert/strict';

const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const readJson=async path=>JSON.parse(await readFile(path,'utf8'));
const root=resolve('data/pilot');
const sourcesFile='sources.pilot.local.json';
try{await access(sourcesFile);}catch{await copyFile('sources.local.json',sourcesFile);}
await mkdir(root,{recursive:true});
// A failed regeneration must not leave a previous readiness report looking current.
await writeFile(resolve(root,'manifest.json'),JSON.stringify({status:'generating',cloudWrites:false},null,2));
const imported=spawnSync(process.env.PYTHON||'python',['scripts/import_manuals.py','--sources',sourcesFile,
  '--output',resolve(root,'generated'),'--report',resolve(root,'AUDITORIA_DATOS.md')],{stdio:'inherit'});
if(imported.error)throw imported.error;
if(imported.status!==0)throw new Error('No se generó el paquete: falló la auditoría del importador.');
const sources=(await readJson(sourcesFile)).manuals;
const catalogs=await readJson(resolve(root,'generated/catalog.json'));
const baseline=await readJson('data/generated/catalog.json');
const audits=await readJson(resolve(root,'generated/audit.json'));
for(const catalog of catalogs){
  if(!catalog.manual.pdf_available_page_count)continue;
  const original=baseline.find(item=>item.manual.code===catalog.manual.code);
  assert.ok(original,'Se requiere el catálogo completo local para verificar una demostración');
  assert.equal(catalog.manual.database_sha256,original.manual.database_sha256,'La demo debe usar la misma base completa');
  const rows=item=>{
    const keys=new Map(item.sections.map(section=>[section.id,section.source_key]));
    return item.part_occurrences.map(({id,manual_id,section_id,...part})=>({...part,section_key:keys.get(section_id)}));
  };
  assert.deepEqual(rows(catalog),rows(original),'El PDF demo no debe recortar ni alterar el catálogo');
}
const migrationDir=resolve(root,'migrations');await mkdir(migrationDir,{recursive:true});
const migrations=[];
for(const name of (await readdir('supabase/migrations')).filter(name=>/^\d+_.+\.sql$/.test(name)).sort()){
  const sql=await readFile(resolve('supabase/migrations',name));
  await writeFile(resolve(migrationDir,name),sql);
  migrations.push({name,sha256:hash(sql),normalizedSha256:migrationFingerprint(sql.toString('utf8'))});
}
const seed=await readFile(resolve(root,'generated/seed.sql'));
await writeFile(resolve(root,'catalog-seed.sql'),seed);
const limit=50_000_000; // Conservative decimal-byte ceiling for a Free-plan PDF.
const uploads=[];
for(const catalog of catalogs){
  const manual=catalog.manual,source=sources.find(item=>item.code===manual.code);
  const actualPdf=source.demo_pdf||source.pdf;
  const pdf=await readFile(actualPdf);
  if(hash(pdf)!==manual.pdf_sha256)throw new Error('El PDF cambió durante la preparación: '+manual.code);
  const originalPages=baseline.find(item=>item.manual.code===manual.code)?.manual.pdf_page_count??null;
  const availablePages=manual.pdf_available_page_count??manual.pdf_page_count;
  uploads.push({code:manual.code,manualId:manual.id,bucket:'manuals',objectPath:manual.pdf_path,
    sourceFile:resolve(actualPdf),bytes:pdf.length,sha256:manual.pdf_sha256,pages:manual.pdf_available_page_count??manual.pdf_page_count,
    catalogPages:manual.pdf_page_count,demoPdf:Boolean(source.demo_pdf),
    originalPages,pageCountMatchesLocal:originalPages===null?null:originalPages===availablePages,
    fitsFreeUpload:pdf.length<=limit});
}
await writeFile(resolve(root,'upload-manifest.json'),JSON.stringify(uploads,null,2)+'\n');
const counts=catalogs.map(catalog=>({code:catalog.manual.code,id:catalog.manual.id,
  groups:catalog.sections.filter(item=>item.kind==='group').length,
  subgroups:catalog.sections.filter(item=>item.kind==='subgroup').length,
  sections:catalog.sections.length,pages:catalog.section_pages.length,
  parts:catalog.part_occurrences.length,supplementary:catalog.supplementary.length,
  catalogPages:catalog.manual.pdf_page_count,availablePdfPages:catalog.manual.pdf_available_page_count??catalog.manual.pdf_page_count,
  unavailablePdfReferences:catalog.part_occurrences.filter(part=>part.pdf_page>(catalog.manual.pdf_available_page_count??catalog.manual.pdf_page_count)).length}));
const blockers=uploads.filter(item=>!item.fitsFreeUpload).map(item=>item.code+': PDF supera 50.000.000 bytes; pendiente de optimización para Free.');
for(const item of uploads)if(item.pageCountMatchesLocal===false&&!item.demoPdf)blockers.push(item.code+': cambió el número de páginas frente al catálogo local; revisar antes de cargar.');
const warnings=audits.flatMap(audit=>audit.checks.filter(check=>!check.ok&&check.severity==='warning').map(check=>({code:audit.code,check:check.name,detail:check.detail})));
const artifacts=[];
for(const name of ['catalog-seed.sql','upload-manifest.json','generated/catalog.json','generated/audit.json'])artifacts.push({name,sha256:hash(await readFile(resolve(root,name)))});
const manifest={status:blockers.length?'pending_pdf':'prepared',cloudWrites:false,generatedAt:new Date().toISOString(),
  scope:'Catalog only. No local users, quotations, lease tokens or credentials.',
  freeUploadLimitBytes:limit,migrations,artifacts,counts,warnings,blockers};
await writeFile(resolve(root,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
await writeFile(resolve(root,'LEEME.md'),`# Paquete privado del piloto\n\nEstado: ${manifest.status}. No se ha conectado a Supabase.\n\n`+
  `1. Validar con \`npm run pilot:verify\`.\n2. Seguir \`docs/PREPARACION_PILOTO.md\` antes de cargar datos.\n`+
  `3. Aplicar las migraciones originales en orden mediante un único método que registre su historial. Las copias en migrations/ son una referencia verificable.\n`+
  `4. Importar catalog-seed.sql como propietario, después de las migraciones.\n5. Subir cada PDF al bucket privado manuals en objectPath de upload-manifest.json.\n\n`+
  `El paquete contiene datos de la empresa y rutas locales. No publicarlo ni incluirlo en el frontend.\n`+
  uploads.filter(item=>item.demoPdf).map(item=>`\nPDF de demostración ${item.code}: páginas 1–${item.pages} de ${item.catalogPages}; catálogo completo conservado.\n`).join('')+
  `Si optimizas un PDF, actualiza sources.pilot.local.json y ejecuta pilot:prepare y pilot:verify otra vez. No reutilices el seed o la ruta anteriores.\n\n`+
  `Pendientes: ${blockers.length?blockers.join(' '):'ninguno por tamaño; faltan las comprobaciones reales en Supabase.'}\n`);
console.log(JSON.stringify({status:manifest.status,migrations:migrations.length,manuals:counts.length,
  parts:counts.reduce((total,item)=>total+item.parts,0),blockers,output:'data/pilot',cloudWrites:false},null,2));
