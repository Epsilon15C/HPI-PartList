import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Minus, Plus, X } from 'lucide-react';
import type { Manual } from '../types';
import { pdfUrl } from '../api';
import PdfDemoNotice, { availablePdfPages, hasDemoPdf } from './PdfDemoNotice';

export default function PdfViewer({
  manual,
  initialPage,
  onClose,
}: {
  manual: Manual;
  initialPage: number;
  onClose: () => void;
}) {
  const [page, setPage] = useState(initialPage),
    [zoom, setZoom] = useState(1.25);
  const [error, setError] = useState(''),
    [busy, setBusy] = useState(true);
  const [document, setDocument] = useState<import('pdfjs-dist').PDFDocumentProxy | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const availablePages = availablePdfPages(manual);
  const unavailable = page < 1 || page > availablePages;
  useEffect(() => {
    if (unavailable) {
      setBusy(false);
      setError('');
      return;
    }
    setBusy(true);
    setError('');
    setDocument(null);
    let disposed = false;
    let task: import('pdfjs-dist').PDFDocumentLoadingTask | undefined;
    void (async () => {
      try {
        const pdf = await import('pdfjs-dist');
        const worker = await import('pdfjs-dist/build/pdf.worker.min.mjs?url');
        pdf.GlobalWorkerOptions.workerSrc = worker.default;
        const url = await pdfUrl(manual);
        if (disposed) return;
        task = pdf.getDocument({ url, disableAutoFetch: true, disableStream: true });
        const doc = await task.promise;
        if (!disposed) setDocument(doc);
      } catch (e) {
        if (!disposed) {
          setError((e as Error).message);
          setBusy(false);
        }
      }
    })();
    return () => {
      disposed = true;
      void task?.destroy();
    };
  }, [manual.id, unavailable]);
  useEffect(() => {
    if (unavailable) {
      setBusy(false);
      setError('');
      return;
    }
    if (!document || !canvas.current) return;
    let disposed = false;
    let render: import('pdfjs-dist').RenderTask | undefined;
    setBusy(true);
    setError('');
    void (async () => {
      try {
        const pdfPage = await document.getPage(page);
        if (disposed || !canvas.current) return;
        const viewport = pdfPage.getViewport({ scale: zoom });
        const element = canvas.current;
        element.width = Math.ceil(viewport.width);
        element.height = Math.ceil(viewport.height);
        render = pdfPage.render({ canvas: element, viewport });
        await render.promise;
        if (!disposed) setBusy(false);
      } catch (e) {
        if (!disposed) {
          setError((e as Error).message);
          setBusy(false);
        }
      }
    })();
    return () => {
      disposed = true;
      render?.cancel();
    };
  }, [document, page, zoom, unavailable]);
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);
  return (
    <div className="modal-backdrop">
      <section className="pdf-dialog" role="dialog" aria-modal="true" aria-label="Manual PDF">
        <header>
          <div>
            <small>{hasDemoPdf(manual) ? 'PDF DE DEMOSTRACIÓN' : 'MANUAL ORIGINAL'}</small>
            <h2>{manual.title}</h2>
          </div>
          <button autoFocus onClick={onClose} aria-label="Cerrar visor">
            <X size={20} />
          </button>
        </header>
        <PdfDemoNotice manual={manual} />
        <div className="pdf-toolbar">
          <button
            disabled={unavailable || page <= 1}
            onClick={() => setPage((p) => p - 1)}
            aria-label="Página anterior"
          >
            <ChevronLeft size={16} />
          </button>
          <span>
            Página PDF {page} de {manual.pdf_page_count}
          </span>
          <button
            disabled={unavailable || page >= availablePages}
            onClick={() => setPage((p) => p + 1)}
            aria-label="Página siguiente"
          >
            <ChevronRight size={16} />
          </button>
          <button
            disabled={unavailable}
            onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))}
            aria-label="Reducir zoom"
          >
            <Minus size={16} />
          </button>
          <span>{Math.round(zoom * 100)}%</span>
          <button
            disabled={unavailable}
            onClick={() => setZoom((z) => Math.min(3, z + 0.25))}
            aria-label="Aumentar zoom"
          >
            <Plus size={16} />
          </button>
        </div>
        <div className="pdf-body">
          {unavailable ? (
            <div className="pdf-unavailable" role="status">
              <h3>
                {hasDemoPdf(manual)
                  ? 'Página no incluida en el PDF de demostración'
                  : 'Página fuera del documento'}
              </h3>
              <p>
                La página {page} pertenece al catálogo completo. El PDF disponible contiene las
                páginas 1–{availablePages}.
              </p>
              <button onClick={() => setPage(availablePages)}>Ver última página disponible</button>
            </div>
          ) : (
            <>
              {busy && <p role="status">Cargando página…</p>}
              {error && (
                <p role="alert" className="error">
                  {error}
                </p>
              )}
            </>
          )}
          <canvas hidden={unavailable || busy || Boolean(error)} ref={canvas} />
        </div>
      </section>
    </div>
  );
}
