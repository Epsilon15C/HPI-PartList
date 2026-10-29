import { createContext } from 'react';
import type { UseQueryResult } from '@tanstack/react-query';

import { useRequiredContext } from '../../shared/hooks/useRequiredContext';
import type { Manual, Section, PartsPage } from './types';

export type CatalogWorkspace = {
  manuals: UseQueryResult<Manual[], Error>;
  activeManual?: Manual;
  sections: UseQueryResult<Section[], Error>;
  parts: UseQueryResult<PartsPage, Error>;
  selectManual: (id: string) => void;
  openManualPicker: () => void;
  backToLibrary: () => void;
  group: string;
  setGroup: (value: string) => void;
  section: string;
  setSection: (value: string) => void;
  search: string;
  setSearch: (value: string) => void;
  query: string;
  openPdf: (manual: Manual, page: number) => void;
  page: number;
  pageSize: number;
  setPage: (page: number) => void;
  setPageSize: (size: number) => void;
};
export const CatalogContext = createContext<CatalogWorkspace | null>(null);
export function useCatalog() {
  return useRequiredContext(CatalogContext, 'Catalog');
}
