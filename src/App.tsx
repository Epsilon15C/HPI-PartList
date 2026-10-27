import {useEffect,useRef,useState} from 'react';
import {useQuery,useQueryClient} from '@tanstack/react-query';
import {BookOpen,ClipboardList,Search,Plus,ArrowUpRight,FileSpreadsheet,Trash2,LockKeyhole,Check,LogOut,X,Layers,Copy} from 'lucide-react';
import * as api from './api';
import type {Manual,Part,Quote,QuoteItem,Lease} from './types';
import PdfViewer from './PdfViewer';
import {exportQuote} from './export';
import CatalogTable from './CatalogTable';
import Pagination,{useLocalPagination} from './Pagination';
import DeleteListDialog from './DeleteListDialog';
import ItemCategory from './ItemCategory';

type Editor={quote:Quote;items:QuoteItem[];session:string;token:string;valid:boolean};
const message=(e:unknown)=>e instanceof Error?e.message:'No se pudo completar la operación';

export default function App(){
  const client=useQueryClient();
  const [user,setUser]=useState(api.localMode?api.localUsers[0].id:'');
  const [email,setEmail]=useState(''),[password,setPassword]=useState('');
  const [nav,setNav]=useState<'manuals'|'lists'>('manuals');
  const [manualId,setManualId]=useState(''),[section,setSection]=useState('');
  const [search,setSearch]=useState(''),[query,setQuery]=useState(''),[page,setPage]=useState(0),[pageSize,setPageSize]=useState(10);
  const [error,setError]=useState(''),[notice,setNotice]=useState(''),[working,setWorking]=useState(false);
  const [editor,setEditor]=useState<Editor|null>(null),[dirty,setDirty]=useState(false),[saving,setSaving]=useState(false);
  const [view,setView]=useState<{quote:Quote;items:QuoteItem[]}|null>(null);
  const [pdf,setPdf]=useState<{manual:Manual;page:number}|null>(null);
  const [newTitle,setNewTitle]=useState<string|null>(null);
  const [listSearch,setListSearch]=useState('');
  const [deleteTarget,setDeleteTarget]=useState<Quote|null>(null),[deleteBusy,setDeleteBusy]=useState(false),[deleteError,setDeleteError]=useState('');
  const deleting=useRef(false);
  const [quantities,setQuantities]=useState<Record<string,string>>({});
  const generation=useRef(0),saveInFlight=useRef(false),leaseRef=useRef<Editor|null>(null);
  leaseRef.current=editor;
  const authorized=Boolean(user);
  const manuals=useQuery({queryKey:['manuals',user],queryFn:api.manuals,enabled:authorized});
  const activeManual=manuals.data?.find(m=>m.id===manualId)||manuals.data?.[0];
  const sections=useQuery({queryKey:['sections',user,activeManual?.id],queryFn:()=>api.sections(activeManual!.id),enabled:authorized&&!!activeManual});
  const parts=useQuery({queryKey:['parts',user,activeManual?.id,section,query,page,pageSize],queryFn:()=>api.parts(activeManual!.id,section,query,page,pageSize),enabled:authorized&&!!activeManual});
  const lists=useQuery({queryKey:['lists',user],queryFn:api.lists,enabled:authorized,refetchInterval:15000});
  const listFilter=listSearch.trim().toLocaleLowerCase();
  const filteredLists=(lists.data||[]).filter(quote=>[quote.list_code,quote.title,quote.reference,quote.ot].some(value=>(value||'').toLocaleLowerCase().includes(listFilter)));
  const listPagination=useLocalPagination(filteredLists.length,user+'|'+listFilter);
  const displayedItems=editor?.items||view?.items||[];
  const itemPagination=useLocalPagination(displayedItems.length,editor?.quote.id||view?.quote.id);

  useEffect(()=>{if(api.supabase){void api.supabase.auth.getSession().then(({data})=>setUser(data.session?.user.id||''));const {data}=api.supabase.auth.onAuthStateChange((_event,session)=>{setUser(session?.user.id||'');if(!session){setEditor(null);setView(null);client.clear();}});return()=>data.subscription.unsubscribe();}},[client]);
  useEffect(()=>{const normalized=search.trim();if(normalized===query)return;const timer=setTimeout(()=>{setQuery(normalized);setPage(0);},300);return()=>clearTimeout(timer);},[search,query]);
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
  async function save(){
    const current=leaseRef.current;
    if(!current||!current.valid||saveInFlight.current) return;
    if(!current.quote.title.trim()||current.items.some(i=>!Number.isFinite(Number(i.quantity))||Number(i.quantity)<=0)) {setError('Ingresa un título y cantidades mayores que cero.');return;}
    saveInFlight.current=true;setSaving(true);setError('');const version=generation.current;
    try{
      const revision=await api.rpc<number>('save_quotation_list',{p_list:current.quote.id,p_session:current.session,p_token:current.token,p_revision:current.quote.revision,p_title:current.quote.title,p_ot:current.quote.ot,p_reference:current.quote.reference,p_notes:current.quote.notes,p_items:current.items});
      setEditor(latest=>latest?.token===current.token?{...latest,quote:{...latest.quote,revision,updated_at:new Date().toISOString()}}:latest);
      if(generation.current===version){setDirty(false);setNotice('Cambios guardados');}
      void client.invalidateQueries({queryKey:['lists']});
    }catch(e){setError('No se guardaron los cambios. '+message(e));}finally{saveInFlight.current=false;setSaving(false);}
  }
  // Debounced save; after an error, retain draft and require explicit retry.
  const [failedGeneration,setFailedGeneration]=useState<number|null>(null);
  useEffect(()=>{
    if(!dirty||!editor?.valid||saving||failedGeneration===generation.current||deleteTarget?.id===editor.quote.id) return;
    if(!editor.quote.title.trim()||editor.items.some(i=>Number(i.quantity)<=0||!Number.isFinite(Number(i.quantity)))) return;
    const currentGeneration=generation.current;
    const timer=setTimeout(()=>{void save().then(()=>setFailedGeneration(currentGeneration));},1500);
    return()=>clearTimeout(timer);
  },[editor,dirty,saving,failedGeneration,deleteTarget]);
  async function closeEditor(){
    if(saving) return false;
    if(dirty&&!window.confirm('Hay cambios sin guardar. ¿Descartar este borrador?'))return false;
    if(editor){await api.rpc('release_list_lease',{p_list:editor.quote.id,p_session:editor.session,p_token:editor.token}).catch(()=>{});}
    setEditor(null);setDirty(false);setNotice('');return true;
  }
  async function startEditing(quote:Quote){
    if(editor?.quote.id===quote.id) return;
    if(editor&&!(await closeEditor()))return;
    const session=crypto.randomUUID();
    const lease=await api.rpc<Lease>('acquire_list_lease',{p_list:quote.id,p_session:session});
    if(!lease.acquired){setError(`${lease.editor||'Otra persona'} está editando esta lista. Puedes consultarla mientras tanto.`);return;}
    try {
      const [freshLists,freshItems]=await Promise.all([api.lists(),api.items(quote.id)]);
      const fresh=freshLists.find(l=>l.id===quote.id);
      if(!fresh)throw new Error('Lista no encontrada');
      setEditor({quote:fresh,items:freshItems,session,token:lease.token!,valid:true});
      setView(null);setDirty(false);setFailedGeneration(null);setNotice('Lista lista para editar');
    }catch(e){await api.rpc('release_list_lease',{p_list:quote.id,p_session:session,p_token:lease.token}).catch(()=>{});throw e;}
  }
  function addPart(part:Part){
    if(!editor?.valid){setError('Crea una lista o abre una existente para editar antes de agregar piezas.');return;}
    const original=Number(part.quantity_numeric);
    const text=quantities[part.id]??(original>0?String(original):'');
    const quantity=Number(text);
    if(!Number.isFinite(quantity)||quantity<=0){setError('Ingresa una cantidad solicitada mayor que cero.');return;}
    const duplicate=editor.items.find(i=>i.occurrence_id===part.id);
    const merge=duplicate&&window.confirm('Esta pieza ya está en la lista. Aceptar suma la cantidad; Cancelar crea una línea separada.');
    change(current=>({...current,items:merge?current.items.map(i=>i.id===duplicate.id?{...i,quantity:Number(i.quantity)+quantity}:i):[...current.items,{id:crypto.randomUUID(),occurrence_id:part.id,quantity,notes:'',part_number:part.part_number,description:part.description,unit:part.unit,manual_title:activeManual!.title,pdf_page:part.pdf_page}]}));
    setError('');
  }
  async function exportSaved(quote:Quote){const snapshot=await api.rpc<{quote:Quote;items:QuoteItem[]}>('export_quotation_list',{p_list:quote.id});await exportQuote(snapshot.quote,snapshot.items);}
  async function duplicate(quote:Quote){
    if(editor&&!(await closeEditor()))return;
    const entries=await api.items(quote.id), id=crypto.randomUUID();
    await api.rpc('create_quotation_list',{p_id:id,p_title:quote.title+' — copia'});
    const lease=await api.rpc<Lease>('acquire_list_lease',{p_list:id,p_session:id});
    if(!lease.acquired)throw new Error('No se pudo abrir la copia');
    try{await api.rpc('save_quotation_list',{p_list:id,p_session:id,p_token:lease.token,p_revision:0,p_title:quote.title+' — copia',p_ot:quote.ot,p_reference:quote.reference,p_notes:quote.notes,p_items:entries.map(item=>({...item,id:crypto.randomUUID()}))});}
    finally{await api.rpc('release_list_lease',{p_list:id,p_session:id,p_token:lease.token});}
    await client.invalidateQueries({queryKey:['lists']});setNotice('Lista duplicada');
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
      setView(value=>value?.quote.id===target.id?null:value);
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
  const activeError=error||[manuals.error,sections.error,parts.error,lists.error].filter(Boolean).map(message)[0];
  if(!authorized)return <main className="login"><div className="brand-mark"><Layers size={28}/></div><small>BIBLIOTECA TÉCNICA</small><h1>Partes</h1><p>Manuales conectados.<br/>Repuestos listos para cotizar.</p>{api.supabase?<form onSubmit={e=>{e.preventDefault();void execute(async()=>{const result=await api.supabase!.auth.signInWithPassword({email,password});if(result.error)throw result.error;});}}><label>Correo<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Contraseña<input type="password" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="primary" disabled={working}>Ingresar</button></form>:<p>La conexión de este entorno aún no está disponible.</p>}{error&&<p className="error" role="alert">{error}</p>}</main>;
  return <div className="app-shell">
    <aside className="rail"><a className="brand" href="#" onClick={e=>{e.preventDefault();setNav('manuals');}}><div className="brand-mark"><Layers size={22}/></div><span>partes<small>BIBLIOTECA TÉCNICA</small></span></a><div className="rail-caption">ESPACIO DE TRABAJO</div><nav><button className={nav==='manuals'?'active':''} onClick={()=>setNav('manuals')}><BookOpen size={18}/>Manuales<span>{manuals.data?.length||0}</span></button><button className={nav==='lists'?'active':''} onClick={()=>setNav('lists')}><ClipboardList size={18}/>Listas de repuestos<span>{lists.data?.length||0}</span></button></nav><div className="rail-footer"><div className="avatar">{api.localMode?user===api.localUsers[0].id?'A':'L':'U'}</div><div><strong>{api.localMode?'Usuario de prueba':'Cuenta de empresa'}</strong><small>{api.localMode?'Entorno local':'Sesión iniciada'}</small></div></div></aside>
    <div className="workspace">
      {api.localMode&&<div className="local-banner"><span><span className="dot"/>Desarrollo local · Datos reales · Acceso de prueba</span><label>Probar como <select aria-label="Usuario de prueba" value={user} disabled={saving||working} onChange={e=>{const id=e.target.value;void execute(async()=>{if(editor&&!(await closeEditor()))return;api.selectLocalUser(id);setUser(id);setView(null);client.clear();});}}>{api.localUsers.map(u=><option key={u.id} value={u.id}>{u.name}</option>)}</select></label></div>}
      <header className="topbar"><span>Biblioteca / {nav==='manuals'?'Manuales':'Listas de repuestos'}</span><div className="top-actions">{!api.localMode&&<button onClick={()=>void execute(async()=>{if(editor&&!(await closeEditor()))return;await api.supabase!.auth.signOut();})}><LogOut size={15}/>Salir</button>}<button className="primary" disabled={working||saving} onClick={()=>setNewTitle('')}><Plus size={17}/>Nueva lista</button></div></header>
      <div className="content">
        <div className="page-heading"><div><small>REPUESTOS Y DOCUMENTACIÓN</small><h1>{nav==='manuals'?'Encuentra la pieza correcta.':'Tus solicitudes, en un lugar.'}</h1><p>{nav==='manuals'?'Explora el manual, verifica la referencia y prepara tu lista.':'Listas compartidas con edición de una persona a la vez.'}</p></div><span className="outline-tag"><LockKeyhole size={14}/>Espacio de empresa</span></div>
        {activeError&&<div className="alert error" role="alert">{activeError}<button onClick={()=>{setError('');void client.invalidateQueries();}} aria-label="Reintentar"><X size={16}/></button></div>}
        {notice&&!editor&&<div className="alert" role="status"><Check size={16}/>{notice}</div>}
        <div className={editor||view?'split-layout':'single-layout'}>
          <div className="primary-column">
          {nav==='manuals'?<>
            <div className="manual-grid">{manuals.isPending?<p>Cargando manuales…</p>:manuals.data?.map((manual,index)=><button key={manual.id} className={'manual-card '+(activeManual?.id===manual.id?'selected':'')} onClick={()=>{setManualId(manual.id);setSection('');setPage(0);setSearch('');}}><div className="manual-number">{String(index+1).padStart(2,'0')}<BookOpen size={20}/></div><small>{manual.manufacturer}</small><h2>{manual.title}</h2><span>{manual.pdf_page_count} páginas<ArrowUpRight size={16}/></span></button>)}</div>
            {activeManual&&<section className="catalog-panel"><div className="catalog-heading"><div><small>MANUAL SELECCIONADO</small><h2>{activeManual.title}</h2></div><button onClick={()=>setPdf({manual:activeManual,page:1})}>Abrir manual<ArrowUpRight size={15}/></button></div><div className="catalog-controls"><label className="search-box"><Search size={18}/><input placeholder="Buscar descripción o número de parte…" aria-label="Buscar repuesto" value={search} onChange={e=>setSearch(e.target.value)}/>{search&&<button onClick={()=>setSearch('')} aria-label="Limpiar búsqueda"><X size={14}/></button>}</label><select aria-label="Grupo o subgrupo" value={section} onChange={e=>{setSection(e.target.value);setPage(0);}}><option value="">Todos los grupos</option>{sections.data?.filter(s=>s.kind==='subgroup').map(s=><option key={s.id} value={s.id}>{sections.data?.find(parent=>parent.id===s.parent_id)?.title?sections.data?.find(parent=>parent.id===s.parent_id)?.title+' / ':''}{s.title} · {s.sort_order}</option>)}</select></div><div className="table-caption"><span>{parts.data?.count?.toLocaleString('es-PE')||0} registros{query?' encontrados':''}</span><span>Cantidad del manual ≠ cantidad a solicitar</span></div><CatalogTable page={parts.data} loading={parts.isPending} sections={sections.data||[]} quantities={quantities} canAdd={Boolean(editor?.valid)&&!saving} onQuantity={(id,value)=>setQuantities(current=>({...current,[id]:value}))} onAdd={addPart} onPdf={page=>setPdf({manual:activeManual,page})}/><Pagination total={parts.data?.count||0} page={page} pageSize={pageSize} onPage={setPage} onSize={size=>{setPageSize(size);setPage(0);}} label="repuestos" busy={parts.isFetching}/></section>}
          </>:<section className="lists-panel"><header><h2>Listas de repuestos</h2><span>{lists.data?.length||0} listas</span></header><div className="list-search"><label className="search-box"><Search size={18}/><input aria-label="Buscar lista" placeholder="Buscar por código, nombre, referencia u OT…" value={listSearch} onChange={e=>setListSearch(e.target.value)}/></label></div>{!lists.isPending&&Boolean(lists.data?.length)&&!filteredLists.length&&<p className="list-no-results">No hay listas que coincidan con la búsqueda.</p>}{lists.isPending?<p>Cargando listas…</p>:!lists.data?.length?<div className="empty-state"><ClipboardList size={34}/><h3>Prepara tu primera solicitud</h3><p>Crea una lista y agrega piezas desde los manuales.</p><button className="primary" onClick={()=>setNewTitle('')}>Crear lista</button></div>:filteredLists.slice(listPagination.start,listPagination.end).map(quote=><article className="list-row" key={quote.id}><div className="list-icon"><ClipboardList size={22}/></div><div className="list-title"><h3><span className="list-code">{quote.list_code}</span> — {quote.title}</h3><dl className="list-metadata"><div><dt>OT</dt><dd>{quote.ot||'Sin OT'}</dd></div><div><dt>Referencia / equipo</dt><dd>{quote.reference||'Sin referencia'}</dd></div></dl><p>Actualizada {new Date(quote.updated_at).toLocaleString('es-PE')}</p></div><div className="list-actions"><button disabled={working||saving} onClick={()=>void execute(async()=>{if(editor&&!(await closeEditor()))return;setView({quote,items:await api.items(quote.id)});})}>Ver</button><button disabled={working||saving} onClick={()=>void execute(()=>startEditing(quote))}>Editar</button><button disabled={working||saving} onClick={()=>void execute(()=>duplicate(quote))} aria-label={'Duplicar '+quote.title}><Copy size={16}/></button><button disabled={working||saving} onClick={()=>void execute(()=>exportSaved(quote))} aria-label={'Exportar '+quote.title}><FileSpreadsheet size={16}/></button><button className="delete-list-action" disabled={working||saving} onClick={()=>requestDelete(quote)} aria-label={'Eliminar '+quote.title} title="Eliminar lista"><Trash2 size={16}/></button></div></article>)}{Boolean(lists.data?.length)&&<Pagination total={filteredLists.length} page={listPagination.page} pageSize={listPagination.pageSize} onPage={listPagination.setPage} onSize={listPagination.changeSize} label="listas"/>}</section>}
          </div>
          {(editor||view)&&<aside className="editor-panel"><header><div><small>{editor?'LISTA EN EDICIÓN':'CONSULTA DE LISTA'}</small><h2><span className="list-code">{(editor?.quote||view?.quote)?.list_code}</span> — {editor?.quote.title||view?.quote.title}</h2></div><button disabled={saving||working} aria-label="Cerrar lista" onClick={()=>void execute(async()=>{if(editor)await closeEditor();else setView(null);})}><X size={18}/></button></header><div className="save-status" role="status"><span className={'dot '+(!editor?.valid&&editor?'warning':'')}/>{editor?saving?'Guardando…':!editor.valid?'Permiso de edición perdido':dirty?'Cambios pendientes':notice||'Todos los cambios guardados':'Solo lectura · Puedes editar si está libre'}</div>
            {!editor&&view&&<div className="editor-fields"><label>OT<input readOnly value={view.quote.ot}/></label></div>}
            {editor&&<div className="editor-fields"><label>Nombre de la lista<input maxLength={200} disabled={!editor.valid} value={editor.quote.title} onChange={e=>change(c=>({...c,quote:{...c.quote,title:e.target.value}}))}/></label><label>OT<input disabled={!editor.valid} value={editor.quote.ot} onChange={e=>change(c=>({...c,quote:{...c.quote,ot:e.target.value}}))}/></label><label>Referencia / equipo<input disabled={!editor.valid} value={editor.quote.reference} onChange={e=>change(c=>({...c,quote:{...c.quote,reference:e.target.value}}))}/></label><label>Observaciones<textarea disabled={!editor.valid} rows={2} value={editor.quote.notes} onChange={e=>change(c=>({...c,quote:{...c.quote,notes:e.target.value}}))}/></label></div>}
            <div className="editor-count"><strong>{(editor?.items||view?.items||[]).length} ítems</strong>{editor&&<button className="text-button" onClick={()=>setNav('manuals')}>Agregar desde manuales<Plus size={14}/></button>}</div>
            <div className="editor-items">{displayedItems.slice(itemPagination.start,itemPagination.end).map((item,index)=><article className="editor-item" data-category={item.category||undefined} key={item.id}><small>{String(index+itemPagination.start+1).padStart(2,'0')} / {item.manual_title}</small><strong>{item.part_number}</strong><p>{item.description}</p>{editor?<><ItemCategory value={item.category} partNumber={item.part_number} disabled={!editor.valid} onChange={category=>change(c=>({...c,items:c.items.map(i=>i.id===item.id?{...i,category}:i)}))}/><div className="item-controls"><label>Cantidad<input type="number" min="0.001" step="any" disabled={!editor.valid} aria-label={'Cantidad solicitada '+item.part_number} value={item.quantity} onChange={e=>change(c=>({...c,items:c.items.map(i=>i.id===item.id?{...i,quantity:e.target.value}:i)}))}/></label><span>{item.unit}</span><button disabled={!editor.valid} aria-label={'Quitar '+item.part_number} onClick={()=>change(c=>({...c,items:c.items.filter(i=>i.id!==item.id)}))}><Trash2 size={15}/></button></div><input className="item-note" placeholder="Observación del repuesto" aria-label={'Observación de '+item.part_number} disabled={!editor.valid} value={item.notes} onChange={e=>change(c=>({...c,items:c.items.map(i=>i.id===item.id?{...i,notes:e.target.value}:i)}))}/></>:<><ItemCategory value={item.category} partNumber={item.part_number}/><p><strong>{item.quantity} {item.unit}</strong>{item.notes&&' · '+item.notes}</p></>}</article>)}{!editor?.items.length&&!view?.items.length&&<div className="empty-state"><Plus size={24}/><p>Agrega repuestos desde el manual.<br/>Puedes combinar ambos manuales.</p></div>}</div>
            {displayedItems.length>0&&<Pagination total={displayedItems.length} page={itemPagination.page} pageSize={itemPagination.pageSize} onPage={itemPagination.setPage} onSize={itemPagination.changeSize} label="ítems"/>}<footer className="editor-footer">{editor?<><button disabled={!editor.valid||saving||!dirty} onClick={()=>void save()}>{saving?'Guardando…':'Guardar ahora'}</button><button className="primary" disabled={dirty||saving||working} onClick={()=>void execute(()=>exportSaved(editor.quote))}><FileSpreadsheet size={16}/>Exportar Excel</button><button className="danger text-button" disabled={!editor.valid||saving||working} onClick={()=>requestDelete(editor.quote)}>Eliminar lista</button></>:<><button onClick={()=>void execute(()=>startEditing(view!.quote))}>Editar lista</button><button className="primary" disabled={working} onClick={()=>void execute(()=>exportSaved(view!.quote))}><FileSpreadsheet size={16}/>Exportar Excel</button></>}</footer>
          </aside>}
        </div>
      </div><footer className="workspace-footer">PARTES <span>La referencia original, siempre a mano.</span></footer>
    </div>
    {newTitle!==null&&<div className="modal-backdrop"><form className="create-dialog" role="dialog" aria-modal="true" aria-label="Nueva lista" onSubmit={e=>{e.preventDefault();void execute(async()=>{if(editor&&!(await closeEditor()))return;const id=crypto.randomUUID();await api.rpc('create_quotation_list',{p_id:id,p_title:newTitle});const fresh=await api.lists();const quote=fresh.find(q=>q.id===id)!;await startEditing(quote);setNewTitle(null);setNav('manuals');await client.invalidateQueries({queryKey:['lists']});});}}><small>NUEVA SOLICITUD</small><h2>Crea tu lista de repuestos</h2><p>El código LISREP se asignará automáticamente. Podrás agregar piezas de distintos manuales.</p><label>Nombre de la lista<input autoFocus required maxLength={190} placeholder="Ej. Mantenimiento Scaler — Octubre" value={newTitle} onChange={e=>setNewTitle(e.target.value)}/></label><div className="dialog-actions"><button type="button" disabled={working} onClick={()=>setNewTitle(null)}>Cancelar</button><button className="primary" disabled={working||!newTitle.trim()}>Crear lista</button></div></form></div>}
    {deleteTarget&&<DeleteListDialog code={deleteTarget.list_code} title={deleteTarget.title} busy={deleteBusy} error={deleteError} onCancel={()=>{if(!deleting.current)setDeleteTarget(null);}} onConfirm={()=>void confirmDelete()}/>}
    {pdf&&<PdfViewer manual={pdf.manual} initialPage={pdf.page} onClose={()=>setPdf(null)}/>}
  </div>;
}
