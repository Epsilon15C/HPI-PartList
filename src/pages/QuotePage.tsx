import QuoteReview from '../QuoteReview';
import ManualsPage from './ManualsPage';
import {useWorkspace} from '../workspace-context';

export default function QuotePage(){
  const context=useWorkspace();
  if(context.activity==='add')return <ManualsPage/>;
  if(!context.activeQuote)return null;
  return <QuoteReview quote={context.activeQuote} items={context.displayedItems} editable={Boolean(context.editor?.valid)} busy={context.working} page={context.itemPagination.page} pageSize={context.itemPagination.pageSize} onPage={context.itemPagination.setPage} onSize={context.itemPagination.changeSize} onQuote={context.patchQuote} onItem={context.patchItem} onRemove={context.removeItem} focusId={context.focusItemId}/>;
}
