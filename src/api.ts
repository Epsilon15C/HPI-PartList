import { createClient } from '@supabase/supabase-js';
import type {Manual, Section, PartsPage, Quote, QuoteItem} from './types';

const project = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
export const supabase = project && key ? createClient(project, key) : null;
export const localMode = import.meta.env.DEV && !project;
export const localUsers = [
  {id:'10000000-0000-4000-8000-000000000001',name:'Ana · pruebas'},
  {id:'10000000-0000-4000-8000-000000000002',name:'Luis · pruebas'},
];
let localUser = localUsers[0].id;
if(localMode){try{const saved=sessionStorage.getItem('partes.local-user');if(localUsers.some(user=>user.id===saved))localUser=saved!;}catch{/* Optional local development preference. */}}
export function localIdentity(){return localUser;}
export function selectLocalUser(id: string) {localUser=id;try{sessionStorage.setItem('partes.local-user',id);}catch{/* Optional local development preference. */}}
async function local<T>(path:string, params?: Record<string,unknown>):Promise<T> {
  const response = await fetch('/__local/'+path, {
    method: params ? 'POST' : 'GET',
    headers: {'X-Local-User':localUser, ...(params ? {'Content-Type':'application/json'} : {})},
    body: params ? JSON.stringify(params) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'No se pudo completar la operación');
  return data;
}
function client() {if (!supabase) throw new Error('Servicio no configurado'); return supabase;}
function checked<T>({data,error}:{data:T;error:{message:string}|null}) {if(error) throw new Error(error.message); return data;}
export async function manuals():Promise<Manual[]> {
  return localMode ? local('manuals') : checked(await client().from('manuals').select('*').eq('is_current',true).order('title'))||[];
}
export async function sections(manual:string):Promise<Section[]> {
  if(localMode)return local('sections?manual='+manual);
  const result:Section[]=[];
  for(let offset=0;;offset+=1000){
    const data=checked(await client().from('sections').select('*,section_pages(pdf_page)').eq('manual_id',manual).order('sort_order').order('id').range(offset,offset+999))||[];
    result.push(...data.map(row=>({...row,pdf_pages:(row.section_pages as {pdf_page:number}[]).map(page=>page.pdf_page).sort((a,b)=>a-b)})));
    if(data.length<1000)return result;
  }
}
export async function parts(manual:string,section:string,q:string,page:number,pageSize=10,group=''):Promise<PartsPage> {
  if(![10,20,40].includes(pageSize))throw new Error('Tamaño de página inválido');
  if(localMode) return local('parts?'+new URLSearchParams({manual,section,group,q,page:String(page),pageSize:String(pageSize)}));
  let query = client().from('part_occurrences').select('*',{count:'exact'}).eq('manual_id',manual);
  if(section) query=query.eq('section_id',section);
  const catalogSections=group||q?await sections(manual):[];
  if(group)query=query.in('section_id',[group,...catalogSections.filter(item=>item.parent_id===group).map(item=>item.id)]);
  if(q) {
    // Quote PostgREST filter values; SQL wildcard characters are treated literally.
    const pattern = '%'+q.replace(/[\\%_]/g,'\\$&')+'%';
    const quoted = '"'+pattern.replace(/\\/g,'\\\\').replace(/"/g,'\\"')+'"';
    const subgroupIds=catalogSections.filter(item=>item.kind==='subgroup'&&item.title.toLocaleLowerCase().includes(q.toLocaleLowerCase()));
    const subgroupFilter=subgroupIds.length?`,section_id.in.(${subgroupIds.map(row=>row.id).join(',')})`:'';
    query=query.or(`part_number.ilike.${quoted},description.ilike.${quoted}${subgroupFilter}`);
  }
  const {data,error,count}=await query.order('pdf_page')
    .order('position_sort_key',{nullsFirst:false}).order('source_sort_order',{nullsFirst:false})
    .order('id').range(page*pageSize,(page+1)*pageSize-1);
  if(error) throw new Error(error.message);
  return {data:data||[],count:count||0};
}
export async function lists():Promise<Quote[]> {
  return localMode ? local('lists') : checked(await client().from('quotation_lists').select('*').order('updated_at',{ascending:false}))||[];
}
export async function quoteByCode(code:string):Promise<Quote|null>{
  if(localMode)return local('quote?'+new URLSearchParams({code}));
  return checked(await client().from('quotation_lists').select('*').eq('list_code',code).maybeSingle());
}
export async function items(id:string):Promise<QuoteItem[]> {
  return localMode ? local('items?list='+id) : checked(await client().from('quotation_list_items').select('*').eq('list_id',id).order('sort_order'))||[];
}
export async function rpc<T>(name:string,params:Record<string,unknown>):Promise<T> {
  return localMode ? local('rpc/'+name,params) : checked(await client().rpc(name,params));
}
export async function pdfUrl(manual:Manual):Promise<string> {
  if(localMode) return '/__local/pdf/'+encodeURIComponent(manual.code);
  const {data,error}=await client().storage.from('manuals').createSignedUrl(manual.pdf_path,3600);
  if(error) throw new Error(error.message);
  return data.signedUrl;
}
