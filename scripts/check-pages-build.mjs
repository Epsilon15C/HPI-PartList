import assert from 'node:assert/strict';
import {readFile,writeFile,readdir,lstat,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve,relative,extname} from 'node:path';
import {loadEnv} from 'vite';

const env=loadEnv('pilot',process.cwd(),'VITE_');
assert.ok(env.VITE_SUPABASE_URL&&env.VITE_SUPABASE_PUBLISHABLE_KEY,'Configurar las variables Supabase de publicación (.env.pilot en local o variables de Cloudflare)');
const project=new URL(env.VITE_SUPABASE_URL);
assert.equal(project.protocol,'https:');
assert.ok(env.VITE_SUPABASE_PUBLISHABLE_KEY.startsWith('sb_publishable_'),'La web requiere una clave publicable');
const root=resolve('dist'),files=[];
async function visit(directory){
  for(const entry of await readdir(directory,{withFileTypes:true})){
    const path=resolve(directory,entry.name),info=await lstat(path);
    assert.ok(!info.isSymbolicLink(),'No publicar enlaces simbólicos');
    if(entry.isDirectory()){assert.equal(relative(root,path),'assets','Directorio inesperado en dist');await visit(path);continue;}
    const name=relative(root,path).replaceAll('\\','/');
    assert.ok(name==='index.html'||name==='_redirects'||(/^assets\//.test(name)&&['.js','.mjs','.css','.svg','.png','.ico','.woff','.woff2'].includes(extname(name))),'Archivo inesperado para el frontend: '+name);
    assert.ok(info.size<=25*1024*1024,'Un archivo supera el límite de Pages: '+name);
    const bytes=await readFile(path);
    if(['.js','.mjs','.html'].includes(extname(name)))assert.ok(!/sb_secret_[A-Za-z0-9_-]{15,}/.test(bytes.toString('utf8')),'Se detectó una clave secreta en la compilación');
    files.push({name,bytes:info.size,sha256:createHash('sha256').update(bytes).digest('hex')});
  }
}
await visit(root);
assert.ok(files.length>0&&files.length<=1000);
assert.equal((await readFile(resolve(root,'_redirects'),'utf8')).trim(),'/* /index.html 200','Falta el fallback de rutas SPA');
const javascript=(await Promise.all(files.filter(file=>file.name.endsWith('.js')).map(file=>readFile(resolve(root,file.name),'utf8')))).join('\n');
assert.ok(javascript.includes(env.VITE_SUPABASE_URL),'La compilación no apunta al proyecto Supabase configurado');
assert.ok(javascript.includes(env.VITE_SUPABASE_PUBLISHABLE_KEY),'La compilación no incluye la clave publicable configurada');
const report={status:'passed',checkedAt:new Date().toISOString(),supabaseHost:project.hostname,
  spaFallback:true,frontendOnly:true,files:files.sort((a,b)=>a.name.localeCompare(b.name))};
await mkdir('data/pilot',{recursive:true});
await writeFile('data/pilot/cloudflare-build-check.json',JSON.stringify(report,null,2)+'\n');
console.log(JSON.stringify({status:'passed',files:files.length,supabaseHost:project.hostname,frontendOnly:true,spaFallback:true}));
