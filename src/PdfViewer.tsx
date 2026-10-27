import {useEffect,useRef,useState} from 'react';
import {ChevronLeft,ChevronRight,Minus,Plus,X} from 'lucide-react';
import type {Manual} from './types';
import {pdfUrl} from './api';

export default function PdfViewer({manual,initialPage,onClose}:{manual:Manual;initialPage:number;onClose:()=>void}) {
  const [page,setPage]=useState(initialPage), [zoom,setZoom]=useState(1.25);
  const [error,setError]=useState(''), [busy,setBusy]=useState(true);
  const [document,setDocument]=useState<import('pdfjs-dist').PDFDocumentProxy|null>(null);
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    let disposed=false;
    let task:import('pdfjs-dist').PDFDocumentLoadingTask|undefined;
    void (async()=>{
      try {
        const pdf=await import('pdfjs-dist');
        const worker=await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
        pdf.GlobalWorkerOptions.workerSrc=worker.default;
        const url=await pdfUrl(manual);
        if(disposed) return;
        task=pdf.getDocument({url,disableAutoFetch:true,disableStream:true});
        const doc=await task.promise;
        if(!disposed) setDocument(doc);
      } catch(e) {if(!disposed) {setError((e as Error).message);setBusy(false);}}
    })();
    return ()=>{disposed=true;void task?.destroy();};
  },[manual.id]);
  useEffect(()=>{
    if(!document || !canvas.current) return;
    let disposed=false;
    let render:import('pdfjs-dist').RenderTask|undefined;
    setBusy(true);setError('');
    void (async()=>{
      try {
        const pdfPage=await document.getPage(page);
        if(disposed||!canvas.current) return;
        const viewport=pdfPage.getViewport({scale:zoom});
        const element=canvas.current;
        element.width=Math.ceil(viewport.width);
        element.height=Math.ceil(viewport.height);
        render=pdfPage.render({canvas:element,viewport});
        await render.promise;
        if(!disposed) setBusy(false);
      } catch(e) {if(!disposed) {setError((e as Error).message);setBusy(false);}}
    })();
    return ()=>{disposed=true;render?.cancel();};
  },[document,page,zoom]);
  useEffect(()=>{const handler=(e:KeyboardEvent)=>{if(e.key==='Escape')onClose();};window.addEventListener('keydown',handler);return()=>window.removeEventListener('keydown',handler);},[onClose]);
  return <div className="modal-backdrop"><section className="pdf-dialog" role="dialog" aria-modal="true" aria-label="Manual PDF">
    <header><div><small>MANUAL ORIGINAL</small><h2>{manual.title}</h2></div><button autoFocus onClick={onClose} aria-label="Cerrar visor"><X size={20}/></button></header>
    <div className="pdf-toolbar"><button disabled={page<=1} onClick={()=>setPage(p=>p-1)} aria-label="Página anterior"><ChevronLeft size={16}/></button><span>Página PDF {page} de {manual.pdf_page_count}</span><button disabled={page>=manual.pdf_page_count} onClick={()=>setPage(p=>p+1)} aria-label="Página siguiente"><ChevronRight size={16}/></button><button onClick={()=>setZoom(z=>Math.max(.5,z-.25))} aria-label="Reducir zoom"><Minus size={16}/></button><span>{Math.round(zoom*100)}%</span><button onClick={()=>setZoom(z=>Math.min(3,z+.25))} aria-label="Aumentar zoom"><Plus size={16}/></button></div>
    <div className="pdf-body">{busy&&<p role="status">Cargando página…</p>}{error&&<p role="alert" className="error">{error}</p>}<canvas ref={canvas}/></div>
  </section></div>;
}
