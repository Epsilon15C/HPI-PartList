import QuoteReview from '../../features/quotes/components/QuoteReview';
import CatalogPage from './CatalogPage';
import { useQuoteEditor } from '../../features/quotes/quote-editor-context';

export default function QuotePage() {
  const context = useQuoteEditor();
  if (context.activity === 'add') return <CatalogPage />;
  if (!context.activeQuote) return null;
  return (
    <QuoteReview
      quote={context.activeQuote}
      items={context.displayedItems}
      editable={Boolean(context.editor?.valid)}
      busy={context.working}
      page={context.itemPagination.page}
      pageSize={context.itemPagination.pageSize}
      onPage={context.itemPagination.setPage}
      onSize={context.itemPagination.changeSize}
      onQuote={context.patchQuote}
      onItem={context.patchItem}
      onRemove={context.removeItem}
      focusId={context.focusItemId}
    />
  );
}
