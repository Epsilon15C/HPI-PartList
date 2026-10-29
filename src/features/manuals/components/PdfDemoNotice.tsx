import type { Manual } from '../types';
export function availablePdfPages(manual: Manual) {
  return manual.pdf_available_page_count ?? manual.pdf_page_count;
}
export function hasDemoPdf(manual: Manual) {
  return availablePdfPages(manual) < manual.pdf_page_count;
}
export default function PdfDemoNotice({ manual }: { manual: Manual }) {
  if (!hasDemoPdf(manual)) return null;
  return (
    <p className="pdf-demo-notice" role="note">
      PDF de demostración: páginas 1–{availablePdfPages(manual)}. El catálogo completo permanece
      disponible.
    </p>
  );
}
