import { useQuery } from '@tanstack/react-query';
import * as manualApi from '../api';
type CatalogRequest = {
  user: string;
  manualId: string;
  catalogRoute: boolean;
  groupParam: string;
  section: string;
  query: string;
  page: number;
  pageSize: number;
};
export function useCatalogQueries({
  user,
  manualId,
  catalogRoute,
  groupParam,
  section,
  query,
  page,
  pageSize,
}: CatalogRequest) {
  const authorized = Boolean(user);
  const manuals = useQuery({
    queryKey: ['manuals', user],
    queryFn: manualApi.manuals,
    enabled: authorized,
  });
  const activeManual = manualId ? manuals.data?.find((m) => m.id === manualId) : undefined;
  const sections = useQuery({
    queryKey: ['sections', user, activeManual?.id],
    queryFn: () => manualApi.sections(activeManual!.id),
    enabled: authorized && catalogRoute && !!activeManual,
  });
  const group = groupParam || sections.data?.find((item) => item.id === section)?.parent_id || '';
  const parts = useQuery({
    queryKey: ['parts', user, activeManual?.id, group, section, query, page, pageSize],
    queryFn: () => manualApi.parts(activeManual!.id, section, query, page, pageSize, group),
    enabled: authorized && catalogRoute && !!activeManual,
  });

  return { manuals, activeManual, sections, group, parts };
}
