import { useWorkspaceNavigation } from './hooks/useWorkspaceNavigation';
import { useDebouncedSearch } from '../shared/hooks/useDebouncedSearch';
import { useQuoteCommands } from '../features/quotes/hooks/useQuoteCommands';
import { useQuoteExit } from '../features/quotes/hooks/useQuoteExit';
import { useEditorNavigationGuard } from './hooks/useEditorNavigationGuard';
import CreateListDialog from '../features/quotes/components/CreateListDialog';
import ActiveListToolbar from '../features/quotes/components/ActiveListToolbar';
import { useQuoteDeletion } from '../features/quotes/hooks/useQuoteDeletion';
import { useQuoteItems } from '../features/quotes/hooks/useQuoteItems';
import WorkspaceLayout from './layout/WorkspaceLayout';
import LoginPage from '../features/auth/components/LoginPage';
import { useAuth } from '../features/auth/hooks/useAuth';
import { useQuoteDraft } from '../features/quotes/hooks/useQuoteDraft';
import { useQuoteAutosave } from '../features/quotes/hooks/useQuoteAutosave';
import { useQuoteLease } from '../features/quotes/hooks/useQuoteLease';
import { useCatalogQueries } from '../features/manuals/hooks/useCatalogQueries';
import { useQuoteQueries } from '../features/quotes/hooks/useQuoteQueries';
import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Outlet } from 'react-router-dom';
import { pageSize as readPageSize } from './routing';
import type { PageControls } from '../shared/pagination';
import { CatalogContext } from '../features/manuals/catalog-context';
import type { CatalogWorkspace } from '../features/manuals/catalog-context';
import { ListsContext } from '../features/quotes/lists-context';
import type { ListsWorkspace } from '../features/quotes/lists-context';
import { QuoteEditorContext } from '../features/quotes/quote-editor-context';
import type { QuoteEditorWorkspace } from '../features/quotes/quote-editor-context';
import { LockKeyhole, Check, X } from 'lucide-react';
import * as authApi from '../features/auth/api';

import type { Manual } from '../features/manuals/types';
import type { Quote } from '../features/quotes/types';
import RouteContent from './layout/RouteContent';
import ManualPicker from '../features/manuals/components/ManualPicker';
import PdfViewer from '../features/manuals/components/PdfViewer';
import DeleteListDialog from '../features/quotes/components/DeleteListDialog';
import ActionDialog from '../shared/components/ActionDialog';
import { useActionDialog } from '../shared/hooks/useActionDialog';

import { errorMessage as message } from '../shared/utils/error-message';

export default function App() {
  const client = useQueryClient();
  const { user, setUser, authorized } = useAuth(() => {
    setEditor(null);
    setDirty(false);
  });
  const {
    route,
    routeRef,
    location,
    nav,
    quoteMode,
    libraryRoute,
    catalogRoute,
    manualId,
    section,
    search,
    groupParam,
    listSearch,
    page,
    pageSize,
    rememberedSearch,
    rememberedUrl,
    go,
    patchParams,
    setSearch,
    setListSearch,
    setGroup,
    setPage,
    setPageSize,
    quoteUrl,
    selectManual,
  } = useWorkspaceNavigation(() => displayedItems);
  const query = useDebouncedSearch(search);
  function setSection(value: string) {
    const selected = sections.data?.find((item) => item.id === value);
    patchParams({ grupo: value, principal: selected?.parent_id || group, pagina: null });
  }
  const [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [working, setWorking] = useState(false);
  const [focusItemId, setFocusItemId] = useState<string | null>(null);
  const { dialog, ask, answer } = useActionDialog();
  const [pdf, setPdf] = useState<{ manual: Manual; page: number } | null>(null);
  const [manualPickerOpen, setManualPickerOpen] = useState(false);
  const [newTitle, setNewTitle] = useState<string | null>(null);
  const draft = useQuoteDraft(user, setError, setNotice);
  const { editor, setEditor, dirty, setDirty, saving, leaseRef, change, save } = draft;
  const {
    deleteTarget,
    setDeleteTarget,
    deleteBusy,
    deleteError,
    deleting,
    requestDelete,
    confirmDelete,
  } = useQuoteDeletion(
    draft,
    (code) => {
      if (routeRef.current.code === code) go(rememberedUrl('/listas'), true);
    },
    setNotice,
  );
  const closeEditor = useQuoteExit(
    draft,
    ask,
    () => {
      setLastAddition(null);
      setFocusItemId(null);
      setNotice('');
    },
    setError,
  );
  const blocker = useEditorNavigationGuard(
    leaseRef,
    closeEditor,
    Boolean(dialog),
    working,
    setWorking,
    setError,
  );
  useQuoteAutosave(
    draft,
    Boolean(
      dialog ||
      working ||
      blocker.state === 'blocked' ||
      (deleteTarget && deleteTarget.id === editor?.quote.id),
    ),
  );
  const { manuals, activeManual, sections, group, parts } = useCatalogQueries({
    user,
    manualId,
    catalogRoute,
    groupParam,
    section,
    query,
    page,
    pageSize,
  });
  const { lists, filteredLists, routeSnapshot } = useQuoteQueries(user, listSearch, route);
  const {
    lastAddition,
    setLastAddition,
    quantities,
    setQuantities,
    addPart,
    addSubgroup,
    undoAddition,
  } = useQuoteItems(draft, activeManual, ask, showReview, setError);
  const { routeLeaseError, setRouteLeaseError, loadingEditor, retryLease } = useQuoteLease(
    user,
    route,
    routeSnapshot.data?.quote,
    draft,
    () => {
      setLastAddition(null);
      setNotice('Todos los cambios guardados');
    },
    setError,
  );
  const matchingEditor =
    route.kind === 'quote' && route.editable && editor?.quote.list_code === route.code
      ? editor
      : null;
  const view = route.kind === 'quote' && !route.editable ? routeSnapshot.data : null;
  const activeQuote =
    route.kind === 'quote' ? matchingEditor?.quote || routeSnapshot.data?.quote : undefined;
  const displayedItems = matchingEditor?.items || view?.items || [];
  function controls(total: number): PageControls {
    const current = Math.min(page, Math.max(0, Math.ceil(total / pageSize) - 1));
    return {
      page: current,
      pageSize,
      start: current * pageSize,
      end: (current + 1) * pageSize,
      setPage,
      changeSize: setPageSize,
    };
  }
  const listPagination = controls(filteredLists.length),
    itemPagination = controls(displayedItems.length);
  const addedQuantities = new Map<string, number>();
  for (const item of matchingEditor?.items || [])
    addedQuantities.set(
      item.occurrence_id,
      (addedQuantities.get(item.occurrence_id) || 0) + Number(item.quantity || 0),
    );
  useEffect(() => {
    if (!focusItemId || route.kind !== 'quote' || route.activity === 'add') return;
    const index = displayedItems.findIndex((item) => item.id === focusItemId);
    if (index >= 0 && page !== Math.floor(index / pageSize)) setPage(Math.floor(index / pageSize));
  }, [focusItemId, route.code, route.activity, pageSize]);
  useEffect(() => {
    let total: number | undefined;
    if (route.kind === 'lists' && !lists.isPending) total = filteredLists.length;
    else if (route.kind === 'quote' && route.activity === 'review' && (matchingEditor || view))
      total = displayedItems.length;
    else if (catalogRoute && !parts.isFetching && parts.data) total = parts.data.count;
    if (total !== undefined) {
      const last = Math.max(0, Math.ceil(total / pageSize) - 1);
      if (page > last) setPage(last);
    }
  }, [
    route.kind,
    route.activity,
    lists.isPending,
    filteredLists.length,
    displayedItems.length,
    parts.isFetching,
    parts.data?.count,
    page,
    pageSize,
  ]);

  async function execute(action: () => Promise<void>) {
    setError('');
    setWorking(true);
    try {
      await action();
    } catch (e) {
      setError(message(e));
    } finally {
      setWorking(false);
    }
  }
  async function finishEditing() {
    if (await closeEditor()) {
      setNotice('Edición finalizada.');
      go(rememberedUrl('/listas'));
      void client.invalidateQueries({ queryKey: ['lists'] });
    }
  }
  async function navigateTo(target: 'manuals' | 'lists') {
    if (target === 'lists') {
      go(rememberedUrl('/listas'));
      return;
    }
    if (leaseRef.current) go(quoteUrl(leaseRef.current.quote.list_code, 'agregar'));
    else go(rememberedUrl('/manuales'));
  }
  function showReview(itemId?: string) {
    if (!activeQuote) return;
    setFocusItemId(itemId || null);
    go(quoteUrl(activeQuote.list_code, leaseRef.current ? 'editar' : undefined, itemId));
  }
  async function openView(quote: Quote) {
    setFocusItemId(null);
    go(quoteUrl(quote.list_code));
  }
  async function startEditing(quote: Quote) {
    setRouteLeaseError('');
    setFocusItemId(null);
    retryLease();
    go(quoteUrl(quote.list_code, 'editar'));
  }
  const { create, duplicate, exportSaved } = useQuoteCommands({
    draft,
    closeEditor,
    ask,
    showReview,
    setNotice,
    onCreated: (quote) => {
      setNewTitle(null);
      go(quoteUrl(quote.list_code, 'agregar'));
    },
    onDuplicated: () => go(rememberedUrl('/listas')),
    onReviewMissing: (snapshot, id) => {
      setFocusItemId(id);
      const target = '/listas/' + snapshot.quote.list_code;
      const next = new URLSearchParams(rememberedSearch(target));
      next.set(
        'pagina',
        String(
          Math.floor(
            snapshot.items.findIndex((item) => item.id === id) / readPageSize(next.get('tamano')),
          ) + 1,
        ),
      );
      go(target + '?' + next.toString());
    },
  });
  useEffect(() => {
    setError('');
    setPdf(null);
    setManualPickerOpen(false);
  }, [location.pathname]);
  const invalidRoute =
    route.kind === 'not-found' && location.pathname !== '/' && location.pathname !== '/ingresar';
  const missingManual = Boolean(catalogRoute && manualId && manuals.isSuccess && !activeManual);
  const missingQuote = route.kind === 'quote' && routeSnapshot.isSuccess && !routeSnapshot.data;
  const loadingQuote =
    route.kind === 'quote' &&
    (routeSnapshot.isPending ||
      Boolean(route.editable && !matchingEditor && !routeLeaseError && !missingQuote));
  const catalogWorkspace: CatalogWorkspace = {
    manuals,
    activeManual,
    sections,
    parts,
    selectManual,
    openManualPicker: () => setManualPickerOpen(true),
    backToLibrary: () => go(rememberedUrl('/manuales')),
    group,
    setGroup,
    section,
    setSection,
    search,
    setSearch,
    query,
    openPdf: (manual, page) => setPdf({ manual, page }),
    page,
    pageSize,
    setPage,
    setPageSize,
  };
  const listsWorkspace: ListsWorkspace = {
    lists,
    filteredLists,
    listSearch,
    setListSearch,
    listPagination,
    working,
    saving,
    execute,
    newList: () => setNewTitle(''),
    openView,
    startEditing,
    duplicate,
    exportSaved,
    requestDelete,
  };
  const quoteWorkspace: QuoteEditorWorkspace = {
    editor: matchingEditor,
    activeQuote,
    displayedItems,
    lastAddition,
    working,
    saving,
    execute,
    showReview,
    undoAddition,
    quantities,
    setQuantity: (id, value) => setQuantities((current) => ({ ...current, [id]: value })),
    addedQuantities,
    addPart,
    addSubgroup,
    activity: quoteMode,
    itemPagination,
    focusItemId,
    patchQuote: (patch) =>
      change((current) => ({ ...current, quote: { ...current.quote, ...patch } })),
    patchItem: (id, patch) =>
      change((current) => ({
        ...current,
        items: current.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
      })),
    removeItem: (id) => {
      change((current) => ({ ...current, items: current.items.filter((item) => item.id !== id) }));
      if (lastAddition?.itemId === id) setLastAddition(null);
    },
  };
  const activeError =
    error ||
    [manuals.error, sections.error, parts.error, lists.error].filter(Boolean).map(message)[0];
  if (!authorized) return <LoginPage working={working} error={error} execute={execute} />;
  return (
    <>
      <WorkspaceLayout
        user={user}
        selectedNav={
          route.kind === 'lists' || (route.kind === 'quote' && quoteMode === 'review')
            ? 'lists'
            : 'manuals'
        }
        manualCount={manuals.data?.length || 0}
        listCount={lists.data?.length || 0}
        working={working}
        saving={saving}
        loadingEditor={loadingEditor}
        breadcrumb={
          nav === 'lists'
            ? 'Listas de repuestos'
            : activeQuote && quoteMode === 'review'
              ? 'Listas de repuestos / ' + activeQuote.list_code
              : 'Manuales'
        }
        onNavigate={(target) => void execute(() => navigateTo(target))}
        onLocalUserChange={(id) =>
          void execute(async () => {
            if (editor && !(await closeEditor())) return;
            authApi.selectLocalUser(id);
            setUser(id);
            client.clear();
            go('/listas');
          })
        }
        onSignOut={() =>
          void execute(async () => {
            if (editor && !(await closeEditor())) return;
            await authApi.signOut();
            go('/ingresar');
          })
        }
        onNewList={() => setNewTitle('')}
      >
        {!invalidRoute && !missingManual && !missingQuote && !routeLeaseError && (
          <div className="page-heading">
            <div>
              <small>REPUESTOS Y DOCUMENTACIÓN</small>
              <h1>
                {nav === 'manuals'
                  ? libraryRoute
                    ? 'Biblioteca de manuales.'
                    : activeQuote && quoteMode === 'review'
                      ? 'Revisa tu lista de repuestos.'
                      : 'Encuentra la pieza correcta.'
                  : 'Tus solicitudes, en un lugar.'}
              </h1>
              <p>
                {nav === 'manuals'
                  ? libraryRoute
                    ? 'Busca el documento por marca, clase, tipo, modelo o número de parte.'
                    : activeQuote && quoteMode === 'review'
                      ? 'Ajusta cantidades, categorías y observaciones antes de exportar.'
                      : 'Explora el manual, verifica la referencia y prepara tu lista.'
                  : 'Listas compartidas con edición de una persona a la vez.'}
              </p>
            </div>
            <span className="outline-tag">
              <LockKeyhole size={14} />
              Espacio de empresa
            </span>
          </div>
        )}
        {activeError && (
          <div className="alert error" role="alert">
            {activeError}
            <button
              onClick={() => {
                setError('');
                void client.invalidateQueries();
              }}
              aria-label="Reintentar"
            >
              <X size={16} />
            </button>
          </div>
        )}
        {notice && !editor && (
          <div className="alert" role="status">
            <Check size={16} />
            {notice}
          </div>
        )}
        {activeQuote &&
          route.kind === 'quote' &&
          !loadingQuote &&
          !routeLeaseError &&
          !missingQuote &&
          !routeSnapshot.error && (
            <ActiveListToolbar
              quote={activeQuote}
              editor={editor}
              saving={saving}
              working={working}
              dirty={dirty}
              notice={notice}
              activity={quoteMode}
              onAdd={() => go(quoteUrl(activeQuote.list_code, 'agregar'))}
              onReview={() => showReview()}
              onSave={() => void save()}
              onExport={() => void execute(() => exportSaved(activeQuote))}
              onFinish={() => void execute(finishEditing)}
              onEdit={() => void execute(() => startEditing(activeQuote))}
              onClose={() => go(rememberedUrl('/listas'))}
              onDelete={() => requestDelete(activeQuote)}
            />
          )}
        <div className="single-layout">
          <div className="primary-column">
            <RouteContent
              invalidRoute={invalidRoute}
              missingManual={missingManual}
              missingQuote={missingQuote}
              leaseError={routeLeaseError}
              quoteError={route.kind === 'quote' ? routeSnapshot.error : null}
              loading={loadingQuote}
              onManuals={() => go('/manuales', true)}
              onLists={() => go(rememberedUrl('/listas'), missingQuote)}
              onView={() => go('/listas/' + route.code)}
              onRetryEdit={() => void startEditing(routeSnapshot.data!.quote)}
              onRetryLoad={() => void routeSnapshot.refetch()}
            >
              <CatalogContext.Provider value={catalogWorkspace}>
                <ListsContext.Provider value={listsWorkspace}>
                  <QuoteEditorContext.Provider value={quoteWorkspace}>
                    <Outlet />
                  </QuoteEditorContext.Provider>
                </ListsContext.Provider>
              </CatalogContext.Provider>
            </RouteContent>
          </div>
        </div>
      </WorkspaceLayout>
      {newTitle !== null && (
        <CreateListDialog
          title={newTitle}
          working={working}
          onTitle={setNewTitle}
          onCancel={() => setNewTitle(null)}
          onSubmit={() => void execute(() => create(newTitle))}
        />
      )}
      {deleteTarget && (
        <DeleteListDialog
          code={deleteTarget.list_code}
          title={deleteTarget.title}
          busy={deleteBusy}
          error={deleteError}
          onCancel={() => {
            if (!deleting.current) setDeleteTarget(null);
          }}
          onConfirm={() => void confirmDelete()}
        />
      )}
      {dialog && <ActionDialog request={dialog} onChoose={answer} />}
      {pdf && <PdfViewer manual={pdf.manual} initialPage={pdf.page} onClose={() => setPdf(null)} />}
      {manualPickerOpen && (
        <ManualPicker
          manuals={manuals.data || []}
          loading={manuals.isPending}
          selectedId={activeManual?.id}
          onSelect={selectManual}
          onClose={() => setManualPickerOpen(false)}
        />
      )}
    </>
  );
}
