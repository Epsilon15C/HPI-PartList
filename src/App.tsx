import {useEffect,useRef,useState} from 'react';
import type {SetStateAction} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {Outlet,useBlocker,useLocation,useNavigate} from 'react-router-dom';
import {readRoute,pageNumber,pageSize as readPageSize,editingSession} from './routing';
import type {Editor,LastAddition,PageControls,WorkspaceContext} from './workspace-context';
import {BookOpen,ClipboardList,Plus,FileSpreadsheet,Trash2,LockKeyhole,Check,LogOut,X,Layers} from 'lucide-react';
import * as api from './api';
import type {Manual,Part,Quote,QuoteItem,Lease} from './types';
import NotFoundPage from './pages/NotFoundPage';
import ManualPicker from './ManualPicker';
import PdfViewer from './PdfViewer';
import {exportQuote} from './export';
import DeleteListDialog from './DeleteListDialog';
import ActionDialog from './ActionDialog';
import type {DialogRequest} from './ActionDialog';

const message=(e:unknown)=>e instanceof Error?e.message:'No se pudo completar la operación';

export default function App(){
  const client=useQueryClient();
  const [user,setUser]=useState(api.localMode?api.localIdentity():'');
  const [email,setEmail]=useState(''),[password,setPassword]=useState('');
  const location=useLocation(),navigate=useNavigate();
  const route=readRoute(location.pathname),routeRef=useRef(route),locationRef=useRef(location);
  routeRef.current=route;locationRef.current=location;
  const params=new URLSearchParams(location.search);
  const nav=route.kind==='lists'?'lists':'manuals',quoteMode=route.activity||'add';
  const libraryRoute=route.kind==='manuals'&&!route.manualId;
  const catalogRoute=Boolean(route.kind==='manuals'&&route.manualId)||Boolean(route.kind==='quote'&&route.editable&&route.activity==='add');
  const manualId=route.manualId||(catalogRoute?params.get('manual')||'':'');
  const section=params.get('grupo')||'',search=catalogRoute?params.get('q')||'':'';
  const groupParam=catalogRoute?params.get('principal')||'':'';
  const listSearch=route.kind==='lists'?params.get('q')||'':'';
  const page=pageNumber(params.get('pagina')),pageSize=readPageSize(params.get('tamano'));
  const [query,setQuery]=useState(search.trim());
  const remembered=useRef(new Map<string,string>()),lastManualPath=useRef('/manuales');
  const [routeLeaseError,setRouteLeaseError]=useState(''),[loadingEditor,setLoadingEditor]=useState(false),[leaseAttempt,setLeaseAttempt]=useState(0);
  const acquireQueue=useRef<Promise<void>>(Promise.resolve());
  useEffect(()=>{remembered.current.set(location.pathname,location.search);if(route.kind==='manuals')lastManualPath.current=location.pathname;},[location.pathname,location.search]);
  function go(path:string,replace=false){void navigate(path,{replace});}
  function rememberedUrl(path:string){return path+(remembered.current.get(path)||'');}
  function patchParams(patch:Record<string,string|null>){
    const current=locationRef.current,next=new URLSearchParams(current.search);
    for(const [key,value]of Object.entries(patch)){if(value===null||value==='')next.delete(key);else next.set(key,value);}
    go(current.pathname+(next.size?'?'+next.toString():''),true);
  }
  function setSearch(value:string){patchParams({q:value,pagina:null});}
  function setListSearch(value:string){patchParams({q:value,pagina:null});}
  function setSection(value:string){const selected=sections.data?.find(item=>item.id===value);patchParams({grupo:value,principal:selected?.parent_id||group,pagina:null});}
  function setGroup(value:string){patchParams({principal:value,grupo:null,pagina:null});}
  function setPage(value:number){patchParams({pagina:value?String(value+1):null});}
  function setPageSize(value:number){patchParams({tamano:value===10?null:String(value),pagina:null});}
  function quoteUrl(code:string,activity?:'editar'|'agregar',itemId?:string){
    const path='/listas/'+encodeURIComponent(code)+(activity?'/'+activity:'');
    let search=remembered.current.get(path)||'';
    if(activity==='agregar'&&!search){
      const sourcePath=lastManualPath.current;
      const selected=readRoute(sourcePath).manualId;
      const source=new URLSearchParams(selected?remembered.current.get(sourcePath)||'':'');
      if(selected)source.set('manual',selected);
      search=source.size?'?'+source.toString():'';
    }
    if(itemId){const next=new URLSearchParams(search),index=displayedItems.findIndex(item=>item.id===itemId);if(index>=0){next.set('pagina',String(Math.floor(index/readPageSize(next.get('tamano')))+1));}search=next.size?'?'+next.toString():'';}
    return path+search;
  }
  function selectManual(id:string){
    const next=new URLSearchParams(routeRef.current.kind==='manuals'&&!routeRef.current.manualId?'':locationRef.current.search);next.delete('grupo');next.delete('principal');next.delete('pagina');
    if(routeRef.current.kind==='quote'&&routeRef.current.editable){next.set('manual',id);go('/listas/'+routeRef.current.code+'/agregar'+(next.size?'?'+next.toString():''));}
    else{next.delete('manual');go('/manuales/'+id+(next.size?'?'+next.toString():''));}
  }
  const [error,setError]=useState(''),[notice,setNotice]=useState(''),[working,setWorking]=useState(false);
  const [editor,setEditorState]=useState<Editor|null>(null),[dirty,setDirtyState]=useState(false),[saving,setSaving]=useState(false);
  const [lastAddition,setLastAddition]=useState<LastAddition|null>(null),[focusItemId,setFocusItemId]=useState<string|null>(null);
  const [dialog,setDialog]=useState<DialogRequest|null>(null);
  const dialogResolve=useRef<((choice:string)=>void)|null>(null);
  const [pdf,setPdf]=useState<{manual:Manual;page:number}|null>(null);
  const [manualPickerOpen,setManualPickerOpen]=useState(false);
  const [newTitle,setNewTitle]=useState<string|null>(null);
  const [deleteTarget,setDeleteTarget]=useState<Quote|null>(null),[deleteBusy,setDeleteBusy]=useState(false),[deleteError,setDeleteError]=useState('');
  const deleting=useRef(false);
  const [quantities,setQuantities]=useState<Record<string,string>>({});
  const generation=useRef(0),saveInFlight=useRef(false),leaseRef=useRef<Editor|null>(null);
  const dirtyRef=useRef(dirty),savePromise=useRef<Promise<boolean>|null>(null);
  leaseRef.current=editor;
  dirtyRef.current=dirty;
  function setEditor(value:SetStateAction<Editor|null>){const next=typeof value==='function'?value(leaseRef.current):value;leaseRef.current=next;setEditorState(next);}
  function setDirty(value:boolean){dirtyRef.current=value;setDirtyState(value);}
  function ask(request:DialogRequest):Promise<string>{return new Promise(resolve=>{dialogResolve.current=resolve;setDialog(request);});}
  function answer(choice:string){const resolve=dialogResolve.current;dialogResolve.current=null;setDialog(null);resolve?.(choice);}
  const blocker=useBlocker(({nextLocation})=>{
    const current=leaseRef.current;if(!current)return false;
    const next=readRoute(nextLocation.pathname);
    return !(next.kind==='quote'&&next.editable&&next.code===current.quote.list_code);
  });
  const authorized=Boolean(user);
  const manuals=useQuery({queryKey:['manuals',user],queryFn:api.manuals,enabled:authorized});
  const activeManual=manualId?manuals.data?.find(m=>m.id===manualId):undefined;
  const sections=useQuery({queryKey:['sections',user,activeManual?.id],queryFn:()=>api.sections(activeManual!.id),enabled:authorized&&catalogRoute&&!!activeManual});
  const group=groupParam||sections.data?.find(item=>item.id===section)?.parent_id||'';
  const parts=useQuery({queryKey:['parts',user,activeManual?.id,group,section,query,page,pageSize],queryFn:()=>api.parts(activeManual!.id,section,query,page,pageSize,group),enabled:authorized&&catalogRoute&&!!activeManual});
  const lists=useQuery({queryKey:['lists',user],queryFn:api.lists,enabled:authorized,refetchInterval:15000});
  const listFilter=listSearch.trim().toLocaleLowerCase();
  const filteredLists=(lists.data||[]).filter(quote=>[quote.list_code,quote.title,quote.reference,quote.ot].some(value=>(value||'').toLocaleLowerCase().includes(listFilter)));
  const routeSnapshot=useQuery({queryKey:['quote-route',user,route.code],enabled:authorized&&route.kind==='quote',retry:1,refetchInterval:15000,queryFn:async()=>{
    const quote=await api.quoteByCode(route.code!);
    return quote?api.rpc<{quote:Quote;items:QuoteItem[]}>('export_quotation_list',{p_list:quote.id}):null;
  }});
  const matchingEditor=route.kind==='quote'&&route.editable&&editor?.quote.list_code===route.code?editor:null;
  const view=route.kind==='quote'&&!route.editable?routeSnapshot.data:null;
  const activeQuote=route.kind==='quote'?(matchingEditor?.quote||routeSnapshot.data?.quote):undefined;
  const displayedItems=matchingEditor?.items||view?.items||[];
  function controls(total:number):PageControls{
    const current=Math.min(page,Math.max(0,Math.ceil(total/pageSize)-1));
    return {page:current,pageSize,start:current*pageSize,end:(current+1)*pageSize,setPage,changeSize:setPageSize};
  }
  const listPagination=controls(filteredLists.length),itemPagination=controls(displayedItems.length);
  const addedQuantities=new Map<string,number>();
  for(const item of matchingEditor?.items||[])addedQuantities.set(item.occurrence_id,(addedQuantities.get(item.occurrence_id)||0)+Number(item.quantity||0));
  useEffect(()=>{
    if(!focusItemId||route.kind!=='quote'||route.activity==='add')return;
    const index=displayedItems.findIndex(item=>item.id===focusItemId);
    if(index>=0&&page!==Math.floor(index/pageSize))setPage(Math.floor(index/pageSize));
  },[focusItemId,route.code,route.activity,pageSize]);
  useEffect(()=>{
    let total:number|undefined;
    if(route.kind==='lists'&&!lists.isPending)total=filteredLists.length;
    else if(route.kind==='quote'&&route.activity==='review'&&(matchingEditor||view))total=displayedItems.length;
    else if(catalogRoute&&!parts.isFetching&&parts.data)total=parts.data.count;
    if(total!==undefined){const last=Math.max(0,Math.ceil(total/pageSize)-1);if(page>last)setPage(last);}
  },[route.kind,route.activity,lists.isPending,filteredLists.length,displayedItems.length,parts.isFetching,parts.data?.count,page,pageSize]);

  useEffect(()=>{if(api.supabase){void api.supabase.auth.getSession().then(({data})=>setUser(data.session?.user.id||''));const {data}=api.supabase.auth.onAuthStateChange((_event,session)=>{setUser(session?.user.id||'');if(!session){setEditor(null);setDirty(false);client.clear();}});return()=>data.subscription.unsubscribe();}},[client]);
  useEffect(()=>{const normalized=search.trim();if(normalized===query)return;const timer=setTimeout(()=>setQuery(normalized),300);return()=>clearTimeout(timer);},[search,query]);
  useEffect(()=>{const handler=(event:BeforeUnloadEvent)=>{if(dirty||saving){event.preventDefault();}};window.addEventListener('beforeunload',handler);return()=>window.removeEventListener('beforeunload',handler);},[dirty,saving]);
  useEffect(()=>{
    if(!editor?.token) return;
    const {quote,session,token}=editor;
    const interval=setInterval(()=>{
      void api.rpc('renew_list_lease',{p_list:quote.id,p_session:session,p_token:token}).catch(e=>{
        setEditor(current=>current?.token===token?{...current,valid:false}:current);
        setError('Se perdió el permiso de edición. El borrador sigue en pantalla. '+message(e));
      });
    },30000);
    return()=>clearInterval(interval);
  },[editor?.token]);
  async function execute(action:()=>Promise<void>){setError('');setWorking(true);try{await action();}catch(e){setError(message(e));}finally{setWorking(false);}}
  function change(update:(current:Editor)=>Editor){generation.current++;setEditor(current=>current?update(current):null);setDirty(true);setNotice('');}
  function save():Promise<boolean>{
    if(savePromise.current)return savePromise.current;
    const current=leaseRef.current;
    if(!current||!current.valid){setError('Necesitas un permiso de edición vigente para guardar.');return Promise.resolve(false);}
    if(!current.quote.title.trim()||current.items.some(i=>!Number.isFinite(Number(i.quantity))||Number(i.quantity)<=0)){setError('Ingresa un título y cantidades mayores que cero.');return Promise.resolve(false);}
    saveInFlight.current=true;setSaving(true);setError('');const version=generation.current;
    const task=(async()=>{
      try{
        const revision=await api.rpc<number>('save_quotation_list',{p_list:current.quote.id,p_session:current.session,p_token:current.token,p_revision:current.quote.revision,p_title:current.quote.title,p_ot:current.quote.ot,p_reference:current.quote.reference,p_notes:current.quote.notes,p_items:current.items});
        setEditor(latest=>latest?.token===current.token?{...latest,quote:{...latest.quote,revision,updated_at:new Date().toISOString()}}:latest);
        if(leaseRef.current?.token===current.token&&generation.current===version){setDirty(false);setNotice('Cambios guardados');}
        void client.invalidateQueries({queryKey:['lists']});
        void client.invalidateQueries({queryKey:['quote-route',user,current.quote.list_code]});
        return true;
      }catch(e){setFailedGeneration(version);setError('No se guardaron los cambios. '+message(e));return false;}
      finally{saveInFlight.current=false;savePromise.current=null;setSaving(false);}
    })();
    savePromise.current=task;return task;
  }
  async function flushSave(){
    if(savePromise.current&&!(await savePromise.current))return false;
    for(let attempt=0;dirtyRef.current&&attempt<5;attempt++){if(!(await save()))return false;}
    if(dirtyRef.current){setError('Hay cambios pendientes. Guarda de nuevo antes de continuar.');return false;}
    return true;
  }
  const [failedGeneration,setFailedGeneration]=useState<number|null>(null);
  useEffect(()=>{
    if(!dirty||!editor?.valid||saving||dialog||working||blocker.state==='blocked'||failedGeneration===generation.current||deleteTarget?.id===editor.quote.id)return;
    if(!editor.quote.title.trim()||editor.items.some(i=>Number(i.quantity)<=0||!Number.isFinite(Number(i.quantity))))return;
    const version=generation.current;
    const timer=setTimeout(()=>{void save().then(ok=>{if(!ok)setFailedGeneration(version);});},1500);
    return()=>clearTimeout(timer);
  },[editor,dirty,saving,failedGeneration,deleteTarget,dialog,working,blocker.state]);
  async function closeEditor(){
    if(savePromise.current)await savePromise.current;
    if(dirtyRef.current){
      const choice=await ask({title:'Hay cambios sin guardar',description:<p>La lista <strong>{leaseRef.current?.quote.list_code}</strong> tiene cambios pendientes. Puedes guardarlos antes de salir o seguir editando.</p>,choices:[{id:'cancel',label:'Seguir editando'},{id:'discard',label:'Descartar cambios',danger:true},{id:'save',label:'Guardar y salir',primary:true}]});
      if(choice==='cancel')return false;
      if(choice==='save'&&!(await flushSave()))return false;
    }
    const current=leaseRef.current;
    if(current){try{await api.rpc('release_list_lease',{p_list:current.quote.id,p_session:current.session,p_token:current.token});}catch(e){setError('No se pudo terminar la edición. '+message(e));return false;}}
    setEditor(null);setDirty(false);setLastAddition(null);setFocusItemId(null);setNotice('');return true;
  }
  async function finishEditing(){if(await closeEditor()){setNotice('Edición finalizada.');go(rememberedUrl('/listas'));void client.invalidateQueries({queryKey:['lists']});}}
  async function navigateTo(target:'manuals'|'lists'){
    if(target==='lists'){go(rememberedUrl('/listas'));return;}
    if(leaseRef.current)go(quoteUrl(leaseRef.current.quote.list_code,'agregar'));
    else go(rememberedUrl('/manuales'));
  }
  function showReview(itemId?:string){
    if(!activeQuote)return;
    setFocusItemId(itemId||null);go(quoteUrl(activeQuote.list_code,leaseRef.current?'editar':undefined,itemId));
  }
  async function openView(quote:Quote){setFocusItemId(null);go(quoteUrl(quote.list_code));}
  async function startEditing(quote:Quote){setRouteLeaseError('');setFocusItemId(null);setLeaseAttempt(attempt=>attempt+1);go(quoteUrl(quote.list_code,'editar'));}
  async function addPart(part:Part){
    const current=leaseRef.current;
    if(!current?.valid){setError('Crea una lista o abre una existente para editar antes de agregar piezas.');return;}
    const original=Number(part.quantity_numeric);
    const quantity=Number(quantities[part.id]??(original>0?String(original):''));
    if(!Number.isFinite(quantity)||quantity<=0){setError('Ingresa una cantidad solicitada mayor que cero.');return;}
    const duplicates=current.items.filter(item=>item.occurrence_id===part.id);
    let choice='separate';
    if(duplicates.length){
      choice=await ask({title:'Esta pieza ya está en la lista',description:<><p><strong>{part.part_number}</strong> ya tiene {duplicates.length} línea(s) en esta lista.</p><p>{duplicates.length===1?'Si necesitas otra categoría, agrega una línea independiente. Al sumar se conserva la categoría de la línea existente.':'Hay varias líneas para esta pieza. Revisa la línea que deseas aumentar o agrega otra independiente.'}</p></>,choices:[{id:'cancel',label:'Cancelar'},...(duplicates.length===1?[{id:'merge',label:'Sumar cantidades',primary:true}]:[{id:'review',label:'Revisar líneas'}]),{id:'separate',label:'Agregar otra línea',primary:duplicates.length!==1}]});
      if(choice==='cancel')return;
      if(choice==='review'){showReview(duplicates[0].id);return;}
    }
    if(leaseRef.current?.token!==current.token||!leaseRef.current.valid){setError('Se perdió el permiso de edición. No se agregó la pieza.');return;}
    const duplicate=choice==='merge'?duplicates[0]:undefined;
    const itemId=duplicate?.id||crypto.randomUUID();
    const afterQuantity=duplicate?Number(duplicate.quantity)+quantity:quantity;
    change(value=>({...value,items:duplicate?value.items.map(item=>item.id===itemId?{...item,quantity:afterQuantity}:item):[...value.items,{id:itemId,occurrence_id:part.id,quantity,category:null,notes:'',part_number:part.part_number,description:part.description,unit:part.unit,manual_title:activeManual!.title,pdf_page:part.pdf_page}]}));
    setLastAddition({listId:current.quote.id,itemId,partNumber:part.part_number,quantity,previousQuantity:duplicate?.quantity??null,afterQuantity});setError('');
  }
  function undoAddition(){
    if(!lastAddition||leaseRef.current?.quote.id!==lastAddition.listId||!leaseRef.current.valid)return;
    const item=leaseRef.current.items.find(value=>value.id===lastAddition.itemId);
    if(!item){setLastAddition(null);return;}
    if(lastAddition.previousQuantity!==null&&Number(item.quantity)!==lastAddition.afterQuantity){setError('La cantidad cambió después de agregarla. Ajústala desde Revisar lista para conservar esos cambios.');return;}
    change(current=>({...current,items:lastAddition.previousQuantity===null?current.items.filter(value=>value.id!==lastAddition.itemId):current.items.map(value=>value.id===lastAddition.itemId?{...value,quantity:lastAddition.previousQuantity!}:value)}));setLastAddition(null);
  }
  async function exportSaved(quote:Quote){
    const current=leaseRef.current;
    if(current?.quote.id===quote.id&&!(await flushSave()))return;
    const snapshot=await api.rpc<{quote:Quote;items:QuoteItem[]}>('export_quotation_list',{p_list:quote.id});
    const missing=snapshot.items.filter(item=>!item.category);
    if(missing.length){
      const choice=await ask({title:'Hay repuestos sin categoría',description:<p>{missing.length} ítem(s) no tienen categoría. Puedes revisarlos o exportar esta versión guardada de todos modos.</p>,choices:[{id:'cancel',label:'Cancelar'},{id:'review',label:'Revisar categorías'},{id:'export',label:'Exportar de todos modos',primary:true}]});
      if(choice==='cancel')return;
      if(choice==='review'){
        if(leaseRef.current?.quote.id===quote.id)showReview(missing[0].id);
        else{setFocusItemId(missing[0].id);const path='/listas/'+snapshot.quote.list_code;const next=new URLSearchParams(remembered.current.get(path)||'');next.set('pagina',String(Math.floor(snapshot.items.findIndex(item=>item.id===missing[0].id)/readPageSize(next.get('tamano')))+1));go(path+'?'+next.toString());}
        return;
      }
    }
    await exportQuote(snapshot.quote,snapshot.items);
  }
  async function duplicate(quote:Quote){
    if(editor&&!(await closeEditor()))return;
    const entries=await api.items(quote.id), id=crypto.randomUUID();
    await api.rpc('create_quotation_list',{p_id:id,p_title:quote.title+' — copia'});
    const lease=await api.rpc<Lease>('acquire_list_lease',{p_list:id,p_session:id});
    if(!lease.acquired)throw new Error('No se pudo abrir la copia');
    try{await api.rpc('save_quotation_list',{p_list:id,p_session:id,p_token:lease.token,p_revision:0,p_title:quote.title+' — copia',p_ot:quote.ot,p_reference:quote.reference,p_notes:quote.notes,p_items:entries.map(item=>({...item,id:crypto.randomUUID()}))});}
    finally{await api.rpc('release_list_lease',{p_list:id,p_session:id,p_token:lease.token});}
    await client.invalidateQueries({queryKey:['lists']});setNotice('Lista duplicada');go(rememberedUrl('/listas'));
  }
  function requestDelete(quote:Quote){setDeleteError('');setDeleteTarget(quote);}
  async function confirmDelete(){
    if(!deleteTarget||deleting.current||saveInFlight.current)return;
    deleting.current=true;setDeleteBusy(true);setDeleteError('');
    const target=deleteTarget;
    const current=leaseRef.current;
    const own=current?.quote.id===target.id&&current.valid;
    const session=own?current.session:crypto.randomUUID();
    let token=own?current.token:undefined;
    let acquired=false,deleted=false;
    try{
      if(!own){
        const lease=await api.rpc<Lease>('acquire_list_lease',{p_list:target.id,p_session:session});
        if(!lease.acquired)throw new Error(`${lease.editor||'Otra persona'} está editando esta lista. Podrás eliminarla cuando termine de editar.`);
        token=lease.token;acquired=true;
      }
      await api.rpc('delete_quotation_list',{p_list:target.id,p_session:session,p_token:token});
      deleted=true;
      if(current?.quote.id===target.id){setEditor(null);setDirty(false);setFailedGeneration(null);}
      if(routeRef.current.code===target.list_code)go(rememberedUrl('/listas'),true);
      void client.invalidateQueries({queryKey:['quote-route']});
      client.setQueriesData<Quote[]>({queryKey:['lists']},old=>old?.filter(quote=>quote.id!==target.id));
      void client.invalidateQueries({queryKey:['lists']});
      if(!current||current.quote.id===target.id)setNotice('Lista eliminada');
      setDeleteTarget(null);
    }catch(e){setDeleteError(message(e));}
    finally{
      if(acquired&&!deleted)await api.rpc('release_list_lease',{p_list:target.id,p_session:session,p_token:token}).catch(()=>{});
      deleting.current=false;setDeleteBusy(false);
    }
  }
  const blockerRef=useRef(blocker),handlingBlock=useRef(false);blockerRef.current=blocker;
  useEffect(()=>{
    if(blocker.state!=='blocked'){handlingBlock.current=false;return;}
    if(handlingBlock.current||dialog||working)return;
    handlingBlock.current=true;setWorking(true);
    void (async()=>{
      try{const allowed=await closeEditor();const latest=blockerRef.current;if(latest.state==='blocked'){if(allowed)latest.proceed();else latest.reset();}}
      catch(error){setError(message(error));if(blockerRef.current.state==='blocked')blockerRef.current.reset();}
      finally{setWorking(false);}
    })();
  },[blocker.state,dialog,working]);
  useEffect(()=>{
    setRouteLeaseError('');
    if(!authorized||route.kind!=='quote'||!route.editable||!routeSnapshot.data?.quote||leaseRef.current?.quote.list_code===route.code){setLoadingEditor(false);return;}
    let cancelled=false;const quote=routeSnapshot.data.quote,session=editingSession(user);
    setLoadingEditor(true);
    const task=acquireQueue.current.catch(()=>{}).then(async()=>{
      if(cancelled)return;
      let lease:Lease|undefined,installed=false;
      try{
        lease=await api.rpc<Lease>('acquire_list_lease',{p_list:quote.id,p_session:session});
        if(!lease.acquired){if(!cancelled)setRouteLeaseError(`${lease.editor||'Otra persona'} está editando esta lista. Puedes consultarla mientras tanto.`);return;}
        const snapshot=await api.rpc<{quote:Quote;items:QuoteItem[]}>('export_quotation_list',{p_list:quote.id});
        if(cancelled||routeRef.current.code!==quote.list_code||!routeRef.current.editable)return;
        setEditor({quote:snapshot.quote,items:snapshot.items,session,token:lease.token!,valid:true});installed=true;
        setDirty(false);setFailedGeneration(null);setLastAddition(null);setNotice('Todos los cambios guardados');
      }catch(error){if(!cancelled)setRouteLeaseError(message(error));}
      finally{
        if(lease?.acquired&&!installed)await api.rpc('release_list_lease',{p_list:quote.id,p_session:session,p_token:lease.token}).catch(()=>{});
        if(!cancelled)setLoadingEditor(false);
      }
    });
    acquireQueue.current=task;
    return()=>{cancelled=true;};
  },[authorized,user,route.code,Boolean(route.editable),routeSnapshot.data?.quote.id,leaseAttempt]);
  useEffect(()=>{setError('');setPdf(null);setManualPickerOpen(false);},[location.pathname]);
  const invalidRoute=route.kind==='not-found'&&location.pathname!=='/'&&location.pathname!=='/ingresar';
  const missingManual=Boolean(catalogRoute&&manualId&&manuals.isSuccess&&!activeManual);
  const missingQuote=route.kind==='quote'&&routeSnapshot.isSuccess&&!routeSnapshot.data;
  const loadingQuote=route.kind==='quote'&&(routeSnapshot.isPending||Boolean(route.editable&&!matchingEditor&&!routeLeaseError&&!missingQuote));
  const workspace:WorkspaceContext={manuals,activeManual,sections,parts,lists,filteredLists,listSearch,setListSearch,listPagination,
    editor:matchingEditor,activeQuote,displayedItems,lastAddition,working,saving,showReview,undoAddition,selectManual,openManualPicker:()=>setManualPickerOpen(true),backToLibrary:()=>go(rememberedUrl('/manuales')),group,setGroup,section,setSection,search,setSearch,query,
    quantities,setQuantity:(id,value)=>setQuantities(current=>({...current,[id]:value})),addedQuantities,addPart,openPdf:(manual,page)=>setPdf({manual,page}),page,pageSize,setPage,setPageSize,
    execute,newList:()=>setNewTitle(''),openView,startEditing,duplicate,exportSaved,requestDelete,activity:quoteMode,itemPagination,focusItemId,
    patchQuote:patch=>change(current=>({...current,quote:{...current.quote,...patch}})),
    patchItem:(id,patch)=>change(current=>({...current,items:current.items.map(item=>item.id===id?{...item,...patch}:item)})),
    removeItem:id=>{change(current=>({...current,items:current.items.filter(item=>item.id!==id)}));if(lastAddition?.itemId===id)setLastAddition(null);},
  };
  const activeError=error||[manuals.error,sections.error,parts.error,lists.error].filter(Boolean).map(message)[0];
  if(!authorized)return <main className="login"><div className="brand-mark"><Layers size={28}/></div><small>BIBLIOTECA TÉCNICA</small><h1>Partes</h1><p>Manuales conectados.<br/>Repuestos listos para cotizar.</p>{api.supabase?<form onSubmit={e=>{e.preventDefault();void execute(async()=>{const result=await api.supabase!.auth.signInWithPassword({email,password});if(result.error)throw result.error;});}}><label>Correo<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Contraseña<input type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="primary" disabled={working}>Ingresar</button></form>:<p>La conexión de este entorno aún no está disponible.</p>}{error&&<p className="error" role="alert">{error}</p>}</main>;
  return <div className="app-shell">
    <aside className="rail"><a className="brand" href="#" onClick={e=>{e.preventDefault();if(!working)void execute(()=>navigateTo('manuals'));}}><div className="brand-mark"><Layers size={22}/></div><span>partes<small>BIBLIOTECA TÉCNICA</small></span></a><div className="rail-caption">ESPACIO DE TRABAJO</div><nav><button className={route.kind==='manuals'||(route.kind==='quote'&&quoteMode==='add')?'active':''} disabled={working} onClick={()=>void execute(()=>navigateTo('manuals'))}><BookOpen size={18}/>Manuales<span>{manuals.data?.length||0}</span></button><button className={route.kind==='lists'||(route.kind==='quote'&&quoteMode==='review')?'active':''} disabled={working} onClick={()=>void execute(()=>navigateTo('lists'))}><ClipboardList size={18}/>Listas de repuestos<span>{lists.data?.length||0}</span></button></nav><div className="rail-footer"><div className="avatar">{api.localMode?user===api.localUsers[0].id?'A':'L':'U'}</div><div><strong>{api.localMode?'Usuario de prueba':'Cuenta de empresa'}</strong><small>{api.localMode?'Entorno local':'Sesión iniciada'}</small></div></div></aside>
    <div className="workspace">
      {api.localMode&&<div className="local-banner"><span><span className="dot"/>Desarrollo local · Datos reales · Acceso de prueba</span><label>Probar como <select aria-label="Usuario de prueba" value={user} disabled={saving||working||loadingEditor} onChange={e=>{const id=e.target.value;void execute(async()=>{if(editor&&!(await closeEditor()))return;api.selectLocalUser(id);setUser(id);client.clear();go('/listas');});}}>{api.localUsers.map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select></label></div>}
      <header className="topbar"><span>Biblioteca / {nav==='lists'?'Listas de repuestos':activeQuote&&quoteMode==='review'?'Listas de repuestos / '+activeQuote.list_code:'Manuales'}</span><div className="top-actions">{!api.localMode&&<button onClick={()=>void execute(async()=>{if(editor&&!(await closeEditor()))return;await api.supabase!.auth.signOut();go('/ingresar');})}><LogOut size={15}/>Salir</button>}<button className="primary" disabled={working||saving} onClick={()=>setNewTitle('')}><Plus size={17}/>Nueva lista</button></div></header>
      <div className="content">
        {!invalidRoute&&!missingManual&&!missingQuote&&!routeLeaseError&&<div className="page-heading"><div><small>REPUESTOS Y DOCUMENTACIÓN</small><h1>{nav==='manuals'?(libraryRoute?'Biblioteca de manuales.':activeQuote&&quoteMode==='review'?'Revisa tu lista de repuestos.':'Encuentra la pieza correcta.'):'Tus solicitudes, en un lugar.'}</h1><p>{nav==='manuals'?(libraryRoute?'Busca el documento por marca, clase, tipo, modelo o número de parte.':activeQuote&&quoteMode==='review'?'Ajusta cantidades, categorías y observaciones antes de exportar.':'Explora el manual, verifica la referencia y prepara tu lista.'):'Listas compartidas con edición de una persona a la vez.'}</p></div><span className="outline-tag"><LockKeyhole size={14}/>Espacio de empresa</span></div>}
        {activeError&&<div className="alert error" role="alert">{activeError}<button onClick={()=>{setError('');void client.invalidateQueries();}} aria-label="Reintentar"><X size={16}/></button></div>}
        {notice&&!editor&&<div className="alert" role="status"><Check size={16}/>{notice}</div>}
        {activeQuote&&route.kind==='quote'&&!loadingQuote&&!routeLeaseError&&!missingQuote&&!routeSnapshot.error&&<section className="active-list" aria-label="Lista activa">
          <div className="active-list-context"><div><small>{editor?'EDITANDO LISTA':'CONSULTA DE LISTA'}</small><h2><span className="list-code">{activeQuote.list_code}</span> — {activeQuote.title}</h2><p>OT: {activeQuote.ot||'Sin OT'} · Referencia / equipo: {activeQuote.reference||'Sin referencia'}</p></div><div className="save-status" role="status"><span className={'dot '+(editor&&!editor.valid?'warning':'')}/>{editor?saving?'Guardando…':!editor.valid?'Permiso de edición perdido':dirty?'Cambios pendientes':notice||'Todos los cambios guardados':'Solo lectura'}</div></div>
          <div className="active-list-controls"><nav className="activity-tabs" aria-label="Actividad de la lista"><button aria-pressed={quoteMode==='add'&&nav==='manuals'} disabled={!editor} onClick={()=>go(quoteUrl(activeQuote.list_code,'agregar'))}>Agregar repuestos</button><button aria-pressed={quoteMode==='review'&&nav==='manuals'} onClick={()=>showReview()}>Revisar lista</button></nav>
          <div className="active-list-actions">{editor?<><button disabled={!editor.valid||saving||working||!dirty} onClick={()=>void save()}>Guardar ahora</button><button className="primary" disabled={!editor.valid||working} onClick={()=>void execute(()=>exportSaved(editor.quote))}><FileSpreadsheet size={16}/>Guardar y exportar</button><button disabled={working} onClick={()=>void execute(finishEditing)}>Terminar edición</button></>:<><button disabled={working} onClick={()=>void execute(()=>startEditing(view!.quote))}>Editar lista</button><button className="primary" disabled={working} onClick={()=>void execute(()=>exportSaved(view!.quote))}><FileSpreadsheet size={16}/>Exportar Excel</button><button onClick={()=>go(rememberedUrl('/listas'))}>Cerrar consulta</button></>}
          {editor&&<button className="delete-list-action" disabled={!editor.valid||saving||working} onClick={()=>requestDelete(editor.quote)} aria-label="Eliminar lista" title="Eliminar lista"><Trash2 size={16}/></button>}</div></div>
        </section>}
        <div className="single-layout">
          <div className="primary-column">
          {invalidRoute?<NotFoundPage/>:missingManual?<section className="route-message"><h2>Manual no encontrado</h2><p>El manual del enlace no está disponible.</p><button onClick={()=>go('/manuales',true)}>Ir a manuales</button></section>:missingQuote?<section className="route-message"><h2>Lista no encontrada</h2><p>La lista fue eliminada o no está disponible para esta cuenta.</p><button onClick={()=>go(rememberedUrl('/listas'),true)}>Ir a listas de repuestos</button></section>:routeLeaseError?<section className="route-message"><h2>No se puede editar esta lista</h2><p role="alert">{routeLeaseError}</p><button onClick={()=>go('/listas/'+route.code)}>Ver lista</button><button onClick={()=>void startEditing(routeSnapshot.data!.quote)}>Reintentar edición</button><button onClick={()=>go(rememberedUrl('/listas'))}>Volver a listas</button></section>:routeSnapshot.error&&route.kind==='quote'?<section className="route-message"><h2>No se pudo cargar la lista</h2><p role="alert">{message(routeSnapshot.error)}</p><button onClick={()=>void routeSnapshot.refetch()}>Reintentar</button></section>:loadingQuote?<section className="route-message" role="status">Cargando solicitud y validando el permiso de acceso…</section>:<Outlet context={workspace}/>}
          </div>

        </div>
      </div><footer className="workspace-footer">PARTES <span>La referencia original, siempre a mano.</span></footer>
    </div>
    {newTitle!==null&&<div className="modal-backdrop"><form className="create-dialog" role="dialog" aria-modal="true" aria-label="Nueva lista" onSubmit={e=>{e.preventDefault();void execute(async()=>{if(editor&&!(await closeEditor()))return;const id=crypto.randomUUID();await api.rpc('create_quotation_list',{p_id:id,p_title:newTitle});const fresh=await api.lists();const quote=fresh.find(q=>q.id===id)!;setNewTitle(null);go(quoteUrl(quote.list_code,'agregar'));await client.invalidateQueries({queryKey:['lists']});});}}><small>NUEVA SOLICITUD</small><h2>Crea tu lista de repuestos</h2><p>El código LISREP se asignará automáticamente. Podrás agregar piezas de distintos manuales.</p><label>Nombre de la lista<input autoFocus required maxLength={190} placeholder="Ej. Mantenimiento Scaler — Octubre" value={newTitle} onChange={e=>setNewTitle(e.target.value)}/></label><div className="dialog-actions"><button type="button" disabled={working} onClick={()=>setNewTitle(null)}>Cancelar</button><button className="primary" disabled={working||!newTitle.trim()}>Crear lista</button></div></form></div>}
    {deleteTarget&&<DeleteListDialog code={deleteTarget.list_code} title={deleteTarget.title} busy={deleteBusy} error={deleteError} onCancel={()=>{if(!deleting.current)setDeleteTarget(null);}} onConfirm={()=>void confirmDelete()}/>}
    {dialog&&<ActionDialog request={dialog} onChoose={answer}/>}
    {pdf&&<PdfViewer manual={pdf.manual} initialPage={pdf.page} onClose={()=>setPdf(null)}/>}
    {manualPickerOpen&&<ManualPicker manuals={manuals.data||[]} loading={manuals.isPending} selectedId={activeManual?.id} onSelect={selectManual} onClose={()=>setManualPickerOpen(false)}/>}
  </div>;
}
